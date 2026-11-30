from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from sisav.academico.services.curso import nome_do_curso
from sisav.auth.dependencies import get_current_user_id
from sisav.core.config import get_settings
from sisav.core.db import get_db
from sisav.usuarios.models import Aluno, Perfil, Usuario
from sisav.usuarios.schemas import ContatoUpdateRequest, PerfilResponse, UsuarioBuscaItem
from sisav.usuarios.service import email_institucional

router = APIRouter(prefix="/usuarios", tags=["Usuário"])

settings = get_settings()
TIPOS_IMAGEM = {"image/jpeg": ".jpg", "image/png": ".png"}
ASSINATURAS_IMAGEM = {
    b"\xff\xd8\xff": "image/jpeg",
    b"\x89PNG\r\n\x1a\n": "image/png",
}
MAX_FOTO_BYTES = 2 * 1024 * 1024

async def montar_perfil(usuario: Usuario, db: AsyncSession) -> PerfilResponse:
    aluno = await db.get(Aluno, usuario.id)
    curso = await nome_do_curso(aluno.curso_id, db) if aluno is not None else None
    return PerfilResponse(
        nome=usuario.nome,
        matricula=usuario.nome_de_usuario,
        curso=curso,
        email_institucional=email_institucional(usuario.nome_de_usuario),
        foto_url=f"/uploads/{usuario.foto_perfil}" if usuario.foto_perfil else None,
        telefone=usuario.telefone,
        email_alternativo=usuario.email_alternativo,
    )


async def validar_email_alternativo(dados: ContatoUpdateRequest, db: AsyncSession) -> None:
    if "email_alternativo" not in dados.model_fields_set:
        return

    alt = dados.email_alternativo
    if alt is None:
        return
    
    sufixo = f"@{settings.dominio_institucional}"
    if not alt.endswith(sufixo):
        return
        
    conflito = await db.scalar(
        select(Usuario).where(Usuario.nome_de_usuario == alt.removesuffix(sufixo))
    )
    if conflito is not None:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Esse e-mail já é o institucional de uma conta.",
        )


def aplicar_contato(usuario: Usuario, dados: ContatoUpdateRequest) -> None:
    campos = dados.model_fields_set
    if "telefone" in campos:
        usuario.telefone = dados.telefone
    if "email_alternativo" in campos:
        usuario.email_alternativo = dados.email_alternativo


@router.get("/me/perfil", response_model=PerfilResponse)
async def obter_perfil(
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario_id: Annotated[int, Depends(get_current_user_id)]
) -> PerfilResponse:

    usuario = await db.get(Usuario, usuario_id)
    if usuario is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Usuário não encontrado.")
    return await montar_perfil(usuario, db)


@router.patch("/me/contato", response_model=PerfilResponse)
async def atualiza_contato(
    dados: ContatoUpdateRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario_id: Annotated[int, Depends(get_current_user_id)],
) -> PerfilResponse:

    usuario = await db.get(Usuario, usuario_id)
    if usuario is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Usuário não encontrado.")

    await validar_email_alternativo(dados, db)
    aplicar_contato(usuario, dados)
    
    try:
        await db.commit()
    except IntegrityError as erro:
        await db.rollback()
        raise HTTPException(
            status.HTTP_409_CONFLICT, "E-mail alternativo já cadastrado."
        ) from erro
    await db.refresh(usuario)
    return await montar_perfil(usuario, db)


@router.post("/me/foto", response_model=PerfilResponse)
async def atualiza_foto_perfil(
    arquivo: Annotated[UploadFile, File()],
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario_id: Annotated[int, Depends(get_current_user_id)],
) -> PerfilResponse:
    if arquivo.content_type not in TIPOS_IMAGEM:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Use JPEG ou PNG.")

    conteudo = await arquivo.read(MAX_FOTO_BYTES + 1)
    if len(conteudo) > MAX_FOTO_BYTES:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Imagem maior que 2 MB.")

    tipo_real = next(
        (
            tipo
            for assinatura, tipo in ASSINATURAS_IMAGEM.items()
            if conteudo.startswith(assinatura)
        ),
        None,
    )

    if tipo_real != arquivo.content_type:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Conteúdo não corresponde ao tipo declarado.",
        )

    usuario = await db.get(Usuario, usuario_id)
    if usuario is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Usuário não encontrado.")

    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    while True:
        nome_arquivo = f"{uuid4()}{TIPOS_IMAGEM[arquivo.content_type]}"
        caminho = settings.upload_dir / nome_arquivo
        try:
            with caminho.open("xb") as destino:
                destino.write(conteudo)
            break
        except FileExistsError:
            continue

    usuario.foto_perfil = nome_arquivo
    await db.commit()
    await db.refresh(usuario)
    return await montar_perfil(usuario, db)

async def get_usuario_busca_atual(
    usuario_id: Annotated[int, Depends(get_current_user_id)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> Usuario:
    usuario = await db.get(Usuario, usuario_id)
    if usuario is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Usuário não encontrado.")
    if usuario.perfil not in {Perfil.PROFESSOR, Perfil.GESTOR}:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Acesso restrito a professores e gestores.",
        )
    return usuario


@router.get("/busca", response_model=list[UsuarioBuscaItem])
async def buscar_usuarios(
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario_atual: Annotated[Usuario, Depends(get_usuario_busca_atual)],
    q: Annotated[str, Query(min_length=1, max_length=100)],
    perfil: Annotated[Perfil | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[UsuarioBuscaItem]:
    """Busca usuários por nome ou nome de usuário.

    Retorna uma lista paginada (sem total) com os campos mínimos de identificação.
    Use `limit` e `offset` para paginação.
    """
    termo = q.strip()
    if not termo:
        return []

    termo_escapado = termo.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    padrao = f"%{termo_escapado}%"
    stmt = select(Usuario).where(
        Usuario.id != usuario_atual.id,
        or_(
            Usuario.nome.ilike(padrao, escape="\\"),
            Usuario.nome_de_usuario.ilike(padrao, escape="\\"),
        ),
    )

    if perfil is not None:
        stmt = stmt.where(Usuario.perfil == perfil)

    stmt = (
        stmt.order_by(Usuario.nome.asc(), Usuario.id.asc())
        .offset(offset)
        .limit(limit)
    )
    usuarios = (await db.execute(stmt)).scalars().all()

    return [
        UsuarioBuscaItem(
            id=u.id,
            nome=u.nome,
            nome_de_usuario=u.nome_de_usuario,
            perfil=u.perfil,
        )
        for u in usuarios
    ]