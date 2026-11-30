from collections import defaultdict
from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from sisav.academico.models import Disciplina, Matricula, Turma
from sisav.academico.services.permissoes import get_professor_atual
from sisav.afastamentos.models import Afastamento, StatusAfastamento, status_afastamento
from sisav.afastamentos.schemas import AlunoAfastadoResponse, ListaAlunosAfastadosResponse
from sisav.core.db import get_db
from sisav.usuarios.models import Usuario

router = APIRouter(prefix="/academico", tags=["Afastamentos"])


@router.get("/professores/me/alunos-afastados", response_model=ListaAlunosAfastadosResponse)
async def listar_alunos_afastados(
    db: Annotated[AsyncSession, Depends(get_db)],
    professor: Annotated[Usuario, Depends(get_professor_atual)],
    status_filtro: Annotated[StatusAfastamento | None, Query(alias="status")] = None,
) -> ListaAlunosAfastadosResponse:
    """Afastamentos dos alunos matriculados nas turmas abertas do professor (H017)."""
    # Quais disciplinas do professor cada aluno cursa.
    linhas = (
        await db.execute(
            select(Matricula.aluno_id, Disciplina.nome)
            .join(Turma, Matricula.turma_id == Turma.id)
            .join(Disciplina, Turma.disciplina_id == Disciplina.id)
            .where(Turma.professor_id == professor.id, Turma.fechada_em.is_(None))
        )
    ).all()
    disciplinas_por_aluno: dict[int, set[str]] = defaultdict(set)
    for aluno_id, nome_disciplina in linhas:
        disciplinas_por_aluno[aluno_id].add(nome_disciplina)

    if not disciplinas_por_aluno:
        return ListaAlunosAfastadosResponse(ativos=0, encerrados=0, alunos=[])

    afastamentos = (
        await db.execute(
            select(Afastamento, Usuario.nome)
            .join(Usuario, Afastamento.aluno_id == Usuario.id)
            .where(Afastamento.aluno_id.in_(disciplinas_por_aluno.keys()))
            .order_by(Afastamento.data_fim.desc(), Usuario.nome)
        )
    ).all()

    hoje = date.today()
    alunos: list[AlunoAfastadoResponse] = []
    for afastamento, nome in afastamentos:
        situacao = status_afastamento(afastamento.data_fim, hoje)
        alunos.append(
            AlunoAfastadoResponse(
                id=afastamento.id,
                aluno_id=afastamento.aluno_id,
                nome=nome,
                tipo=afastamento.tipo,
                status=situacao,
                data_inicio=afastamento.data_inicio,
                data_fim=afastamento.data_fim,
                dias_restantes=max(0, (afastamento.data_fim - hoje).days),
                disciplinas=sorted(disciplinas_por_aluno[afastamento.aluno_id]),
                motivo=afastamento.motivo,
                observacoes=afastamento.observacoes,
            )
        )

    ativos = sum(a.status == StatusAfastamento.ATIVO for a in alunos)
    encerrados = len(alunos) - ativos
    if status_filtro is not None:
        alunos = [a for a in alunos if a.status == status_filtro]

    return ListaAlunosAfastadosResponse(ativos=ativos, encerrados=encerrados, alunos=alunos)