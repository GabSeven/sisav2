from datetime import date
from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from sisav.aac.models import AAC, HORAS_EXIGIDAS_AAC, SituacaoAAC, TipoAAC
from sisav.aac.schemas import AACResponse, ResumoAACResponse
from sisav.auth.dependencies import get_current_user_id
from sisav.core.config import get_settings
from sisav.core.db import get_db
from sisav.usuarios.models import Perfil, Usuario

router = APIRouter(prefix="/aac", tags=["AAC"])

MAX_ANEXO_BYTES = 5 * 1024 * 1024
MAX_ANEXOS = 5
EXTENSOES = {"application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png"}
ASSINATURAS = {
    b"%PDF": "application/pdf",
    b"\xff\xd8\xff": "image/jpeg",
    b"\x89PNG\r\n\x1a\n": "image/png",
}


async def _exigir_aluno(usuario_id: int, db: AsyncSession) -> None:
    usuario = await db.get(Usuario, usuario_id)
    if usuario is None or usuario.perfil != Perfil.ALUNO:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Acesso permitido apenas para alunos.")


async def _ler_anexo(arquivo: UploadFile) -> tuple[bytes, str]:
    """Valida tipo, tamanho e conteúdo real; devolve (bytes, extensão)."""
    nome = arquivo.filename or "arquivo"
    if arquivo.content_type not in EXTENSOES:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, f'"{nome}": use PDF, JPG ou PNG.'
        )
    conteudo = await arquivo.read(MAX_ANEXO_BYTES + 1)
    if len(conteudo) > MAX_ANEXO_BYTES:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, f'"{nome}" ultrapassa o limite de 5 MB.'
        )
    tipo_real = next(
        (tipo for assinatura, tipo in ASSINATURAS.items() if conteudo.startswith(assinatura)),
        None,
    )
    if tipo_real != arquivo.content_type:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            f'"{nome}": conteúdo não corresponde ao tipo declarado.',
        )
    return conteudo, EXTENSOES[tipo_real]


@router.post("", response_model=AACResponse, status_code=status.HTTP_201_CREATED)
async def submeter_aac(
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario_id: Annotated[int, Depends(get_current_user_id)],
    atividade: Annotated[str, Form(min_length=3, max_length=200)],
    tipo: Annotated[TipoAAC, Form()],
    horas: Annotated[int, Form(gt=0, le=500)],
    data: Annotated[date, Form()],
    anexos: Annotated[list[UploadFile] | None, File()] = None,
) -> AAC:
    """Aluno envia uma atividade complementar; ela entra como "Em análise"."""
    await _exigir_aluno(usuario_id, db)

    if data > date.today():
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "A data da atividade não pode ser futura."
        )
    anexos = anexos or []
    if len(anexos) > MAX_ANEXOS:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, f"Envie no máximo {MAX_ANEXOS} arquivos."
        )

    # Valida todos antes de gravar qualquer um.
    lidos = [await _ler_anexo(arquivo) for arquivo in anexos]

    pasta = get_settings().upload_dir / "aac"
    pasta.mkdir(parents=True, exist_ok=True)
    caminhos: list[str] = []
    for conteudo, extensao in lidos:
        nome_arquivo = f"{uuid4()}{extensao}"
        (pasta / nome_arquivo).write_bytes(conteudo)
        caminhos.append(f"/uploads/aac/{nome_arquivo}")

    aac = AAC(
        aluno_id=usuario_id,
        atividade=atividade.strip(),
        tipo=tipo.value,
        horas=horas,
        data=data,
        situacao=SituacaoAAC.EM_ANALISE.value,
        anexos=caminhos,
    )
    db.add(aac)
    await db.commit()
    await db.refresh(aac)
    return aac


@router.get("/me", response_model=ResumoAACResponse)
async def consultar_minhas_aac(
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario_id: Annotated[int, Depends(get_current_user_id)],
) -> ResumoAACResponse:
    """Horas aprovadas x exigidas e histórico de atividades (mais recentes primeiro)."""
    await _exigir_aluno(usuario_id, db)

    itens = (
        await db.scalars(
            select(AAC).where(AAC.aluno_id == usuario_id).order_by(AAC.data.desc(), AAC.id.desc())
        )
    ).all()

    aprovadas = sum(i.horas for i in itens if i.situacao == SituacaoAAC.APROVADO.value)
    return ResumoAACResponse(
        horas_exigidas=HORAS_EXIGIDAS_AAC,
        horas_aprovadas=aprovadas,
        horas_restantes=max(0, HORAS_EXIGIDAS_AAC - aprovadas),
        percentual_concluido=min(100, round(aprovadas / HORAS_EXIGIDAS_AAC * 100)),
        atividades=[AACResponse.model_validate(i) for i in itens],
    )