from collections import defaultdict
from datetime import UTC, date, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from sisav.academico.models import Disciplina, Matricula, Turma
from sisav.academico.services.permissoes import get_professor_atual
from sisav.afastamentos.models import Afastamento, StatusAfastamento, status_afastamento
from sisav.afastamentos.schemas import (
    AlunoAfastadoResponse,
    ListaAlunosAfastadosResponse,
    NotificarAfastamentoResponse,
    NotificarTodosResponse,
)
from sisav.core.db import get_db
from sisav.notificacoes.models import Notificacao, TipoNotificacao
from sisav.usuarios.models import Usuario

router = APIRouter(prefix="/academico", tags=["Afastamentos"])


async def _disciplinas_por_aluno(
    db: AsyncSession, professor_id: int
) -> dict[int, set[str]]:
    """Disciplinas que cada aluno cursa nas turmas abertas do professor."""
    linhas = (
        await db.execute(
            select(Matricula.aluno_id, Disciplina.nome)
            .join(Turma, Matricula.turma_id == Turma.id)
            .join(Disciplina, Turma.disciplina_id == Disciplina.id)
            .where(Turma.professor_id == professor_id, Turma.fechada_em.is_(None))
        )
    ).all()

    disciplinas: dict[int, set[str]] = defaultdict(set)
    for aluno_id, nome_disciplina in linhas:
        disciplinas[aluno_id].add(nome_disciplina)
    return disciplinas


def _mensagem_de_aviso(
    afastamento: Afastamento, nome_aluno: str, nome_professor: str, disciplinas: list[str]
) -> str:
    inicio = afastamento.data_inicio.strftime("%d/%m/%Y")
    fim = afastamento.data_fim.strftime("%d/%m/%Y")
    partes = [
        f"Olá, {nome_aluno}. Seu afastamento ({afastamento.tipo}) de {inicio} a {fim}",
        f"foi registrado pelo professor {nome_professor}.",
        f"Disciplinas afetadas: {', '.join(disciplinas)}.",
    ]
    if afastamento.observacoes:
        partes.append(f"Orientações: {afastamento.observacoes}")
    return " ".join(partes)


def _registrar_notificacao(
    afastamento: Afastamento, professor: Usuario
) -> datetime | None:
    """Marca o aviso. Devolve None quando já estava notificado (idempotente)."""
    if afastamento.notificado_em is not None:
        return None

    agora = datetime.now(UTC)
    afastamento.notificado_em = agora
    afastamento.notificado_por_id = professor.id
    return agora


async def _criar_notificacao_no_portal(
    db: AsyncSession,
    afastamento: Afastamento,
    nome_aluno: str,
    professor: Usuario,
    disciplinas: list[str],
    registrado_em: datetime,
) -> None:
    db.add(
        Notificacao(
            usuario_id=afastamento.aluno_id,
            titulo="Aviso de afastamento registrado",
            mensagem=_mensagem_de_aviso(afastamento, nome_aluno, professor.nome, disciplinas),
            tipo=TipoNotificacao.INSTITUCIONAL,
            criada_em=registrado_em,
        )
    )


@router.get("/professores/me/alunos-afastados", response_model=ListaAlunosAfastadosResponse)
async def listar_alunos_afastados(
    db: Annotated[AsyncSession, Depends(get_db)],
    professor: Annotated[Usuario, Depends(get_professor_atual)],
    status_filtro: Annotated[StatusAfastamento | None, Query(alias="status")] = None,
) -> ListaAlunosAfastadosResponse:
    """Afastamentos dos alunos matriculados nas turmas abertas do professor (H017)."""
    disciplinas_por_aluno = await _disciplinas_por_aluno(db, professor.id)

    if not disciplinas_por_aluno:
        return ListaAlunosAfastadosResponse(ativos=0, encerrados=0, alunos=[])

    afastamentos = (
        await db.execute(
            select(Afastamento, Usuario.nome, Usuario.nome_de_usuario)
            .join(Usuario, Afastamento.aluno_id == Usuario.id)
            .where(Afastamento.aluno_id.in_(disciplinas_por_aluno.keys()))
            .order_by(Afastamento.data_fim.desc(), Usuario.nome)
        )
    ).all()

    hoje = date.today()
    alunos: list[AlunoAfastadoResponse] = []
    for afastamento, nome, matricula in afastamentos:
        situacao = status_afastamento(afastamento.data_fim, hoje)
        alunos.append(
            AlunoAfastadoResponse(
                id=afastamento.id,
                aluno_id=afastamento.aluno_id,
                nome=nome,
                matricula=matricula,
                tipo=afastamento.tipo,
                status=situacao,
                data_inicio=afastamento.data_inicio,
                data_fim=afastamento.data_fim,
                dias_restantes=max(0, (afastamento.data_fim - hoje).days),
                disciplinas=sorted(disciplinas_por_aluno[afastamento.aluno_id]),
                motivo=afastamento.motivo,
                observacoes=afastamento.observacoes,
                notificado_em=afastamento.notificado_em,
            )
        )

    ativos = sum(a.status == StatusAfastamento.ATIVO for a in alunos)
    encerrados = len(alunos) - ativos
    if status_filtro is not None:
        alunos = [a for a in alunos if a.status == status_filtro]

    return ListaAlunosAfastadosResponse(ativos=ativos, encerrados=encerrados, alunos=alunos)


async def _afastamento_notificavel(
    db: AsyncSession, afastamento_id: int, professor: Usuario
) -> tuple[Afastamento, str, list[str]]:
    afastamento = await db.get(Afastamento, afastamento_id)
    disciplinas_por_aluno = await _disciplinas_por_aluno(db, professor.id)
    if (
        afastamento is None
        or afastamento.aluno_id not in disciplinas_por_aluno
    ):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Afastamento não encontrado.")

    aluno = await db.get(Usuario, afastamento.aluno_id)
    if aluno is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Afastamento não encontrado.")

    if status_afastamento(afastamento.data_fim, date.today()) == StatusAfastamento.ENCERRADO:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Não é possível avisar sobre um afastamento encerrado."
        )

    return afastamento, aluno.nome, sorted(disciplinas_por_aluno[afastamento.aluno_id])


@router.post(
    "/afastamentos/{afastamento_id}/notificar",
    response_model=NotificarAfastamentoResponse,
)
async def notificar_afastamento(
    afastamento_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    professor: Annotated[Usuario, Depends(get_professor_atual)],
) -> NotificarAfastamentoResponse:
    """Registra o aviso ao aluno e grava a flag de notificação no afastamento."""
    afastamento, nome_aluno, disciplinas = await _afastamento_notificavel(
        db, afastamento_id, professor
    )
    registrado_em = _registrar_notificacao(afastamento, professor)
    if registrado_em is not None:
        await _criar_notificacao_no_portal(
            db, afastamento, nome_aluno, professor, disciplinas, registrado_em
        )
    elif afastamento.notificado_em is None:  #pragma: no cover
        raise HTTPException(status.HTTP_500_INTERNAL_SERVER_ERROR, "Falha ao registrar aviso.")

    await db.commit()
    await db.refresh(afastamento)
    return NotificarAfastamentoResponse(
        afastamento_id=afastamento.id, notificado_em=afastamento.notificado_em
    )


@router.post("/afastamentos/notificar-todos", response_model=NotificarTodosResponse)
async def notificar_todos_os_afastamentos(
    db: Annotated[AsyncSession, Depends(get_db)],
    professor: Annotated[Usuario, Depends(get_professor_atual)],
) -> NotificarTodosResponse:
    """Notifica, de uma vez, os afastamentos ativos ainda não avisados."""
    disciplinas_por_aluno = await _disciplinas_por_aluno(db, professor.id)
    if not disciplinas_por_aluno:
        return NotificarTodosResponse(notificados=0)

    linhas = (
        await db.execute(
            select(Afastamento, Usuario.nome)
            .join(Usuario, Afastamento.aluno_id == Usuario.id)
            .where(Afastamento.aluno_id.in_(disciplinas_por_aluno.keys()))
            .order_by(Afastamento.id)
        )
    ).all()

    hoje = date.today()
    notificados = 0
    for afastamento, nome_aluno in linhas:
        if status_afastamento(afastamento.data_fim, hoje) == StatusAfastamento.ENCERRADO:
            continue
        disciplinas = sorted(disciplinas_por_aluno[afastamento.aluno_id])
        registrado_em = _registrar_notificacao(afastamento, professor)
        if registrado_em is not None:
            await _criar_notificacao_no_portal(
                db, afastamento, nome_aluno, professor, disciplinas, registrado_em
            )
            notificados += 1

    await db.commit()
    return NotificarTodosResponse(notificados=notificados)
