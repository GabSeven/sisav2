from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from sisav.aac.router import consultar_minhas_aac
from sisav.academico.routers.grade import obter_horario_aluno, semestre_atual
from sisav.academico.routers.historico import obter_historico
from sisav.auth.dependencies import get_current_user_id
from sisav.core.db import get_db
from sisav.notificacoes.router import (
    consultar_limites_faltas,
    listar_notificacoes_aluno,
)
from sisav.painel.schemas import PainelAlunoResponse, ResumoPainelAluno
from sisav.solicitacoes.router import listar_minhas_solicitacoes
from sisav.usuarios.models import Perfil, Usuario
from sisav.usuarios.router import montar_perfil

router = APIRouter(tags=["Painel"])


async def _exigir_aluno(usuario_id: int, db: AsyncSession) -> Usuario:
    usuario = await db.get(Usuario, usuario_id)
    if usuario is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Usuário não encontrado.")
    if usuario.perfil != Perfil.ALUNO:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Acesso permitido apenas para alunos."
        )
    return usuario


@router.get(
    "/alunos/me",
    response_model=PainelAlunoResponse,
    operation_id="painel_aluno",
)
@router.get(
    "/aluno",
    response_model=PainelAlunoResponse,
    operation_id="painel_aluno_alias",
)
async def painel_do_aluno(
    db: Annotated[AsyncSession, Depends(get_db)],
    aluno_id: Annotated[int, Depends(get_current_user_id)],
    limite: Annotated[int, Query(ge=1, le=20)] = 5,
) -> PainelAlunoResponse:
    """Painel do aluno: perfil, horário, histórico e alertas em uma única resposta (H008).

    `GET /aluno` é mantido como alias do caminho canônico `GET /alunos/me`.
    """
    usuario = await _exigir_aluno(aluno_id, db)
    semestre = semestre_atual()

    perfil = await montar_perfil(usuario, db)
    horario = await obter_horario_aluno(db, aluno_id, semestre)
    historico = await obter_historico(db, aluno_id)
    notificacoes = await listar_notificacoes_aluno(db, aluno_id)
    faltas = await consultar_limites_faltas(db, aluno_id, semestre)
    solicitacoes = await listar_minhas_solicitacoes(db, aluno_id)
    aac = await consultar_minhas_aac(db, aluno_id)

    return PainelAlunoResponse(
        perfil=perfil,
        semestre=semestre,
        resumo=ResumoPainelAluno(
            notificacoes_nao_lidas=notificacoes.nao_lidas,
            faltas_em_alerta=faltas.em_alerta,
            faltas_excedidas=faltas.excedidas,
            solicitacoes_em_analise=solicitacoes.em_analise,
            aac_percentual_concluido=aac.percentual_concluido,
        ),
        horario=horario,
        historico=historico,
        notificacoes=notificacoes.model_copy(
            update={"notificacoes": notificacoes.notificacoes[:limite]}
        ),
        faltas=faltas,
        solicitacoes=solicitacoes.model_copy(
            update={"solicitacoes": solicitacoes.solicitacoes[:limite]}
        ),
        aac=aac.model_copy(update={"atividades": aac.atividades[:limite]}),
    )
