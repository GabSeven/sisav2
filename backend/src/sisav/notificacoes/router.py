from typing import Annotated

from fastapi import APIRouter, Body, Depends, HTTPException, Query, status
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from sisav.academico.models import Disciplina, Matricula, RegistroFrequencia, Turma
from sisav.academico.routers.grade import semestre_atual
from sisav.academico.services.frequencia import (
    SituacaoFaltas,
    limite_de_faltas,
    percentual_do_limite,
    situacao_faltas,
)
from sisav.academico.services.permissoes import get_professor_atual
from sisav.auth.dependencies import get_current_user_id
from sisav.core.db import get_db
from sisav.notificacoes.models import Notificacao, TipoNotificacao
from sisav.notificacoes.schemas import (
    LimiteFaltasDisciplina,
    LimitesFaltasResponse,
    ListaNotificacoesResponse,
    MarcarLidasRequest,
    MarcarLidasResponse,
    NotificacaoResponse,
)
from sisav.usuarios.models import Perfil, Usuario

router = APIRouter(prefix="/notificacoes", tags=["Notificações"])


async def _exigir_aluno(usuario_id: int, db: AsyncSession) -> None:
    usuario = await db.get(Usuario, usuario_id)
    if usuario is None or usuario.perfil != Perfil.ALUNO:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso permitido apenas para alunos.",
        )


@router.get("/aluno", response_model=ListaNotificacoesResponse)
async def listar_notificacoes_aluno(
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario_id: Annotated[int, Depends(get_current_user_id)],
) -> ListaNotificacoesResponse:
    await _exigir_aluno(usuario_id, db)

    query = (
        select(Notificacao)
        .where(Notificacao.usuario_id == usuario_id)
        .order_by(Notificacao.criada_em.desc(), Notificacao.id.desc())
    )
    itens = (await db.execute(query)).scalars().all()
    nao_lidas = sum(1 for item in itens if not item.lida)

    return ListaNotificacoesResponse(
        nao_lidas=nao_lidas,
        notificacoes=[NotificacaoResponse.model_validate(item) for item in itens],
    )


@router.get("/professor", response_model=ListaNotificacoesResponse)
async def listar_notificacoes_professor(
    db: Annotated[AsyncSession, Depends(get_db)],
    professor: Annotated[Usuario, Depends(get_professor_atual)],
    tipo: Annotated[TipoNotificacao | None, Query()] = None,
) -> ListaNotificacoesResponse:
    """Notificações do professor, opcionalmente filtradas por tipo (H016).

    `nao_lidas` considera o filtro aplicado: sem tipo, vale para todas as
    notificações do professor; com tipo, vale só para as daquele tipo.
    """
    query = select(Notificacao).where(Notificacao.usuario_id == professor.id)
    if tipo is not None:
        query = query.where(Notificacao.tipo == tipo)
    query = query.order_by(Notificacao.criada_em.desc(), Notificacao.id.desc())

    itens = (await db.execute(query)).scalars().all()
    return ListaNotificacoesResponse(
        nao_lidas=sum(1 for item in itens if not item.lida),
        notificacoes=[NotificacaoResponse.model_validate(item) for item in itens],
    )


@router.patch("/marcar-lidas", response_model=MarcarLidasResponse)
async def marcar_notificacoes_lidas(
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario_id: Annotated[int, Depends(get_current_user_id)],
    payload: Annotated[MarcarLidasRequest | None, Body()] = None,
) -> MarcarLidasResponse:
    stmt = (
        update(Notificacao)
        .where(Notificacao.usuario_id == usuario_id)
        .where(Notificacao.lida.is_(False))
    )

    if payload and payload.notificacao_ids:
        stmt = stmt.where(Notificacao.id.in_(payload.notificacao_ids))

    result = await db.execute(stmt.values(lida=True))
    await db.commit()

    return MarcarLidasResponse(atualizadas=result.rowcount or 0)


@router.get("/limites-faltas", response_model=LimitesFaltasResponse)
async def consultar_limites_faltas(
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario_id: Annotated[int, Depends(get_current_user_id)],
    semestre: Annotated[
        str | None,
        Query(pattern=r"^\d{4}\.[12]$", description="Ex.: 2026.1"),
    ] = None,
) -> LimitesFaltasResponse:
    """Faltas do aluno em cada turma aberta, comparadas ao limite (H007).

    Situação: `excedido` acima do limite; `alerta` a partir de 75% do limite.
    Sem `semestre`, consulta o corrente. Somente leitura: a criação da
    notificação fica com a regra da T007.1.
    """
    await _exigir_aluno(usuario_id, db)
    semestre = semestre or semestre_atual()

    total_faltas = func.coalesce(func.sum(RegistroFrequencia.faltas), 0)
    query = (
        select(
            Turma.id,
            Turma.codigo,
            Turma.semestre,
            Disciplina.nome,
            Disciplina.carga_horaria,
            total_faltas,
        )
        .select_from(Matricula)
        .join(Turma, Matricula.turma_id == Turma.id)
        .join(Disciplina, Turma.disciplina_id == Disciplina.id)
        .outerjoin(RegistroFrequencia, RegistroFrequencia.matricula_id == Matricula.id)
        .where(Matricula.aluno_id == usuario_id, Turma.fechada_em.is_(None))
        .group_by(
            Turma.id, Turma.codigo, Turma.semestre, Disciplina.nome, Disciplina.carga_horaria
        )
    )
    query = query.where(Turma.semestre == semestre)

    disciplinas: list[LimiteFaltasDisciplina] = []
    for turma_id, codigo, sem, nome, carga, total in (await db.execute(query)).all():
        limite = limite_de_faltas(carga)
        total = int(total)
        disciplinas.append(
            LimiteFaltasDisciplina(
                turma_id=turma_id,
                codigo_turma=codigo,
                disciplina=nome,
                semestre=sem,
                total_faltas=total,
                limite_faltas=limite,
                percentual_do_limite=percentual_do_limite(total, limite),
                situacao=situacao_faltas(total, limite),
            )
        )
    disciplinas.sort(key=lambda d: (-d.percentual_do_limite, d.disciplina))

    return LimitesFaltasResponse(
        semestre=semestre,
        em_alerta=sum(d.situacao == SituacaoFaltas.ALERTA for d in disciplinas),
        excedidas=sum(d.situacao == SituacaoFaltas.EXCEDIDO for d in disciplinas),
        disciplinas=disciplinas,
    )