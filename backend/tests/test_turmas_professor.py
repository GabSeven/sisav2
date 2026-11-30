from datetime import time

import pytest

from sisav.academico.models import Disciplina, Turma
from sisav.academico.routers.grade import semestre_atual
from sisav.auth.dependencies import get_current_user_id
from sisav.main import app
from sisav.usuarios.models import Perfil, Usuario

pytestmark = pytest.mark.asyncio

URL = "/api/v1/academico/professores/me/turmas"
PROFESSOR = 10


@pytest.fixture
async def cenario_turmas_professor(session_factory):
    async with session_factory() as db:
        db.add_all(
            [
                Usuario(
                    id=PROFESSOR,
                    nome="Professor Teste",
                    nome_de_usuario="prof_teste",
                    senha_hash="x",
                    perfil=Perfil.PROFESSOR,
                ),
                Usuario(
                    id=11,
                    nome="Aluno Teste",
                    nome_de_usuario="aluno_teste",
                    senha_hash="x",
                    perfil=Perfil.ALUNO,
                ),
                Usuario(
                    id=12,
                    nome="Gestor Teste",
                    nome_de_usuario="gestor_teste",
                    senha_hash="x",
                    perfil=Perfil.GESTOR,
                ),
                Disciplina(id=1, nome="Construção de Software", carga_horaria=60),
            ]
        )
        await db.flush()
        comum = dict(
            professor_id=PROFESSOR,
            sala="I-12",
            horario_inicio=time(8, 0),
            horario_fim=time(9, 40),
            disciplina_id=1,
        )
        db.add_all(
            [
                Turma(
                    id=1,
                    codigo="A",
                    semestre="2026.1",
                    dia_semana="segunda",
                    **comum,
                ),
                Turma(
                    id=2,
                    codigo="B",
                    semestre="2026.2",
                    dia_semana="quarta",
                    **comum,
                ),
                Turma(
                    id=3,
                    codigo="C",
                    semestre="2026.2",
                    dia_semana="terca",
                    **comum,
                ),
            ]
        )
        await db.commit()


async def test_professor_recebe_apenas_turmas_do_semestre(client, cenario_turmas_professor):
    app.dependency_overrides[get_current_user_id] = lambda: PROFESSOR

    r = await client.get(URL, params={"semestre": "2026.2"})

    assert r.status_code == 200
    body = r.json()
    assert body["semestre"] == "2026.2"
    assert [a["id_turma"] for a in body["aulas"]] == [3, 2]


async def test_semestre_padrao_e_o_corrente(client, cenario_turmas_professor):
    app.dependency_overrides[get_current_user_id] = lambda: PROFESSOR

    r = await client.get(URL)

    assert r.status_code == 200
    body = r.json()
    assert body["semestre"] == semestre_atual()
    assert all(a["id_turma"] in {2, 3} for a in body["aulas"])


async def test_professor_sem_turmas_recebe_lista_vazia(
    client, session_factory, cenario_turmas_professor
):
    async with session_factory() as db:
        db.add(
            Usuario(
                id=13,
                nome="Professor Novo",
                nome_de_usuario="prof_novo",
                senha_hash="x",
                perfil=Perfil.PROFESSOR,
            )
        )
        await db.commit()
    app.dependency_overrides[get_current_user_id] = lambda: 13

    r = await client.get(URL)

    assert r.status_code == 200
    assert r.json() == {"semestre": semestre_atual(), "aulas": []}


@pytest.mark.parametrize("usuario_id", [11, 12])
async def test_sem_perfil_de_professor_recebe_403(
    client, cenario_turmas_professor, usuario_id
):
    app.dependency_overrides[get_current_user_id] = lambda: usuario_id

    r = await client.get(URL)

    assert r.status_code == 403
    assert "professores" in r.json()["detail"].lower()
