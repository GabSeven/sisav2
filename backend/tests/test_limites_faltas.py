from datetime import UTC, date, datetime, time

import pytest
from sqlalchemy import select

from sisav.academico.models import Matricula, RegistroFrequencia, Turma
from sisav.academico.routers.grade import semestre_atual
from sisav.academico.services.frequencia import (
    SituacaoFaltas,
    percentual_do_limite,
    situacao_faltas,
)
from sisav.auth.dependencies import get_current_user_id
from sisav.core.config import get_settings
from sisav.main import app
from sisav.usuarios.models import Perfil, Usuario

URL = f"{get_settings().api_v1_prefix}/notificacoes/limites-faltas"


# --- regra pura --------------------------------------------------------------


@pytest.mark.parametrize(
    ("faltas", "limite", "esperado"),
    [
        (0, 20, SituacaoFaltas.REGULAR),
        (14, 20, SituacaoFaltas.REGULAR),  # 70%
        (15, 20, SituacaoFaltas.ALERTA),  # exatamente 75%
        (20, 20, SituacaoFaltas.ALERTA),  # no limite ainda não reprova
        (21, 20, SituacaoFaltas.EXCEDIDO),
        (16, 22, SituacaoFaltas.REGULAR),  # 72,73% com limite não divisível
        (17, 22, SituacaoFaltas.ALERTA),  # 77,27% com limite não divisível
        (0, 0, SituacaoFaltas.REGULAR),
        (1, 0, SituacaoFaltas.EXCEDIDO),
    ],
)
def test_situacao_faltas(faltas, limite, esperado):
    assert situacao_faltas(faltas, limite) == esperado


def test_percentual_do_limite():
    assert percentual_do_limite(15, 20) == 75.0
    assert percentual_do_limite(0, 0) == 0.0
    assert percentual_do_limite(3, 0) == 100.0


def test_situacao_usa_o_percentual_arredondado_exibido():
    # 74,9975% é exibido como 75.0: classificar como regular contradiria o response.
    assert percentual_do_limite(29999, 40000) == 75.0
    assert situacao_faltas(29999, 40000) == SituacaoFaltas.ALERTA


# --- endpoint ----------------------------------------------------------------


async def _lancar_faltas(session_factory, faltas_por_turma: dict[tuple[int, int], int]):
    """faltas_por_turma: {(aluno_id, turma_id): total}."""
    async with session_factory() as db:
        for (aluno_id, turma_id), total in faltas_por_turma.items():
            matricula_id = await db.scalar(
                select(Matricula.id).where(
                    Matricula.aluno_id == aluno_id, Matricula.turma_id == turma_id
                )
            )
            db.add(
                RegistroFrequencia(
                    matricula_id=matricula_id,
                    data=date(2026, 3, 4),
                    horario_inicio=time(8, 0),
                    horario_fim=time(9, 40),
                    faltas=total,
                )
            )
        await db.commit()


@pytest.mark.asyncio
async def test_limites_faltas_classifica_e_ordena(client, session_factory, cenario):
    # Cálculo I: 90h -> limite 22. Construção de Software: 60h -> limite 15.
    await _lancar_faltas(
        session_factory,
        {(1, 1): 17, (1, 2): 16, (2, 1): 40},  # (2, 1) é de outro aluno
    )

    resp = await client.get(URL, params={"semestre": "2026.1"})
    assert resp.status_code == 200
    body = resp.json()

    assert body["semestre"] == "2026.1"
    assert body["em_alerta"] == 1
    assert body["excedidas"] == 1
    assert [d["turma_id"] for d in body["disciplinas"]] == [2, 1]

    excedida, alerta = body["disciplinas"]
    assert excedida == {
        "turma_id": 2,
        "codigo_turma": "B",
        "disciplina": "Construção de Software",
        "semestre": "2026.1",
        "total_faltas": 16,
        "limite_faltas": 15,
        "percentual_do_limite": 106.67,
        "situacao": "excedido",
    }
    assert alerta["total_faltas"] == 17
    assert alerta["limite_faltas"] == 22
    assert alerta["situacao"] == "alerta"


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("faltas", "situacao"),
    [(16, SituacaoFaltas.REGULAR), (17, SituacaoFaltas.ALERTA)],
)
async def test_limites_faltas_fronteira_limite_22(
    client, session_factory, cenario, faltas, situacao
):
    await _lancar_faltas(session_factory, {(1, 1): faltas})

    resp = await client.get(URL, params={"semestre": "2026.1"})
    assert resp.status_code == 200
    disciplina = next(d for d in resp.json()["disciplinas"] if d["turma_id"] == 1)
    assert disciplina["limite_faltas"] == 22
    assert disciplina["total_faltas"] == faltas
    assert disciplina["situacao"] == situacao.value


@pytest.mark.asyncio
async def test_limites_faltas_filtra_por_semestre(client, session_factory, cenario):
    resp = await client.get(URL, params={"semestre": "2026.2"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["semestre"] == "2026.2"
    assert [d["turma_id"] for d in body["disciplinas"]] == [3]


@pytest.mark.asyncio
async def test_limites_faltas_sem_semestre_usa_o_corrente(client, session_factory, cenario):
    resp = await client.get(URL)
    assert resp.status_code == 200
    body = resp.json()
    assert body["semestre"] == semestre_atual()
    assert all(d["semestre"] == semestre_atual() for d in body["disciplinas"])


@pytest.mark.asyncio
async def test_limites_faltas_rejeita_semestre_invalido(client, session_factory, cenario):
    resp = await client.get(URL, params={"semestre": "2026/1"})
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_limites_faltas_ignora_turma_fechada(client, session_factory, cenario):
    async with session_factory() as db:
        turma = await db.get(Turma, 2)
        turma.fechada_em = datetime.now(UTC)
        await db.commit()

    resp = await client.get(URL, params={"semestre": "2026.1"})
    assert 2 not in [d["turma_id"] for d in resp.json()["disciplinas"]]


@pytest.mark.asyncio
async def test_limites_faltas_bloqueia_professor(client, session_factory):
    async with session_factory() as db:
        db.add(
            Usuario(
                id=9,
                nome="Prof",
                nome_de_usuario="prof",
                senha_hash="x",
                perfil=Perfil.PROFESSOR,
            )
        )
        await db.commit()
    app.dependency_overrides[get_current_user_id] = lambda: 9

    resp = await client.get(URL)
    assert resp.status_code == 403