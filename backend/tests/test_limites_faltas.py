from datetime import UTC, date, datetime, time

import pytest
from sqlalchemy import select

from sisav.academico.models import Matricula, RegistroFrequencia, Turma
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

    resp = await client.get(URL)
    assert resp.status_code == 200
    body = resp.json()

    assert body["em_alerta"] == 1
    assert body["excedidas"] == 1
    assert [d["turma_id"] for d in body["disciplinas"]] == [2, 1, 3]

    excedida, alerta, regular = body["disciplinas"]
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
    assert regular["total_faltas"] == 0
    assert regular["situacao"] == "regular"


@pytest.mark.asyncio
async def test_limites_faltas_filtra_por_semestre(client, session_factory, cenario):
    resp = await client.get(URL, params={"semestre": "2026.2"})
    assert resp.status_code == 200
    assert [d["turma_id"] for d in resp.json()["disciplinas"]] == [3]


@pytest.mark.asyncio
async def test_limites_faltas_ignora_turma_fechada(client, session_factory, cenario):
    async with session_factory() as db:
        turma = await db.get(Turma, 2)
        turma.fechada_em = datetime.now(UTC)
        await db.commit()

    resp = await client.get(URL)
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