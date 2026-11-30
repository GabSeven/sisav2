from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from sisav.academico.models import (
    ConsolidacaoAluno,
    Disciplina,
    Matricula,
    SituacaoAluno,
    Turma,
)
from sisav.academico.schemas.historico import (
    HistoricoAnoResponse,
    HistoricoDisciplinaResponse,
    HistoricoEscolarResponse,
)
from sisav.academico.services.calculo import divisao_arredondada
from sisav.auth.dependencies import get_current_user_id
from sisav.core.db import get_db
from sisav.usuarios.models import Perfil, Usuario

router = APIRouter(prefix="/academico", tags=["Acadêmico"])


@router.get("/alunos/me/historico", response_model=HistoricoEscolarResponse)
async def obter_historico(
    db: Annotated[AsyncSession, Depends(get_db)],
    aluno_id: Annotated[int, Depends(get_current_user_id)],
) -> HistoricoEscolarResponse:
    """Histórico escolar do aluno, com as disciplinas já fechadas (H010).

    Só entram turmas com consolidação gravada no fechamento; uma turma aberta
    não aparece no histórico. A média global é a média das `media_final` das
    consolidações ponderada pela carga horária das disciplinas, em centésimos.
    Sem nenhuma consolidação, `media_global` é `null`.
    """
    usuario = await db.get(Usuario, aluno_id)
    if usuario is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Usuário não encontrado.")
    if usuario.perfil != Perfil.ALUNO:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Acesso permitido apenas para alunos."
        )

    linhas = (
        await db.execute(
            select(Matricula.ano_letivo, Turma, Disciplina, ConsolidacaoAluno)
            .join(Turma, Matricula.turma_id == Turma.id)
            .join(Disciplina, Turma.disciplina_id == Disciplina.id)
            .join(
                ConsolidacaoAluno,
                and_(
                    ConsolidacaoAluno.matricula_id == Matricula.id,
                    ConsolidacaoAluno.turma_id == Turma.id,
                ),
            )
            .where(Matricula.aluno_id == aluno_id)
            .order_by(
                Matricula.ano_letivo, Turma.semestre, Turma.id, Matricula.id
            )
        )
    ).all()

    medias: list[tuple[int, int]] = []
    anos: dict[int, list[HistoricoDisciplinaResponse]] = {}
    for ano_letivo, turma, disciplina, consolidacao in linhas:
        medias.append((consolidacao.media_final, disciplina.carga_horaria))
        anos.setdefault(ano_letivo, []).append(
            HistoricoDisciplinaResponse(
                turma_id=turma.id,
                codigo_turma=turma.codigo,
                disciplina=disciplina.nome,
                ano_letivo=ano_letivo,
                semestre=turma.semestre,
                carga_horaria=disciplina.carga_horaria,
                media_final=consolidacao.media_final,
                situacao=SituacaoAluno(consolidacao.situacao),
            )
        )

    total_carga = sum(carga for _, carga in medias)
    if total_carga > 0:
        soma = sum(media * carga for media, carga in medias)
        media_global = divisao_arredondada(soma, total_carga)
    elif medias:
        media_global = divisao_arredondada(
            sum(media for media, _ in medias), len(medias)
        )
    else:
        media_global = None

    return HistoricoEscolarResponse(
        aluno_id=aluno_id,
        media_global=media_global,
        total_disciplinas=len(medias),
        anos=[
            HistoricoAnoResponse(ano=ano, disciplinas=disciplinas)
            for ano, disciplinas in anos.items()
        ],
    )
