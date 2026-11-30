from datetime import UTC, datetime, time

import pytest

from sisav.academico.models import (
    ConsolidacaoAluno,
    Disciplina,
    Matricula,
    SituacaoAluno,
    Turma,
)
from sisav.auth.dependencies import get_current_user_id
from sisav.core.config import get_settings
from sisav.main import app
from sisav.usuarios.models import Perfil, Usuario

pytestmark = pytest.mark.asyncio

URL = f"{get_settings().api_v1_prefix}/academico/alunos/me/historico"


@pytest.fixture
async def cenario_historico(session_factory):
    async with session_factory() as db:
        db.add_all(
            [
                Usuario(
                    id=1,
                    nome="Aluno Teste",
                    nome_de_usuario="aluno1",
                    senha_hash="x",
                    perfil=Perfil.ALUNO,
                ),
                Usuario(
                    id=2,
                    nome="Aluno Novo",
                    nome_de_usuario="aluno2",
                    senha_hash="x",
                    perfil=Perfil.ALUNO,
                ),
                Usuario(
                    id=10,
                    nome="Professor Teste",
                    nome_de_usuario="prof1",
                    senha_hash="x",
                    perfil=Perfil.PROFESSOR,
                ),
                Usuario(
                    id=11,
                    nome="Gestor Teste",
                    nome_de_usuario="gestor1",
                    senha_hash="x",
                    perfil=Perfil.GESTOR,
                ),
                Disciplina(id=1, nome="Cálculo I", carga_horaria=60),
                Disciplina(id=2, nome="Construção de Software", carga_horaria=90),
                Disciplina(id=3, nome="Banco de Dados", carga_horaria=60),
            ]
        )
        await db.flush()

        comum = dict(
            sala="B-101",
            dia_semana="segunda",
            horario_inicio=time(8, 0),
            horario_fim=time(9, 40),
        )
        db.add_all(
            [
                Turma(
                    id=1, codigo="A", semestre="2025.1", disciplina_id=1,
                    fechada_em=datetime.now(UTC), **comum,
                ),
                Turma(
                    id=2, codigo="B", semestre="2025.2", disciplina_id=2,
                    fechada_em=datetime.now(UTC), **comum,
                ),
                Turma(
                    id=3, codigo="C", semestre="2026.1", disciplina_id=3,
                    fechada_em=datetime.now(UTC), **comum,
                ),
                Turma(id=4, codigo="D", semestre="2026.2", disciplina_id=3, **comum),
            ]
        )
        await db.flush()

        db.add_all(
            [
                Matricula(id=1, aluno_id=1, turma_id=1, ano_letivo=2025),
                Matricula(id=2, aluno_id=1, turma_id=2, ano_letivo=2025),
                Matricula(id=3, aluno_id=1, turma_id=3, ano_letivo=2026),
                Matricula(id=4, aluno_id=1, turma_id=4, ano_letivo=2026),
                Matricula(id=5, aluno_id=2, turma_id=4, ano_letivo=2026),
            ]
        )
        await db.flush()

        db.add_all(
            [
                ConsolidacaoAluno(
                    turma_id=1, matricula_id=1, media_pre_exame=800,
                    media_final=800, total_faltas=0, limite_faltas=15,
                    situacao=SituacaoAluno.APROVADO.value,
                ),
                ConsolidacaoAluno(
                    turma_id=2, matricula_id=2, media_pre_exame=700,
                    media_final=700, total_faltas=5, limite_faltas=22,
                    situacao=SituacaoAluno.APROVADO.value,
                ),
                ConsolidacaoAluno(
                    turma_id=3, matricula_id=3, media_pre_exame=550,
                    media_final=550, total_faltas=3, limite_faltas=15,
                    situacao=SituacaoAluno.EXAME_FINAL.value,
                ),
            ]
        )
        await db.commit()


async def test_historico_agrupa_por_ano_e_calcula_media_global(
    client, cenario_historico
):
    resp = await client.get(URL)

    assert resp.status_code == 200
    body = resp.json()
    assert body["aluno_id"] == 1
    assert body["total_disciplinas"] == 3
    assert body["media_global"] == 6.86

    assert [ano["ano"] for ano in body["anos"]] == [2025, 2026]
    disciplinas_2025 = body["anos"][0]["disciplinas"]
    assert [d["turma_id"] for d in disciplinas_2025] == [1, 2]
    assert [d["media_final"] for d in disciplinas_2025] == [8.0, 7.0]
    assert [d["semestre"] for d in disciplinas_2025] == ["2025.1", "2025.2"]
    assert disciplinas_2025[0]["situacao"] == "Aprovado"

    # A turma 4 está aberta e não tem consolidação: não entra no histórico.
    assert [d["turma_id"] for d in body["anos"][1]["disciplinas"]] == [3]


async def test_sem_disciplinas_fechadas_media_global_e_nula(
    client, cenario_historico
):
    app.dependency_overrides[get_current_user_id] = lambda: 2

    resp = await client.get(URL)

    assert resp.status_code == 200
    assert resp.json() == {
        "aluno_id": 2,
        "media_global": None,
        "total_disciplinas": 0,
        "anos": [],
    }


@pytest.mark.parametrize("usuario_id", [10, 11])
async def test_historico_bloqueia_outros_perfis(client, cenario_historico, usuario_id):
    app.dependency_overrides[get_current_user_id] = lambda: usuario_id

    resp = await client.get(URL)

    assert resp.status_code == 403
