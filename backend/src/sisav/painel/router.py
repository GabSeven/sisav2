from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from sisav.academico.routers.avaliacoes import obter_boletim
from sisav.academico.routers.grade import semestre_atual
from sisav.academico.services.calculo import de_centesimos
from sisav.academico.services.curso import nome_do_curso
from sisav.auth.dependencies import get_current_user_id
from sisav.core.db import get_db
from sisav.notificacoes.models import TipoNotificacao
from sisav.notificacoes.router import listar_notificacoes_aluno
from sisav.painel.schemas import (
    DisciplinaPainelAluno,
    NotificacaoPainelAluno,
    PainelAlunoResponse,
    ResumoPainelAluno,
    SolicitacaoPainelAluno,
)
from sisav.solicitacoes.router import listar_minhas_solicitacoes
from sisav.usuarios.models import Aluno, Perfil, Usuario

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


def _data_para_front(valor: datetime) -> str:
    return valor.strftime("%d/%m/%Y")


def _tipo_para_front(tipo: TipoNotificacao) -> Literal["frequencia", "aviso"]:
    if tipo == TipoNotificacao.LIMITE_FALTAS:
        return "frequencia"
    return "aviso"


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
    """Dados necessários à tela inicial do aluno, sem agregar páginas separadas.

    `GET /aluno` é mantido como alias do caminho canônico `GET /alunos/me`.
    O `limite` corta apenas as listas; os indicadores continuam globais.
    """
    usuario = await _exigir_aluno(aluno_id, db)
    aluno = await db.get(Aluno, usuario.id)
    curso = await nome_do_curso(aluno.curso_id, db) if aluno is not None else None
    semestre = semestre_atual().replace(".", "/")

    boletim = await obter_boletim(db, aluno_id)
    disciplinas = [
        DisciplinaPainelAluno(
            id=turma.turma_id,
            nome=turma.disciplina,
            faltas_atuais=turma.total_faltas,
            limite_faltas=turma.limite_faltas,
            media=None if turma.media_final is None else de_centesimos(turma.media_final),
        )
        for turma in boletim.turmas
    ]
    medias = [disciplina.media for disciplina in disciplinas if disciplina.media is not None]

    solicitacoes = await listar_minhas_solicitacoes(db, aluno_id)
    notificacoes = await listar_notificacoes_aluno(db, aluno_id)

    return PainelAlunoResponse(
        perfil={"nome": usuario.nome, "matricula": usuario.nome_de_usuario, "curso": curso},
        semestre=semestre,
        resumo=ResumoPainelAluno(
            media_geral=round(sum(medias) / len(medias), 1) if medias else None,
            faltas_totais=sum(disciplina.faltas_atuais for disciplina in disciplinas),
            solicitacoes_em_analise=solicitacoes.em_analise,
            notificacoes_nao_lidas=notificacoes.nao_lidas,
        ),
        disciplinas=disciplinas[:limite],
        solicitacoes=[
            SolicitacaoPainelAluno(
                id=item.id,
                titulo=item.tipo,
                data=_data_para_front(item.criada_em),
                status=item.status,
            )
            for item in solicitacoes.solicitacoes[:limite]
        ],
        notificacoes=[
            NotificacaoPainelAluno(
                id=item.id,
                titulo=item.titulo,
                descricao=item.mensagem,
                data=_data_para_front(item.criada_em),
                lida=item.lida,
                tipo=_tipo_para_front(item.tipo),
            )
            for item in notificacoes.notificacoes[:limite]
        ],
    )
