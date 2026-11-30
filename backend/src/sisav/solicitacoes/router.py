from datetime import UTC, date, datetime, time, timedelta
from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from sisav.auth.dependencies import get_current_user_id
from sisav.core.config import get_settings
from sisav.core.db import get_db
from sisav.solicitacoes.models import (
    Solicitacao,
    StatusSolicitacao,
    TipoSolicitacao,
    gerar_protocolo,
)
from sisav.solicitacoes.schemas import ListaSolicitacoesResponse, SolicitacaoResponse
from sisav.usuarios.models import Perfil, Usuario

router = APIRouter(prefix="/solicitacoes", tags=["Solicitações"])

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


@router.post("", response_model=SolicitacaoResponse, status_code=status.HTTP_201_CREATED)
async def criar_solicitacao(
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario_id: Annotated[int, Depends(get_current_user_id)],
    tipo: Annotated[TipoSolicitacao, Form()],
    descricao: Annotated[str, Form(min_length=3, max_length=2000)],
    anexos: Annotated[list[UploadFile] | None, File()] = None,
) -> Solicitacao:
    """Aluno abre uma solicitação; recebe o número de protocolo na resposta (H005)."""
    await _exigir_aluno(usuario_id, db)

    anexos = anexos or []
    if len(anexos) > MAX_ANEXOS:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, f"Envie no máximo {MAX_ANEXOS} arquivos."
        )

    # Valida todos antes de gravar qualquer um no FileStore.
    lidos = [await _ler_anexo(arquivo) for arquivo in anexos]

    pasta = get_settings().upload_dir / "solicitacoes"
    pasta.mkdir(parents=True, exist_ok=True)
    caminhos: list[str] = []
    for conteudo, extensao in lidos:
        nome_arquivo = f"{uuid4()}{extensao}"
        (pasta / nome_arquivo).write_bytes(conteudo)
        caminhos.append(f"/uploads/solicitacoes/{nome_arquivo}")

    solicitacao = Solicitacao(
        aluno_id=usuario_id,
        tipo=tipo.value,
        descricao=descricao.strip(),
        status=StatusSolicitacao.EM_ANALISE.value,
        anexos=caminhos,
    )
    db.add(solicitacao)
    await db.flush()  # gera o id, usado no protocolo
    solicitacao.protocolo = gerar_protocolo(solicitacao.id, solicitacao.criada_em.year)
    await db.commit()
    await db.refresh(solicitacao)
    return solicitacao


@router.get("/me", response_model=ListaSolicitacoesResponse)
async def listar_minhas_solicitacoes(
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario_id: Annotated[int, Depends(get_current_user_id)],
    status_filtro: Annotated[StatusSolicitacao | None, Query(alias="status")] = None,
    data_inicio: Annotated[date | None, Query()] = None,
    data_fim: Annotated[date | None, Query()] = None,
) -> ListaSolicitacoesResponse:
    """Solicitações do aluno, mais recentes primeiro, com filtros por status e data (H009)."""
    await _exigir_aluno(usuario_id, db)

    query = select(Solicitacao).where(Solicitacao.aluno_id == usuario_id)
    if status_filtro is not None:
        query = query.where(Solicitacao.status == status_filtro.value)
    if data_inicio is not None:
        query = query.where(Solicitacao.criada_em >= datetime.combine(data_inicio, time.min, UTC))
    if data_fim is not None:
        fim = datetime.combine(data_fim + timedelta(days=1), time.min, UTC)
        query = query.where(Solicitacao.criada_em < fim)

    itens = (
        await db.scalars(query.order_by(Solicitacao.criada_em.desc(), Solicitacao.id.desc()))
    ).all()

    def contar(s: StatusSolicitacao) -> int:
        return sum(1 for i in itens if i.status == s.value)

    return ListaSolicitacoesResponse(
        total=len(itens),
        em_analise=contar(StatusSolicitacao.EM_ANALISE),
        deferidas=contar(StatusSolicitacao.DEFERIDA),
        indeferidas=contar(StatusSolicitacao.INDEFERIDA),
        solicitacoes=[SolicitacaoResponse.model_validate(i) for i in itens],
    )