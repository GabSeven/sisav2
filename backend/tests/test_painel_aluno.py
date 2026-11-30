from datetime import UTC, date, datetime, time

import pytest
from sqlalchemy import select

from sisav.aac.models import AAC, SituacaoAAC, TipoAAC
from sisav.academico.models import Matricula, RegistroFrequencia
from sisav.academico.routers.grade import semestre_atual
from sisav.auth.dependencies import get_current_user_id
from sisav.core.config import get_settings
from sisav.main import app
from sisav.notificacoes.models import Notificacao, TipoNotificacao
from sisav.solicitacoes.models import Solicitacao, StatusSolicitacao, TipoSolicitacao

PREFIXO = get_settings().api_v1_prefix


async def _popular_dados(session_factory):
    async with session_factory() as db:
        matricula_id = await db.scalar(
            select(Matricula.id).where(
                Matricula.aluno_id == 1,
                Matricula.turma_id == 3,
            )
        )
        db.add_all(
            [
                Notificacao(
                    usuario_id=1,
                    titulo="Aviso 1",
                    mensagem="Primeira notificação.",
                    tipo=TipoNotificacao.PRAZO,
                    lida=False,
                    criada_em=datetime.now(UTC),
                ),
                Notificacao(
                    usuario_id=1,
                    titulo="Aviso 2",
                    mensagem="Segunda notificação.",
                    tipo=TipoNotificacao.PRAZO,
                    lida=False,
                    criada_em=datetime.now(UTC),
                ),
                Notificacao(
                    usuario_id=2,
                    titulo="Aviso alheio",
                    mensagem="Não deve aparecer.",
                    tipo=TipoNotificacao.PRAZO,
                    lida=False,
                    criada_em=datetime.now(UTC),
                ),
                RegistroFrequencia(
                    matricula_id=matricula_id,
                    data=date(2026, 10, 1),
                    horario_inicio=time(8, 0),
                    horario_fim=time(9, 40),
                    faltas=12,
                ),
                Solicitacao(
                    protocolo="SOL-2026-000001",
                    aluno_id=1,
                    tipo=TipoSolicitacao.ATESTADO_MATRICULA.value,
                    descricao="Solicitação em análise.",
                    status=StatusSolicitacao.EM_ANALISE.value,
                ),
                Solicitacao(
                    protocolo="SOL-2026-000002",
                    aluno_id=1,
                    tipo=TipoSolicitacao.AAC.value,
                    descricao="Solicitação deferida.",
                    status=StatusSolicitacao.DEFERIDA.value,
                ),
                AAC(
                    aluno_id=1,
                    atividade="Palestra",
                    tipo=TipoAAC.PALESTRA.value,
                    horas=40,
                    data=date(2026, 9, 1),
                    situacao=SituacaoAAC.APROVADO.value,
                ),
                AAC(
                    aluno_id=1,
                    atividade="Monitoria",
                    tipo=TipoAAC.MONITORIA.value,
                    horas=20,
                    data=date(2026, 8, 1),
                    situacao=SituacaoAAC.APROVADO.value,
                ),
            ]
        )
        await db.commit()


@pytest.mark.parametrize("caminho", ["/alunos/me", "/aluno"])
@pytest.mark.asyncio
async def test_painel_aluno_agrega_dados_e_respeita_limite(
    client, session_factory, cenario, caminho
):
    await _popular_dados(session_factory)

    resp = await client.get(f"{PREFIXO}{caminho}", params={"limite": 1})

    assert resp.status_code == 200
    corpo = resp.json()
    assert corpo["perfil"]["matricula"] == "ra1234"
    assert corpo["perfil"]["curso"] == "Engenharia de Software"
    assert corpo["semestre"] == semestre_atual()
    assert corpo["resumo"] == {
        "notificacoes_nao_lidas": 2,
        "faltas_em_alerta": 1,
        "faltas_excedidas": 0,
        "solicitacoes_em_analise": 1,
        "aac_percentual_concluido": 30,
    }
    assert [aula["nome_disciplina"] for aula in corpo["horario"]["aulas"]] == [
        "Construção de Software"
    ]
    assert corpo["historico"]["total_disciplinas"] == 0
    assert len(corpo["notificacoes"]["notificacoes"]) == 1
    assert len(corpo["solicitacoes"]["solicitacoes"]) == 1
    assert len(corpo["aac"]["atividades"]) == 1


@pytest.mark.asyncio
async def test_painel_aluno_bloqueia_professor(client, session_factory, cenario, usuario_teste):
    await _popular_dados(session_factory)
    app.dependency_overrides[get_current_user_id] = lambda: usuario_teste["id"]

    resp = await client.get(f"{PREFIXO}/alunos/me")

    assert resp.status_code == 403
