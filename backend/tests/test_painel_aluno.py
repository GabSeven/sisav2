from datetime import UTC, date, datetime, time

import pytest
from sqlalchemy import select

from sisav.academico.models import Avaliacao, Matricula, Nota, RegistroFrequencia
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
                    tipo=TipoNotificacao.LIMITE_FALTAS,
                    lida=False,
                    criada_em=datetime(2026, 10, 2, tzinfo=UTC),
                ),
                Notificacao(
                    usuario_id=1,
                    titulo="Aviso 2",
                    mensagem="Segunda notificação.",
                    tipo=TipoNotificacao.INSTITUCIONAL,
                    lida=False,
                    criada_em=datetime(2026, 10, 1, tzinfo=UTC),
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
                Avaliacao(
                    id=1,
                    nome="Provas",
                    peso=100,
                    tipo="criterio",
                    codigo="C1",
                    turma_id=3,
                ),
                Avaliacao(
                    id=2,
                    nome="AV1",
                    peso=100,
                    tipo="avaliacao",
                    codigo="AV1",
                    turma_id=3,
                    pai_id=1,
                ),
                Nota(avaliacao_id=2, matricula_id=matricula_id, valor=850),
                Solicitacao(
                    protocolo="SOL-2026-000001",
                    aluno_id=1,
                    tipo=TipoSolicitacao.ATESTADO_MATRICULA.value,
                    descricao="Solicitação em análise.",
                    status=StatusSolicitacao.EM_ANALISE.value,
                    criada_em=datetime(2026, 10, 2, tzinfo=UTC),
                ),
                Solicitacao(
                    protocolo="SOL-2026-000002",
                    aluno_id=1,
                    tipo=TipoSolicitacao.AAC.value,
                    descricao="Solicitação deferida.",
                    status=StatusSolicitacao.DEFERIDA.value,
                    criada_em=datetime(2026, 10, 1, tzinfo=UTC),
                ),
            ]
        )
        await db.commit()


@pytest.mark.parametrize("caminho", ["/alunos/me", "/aluno"])
@pytest.mark.asyncio
async def test_painel_aluno_entrega_apenas_dados_do_dashboard(
    client, session_factory, cenario, caminho
):
    await _popular_dados(session_factory)

    resp = await client.get(f"{PREFIXO}{caminho}", params={"limite": 1})

    assert resp.status_code == 200
    corpo = resp.json()
    assert set(corpo) == {
        "perfil",
        "semestre",
        "resumo",
        "disciplinas",
        "solicitacoes",
        "notificacoes",
    }
    assert set(corpo["perfil"]) == {"nome", "matricula", "curso", "serie", "turno"}
    assert corpo["perfil"]["nome"] == "Fulano"
    assert corpo["perfil"]["matricula"] == "ra1234"
    assert corpo["perfil"]["curso"] == "Engenharia de Software"
    assert corpo["semestre"] == semestre_atual().replace(".", "/")
    assert corpo["resumo"] == {
        "media_geral": 8.5,
        "faltas_totais": 12,
        "solicitacoes_em_analise": 1,
        "notificacoes_nao_lidas": 2,
    }
    assert corpo["disciplinas"] == [
        {
            "id": 3,
            "nome": "Construção de Software",
            "faltas_atuais": 12,
            "limite_faltas": 15,
            "media": 8.5,
        }
    ]
    assert corpo["solicitacoes"] == [
        {
            "id": 1,
            "titulo": "Atestado de Matrícula",
            "data": "02/10/2026",
            "status": "Em análise",
        }
    ]
    assert corpo["notificacoes"] == [
        {
            "id": 1,
            "titulo": "Aviso 1",
            "descricao": "Primeira notificação.",
            "data": "02/10/2026",
            "lida": False,
            "tipo": "frequencia",
        }
    ]


@pytest.mark.asyncio
async def test_painel_aluno_limita_listas_sem_alterar_indicadores(
    client, session_factory, cenario
):
    await _popular_dados(session_factory)

    resp = await client.get(f"{PREFIXO}/alunos/me", params={"limite": 2})
    corpo = resp.json()

    assert len(corpo["solicitacoes"]) == 2
    assert len(corpo["notificacoes"]) == 2
    assert corpo["resumo"]["solicitacoes_em_analise"] == 1
    assert corpo["resumo"]["notificacoes_nao_lidas"] == 2
    assert [item["tipo"] for item in corpo["notificacoes"]] == ["frequencia", "aviso"]
    assert (await client.get(f"{PREFIXO}/alunos/me", params={"limite": 2})).json() == corpo


@pytest.mark.asyncio
async def test_painel_aluno_bloqueia_professor(client, session_factory, cenario, usuario_teste):
    await _popular_dados(session_factory)
    app.dependency_overrides[get_current_user_id] = lambda: usuario_teste["id"]

    resp = await client.get(f"{PREFIXO}/alunos/me")

    assert resp.status_code == 403
