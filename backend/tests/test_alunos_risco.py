import csv
import io
from datetime import date, time

import pytest

from sisav.academico.models import (
    Avaliacao,
    Disciplina,
    Matricula,
    Nota,
    RegistroFrequencia,
    Turma,
)
from sisav.auth.dependencies import get_current_user_id
from sisav.core.config import get_settings
from sisav.main import app
from sisav.usuarios.models import Perfil, Usuario

URL = f"{get_settings().api_v1_prefix}/academico/turmas/1/alunos-risco"
PROFESSOR = 10


def como(usuario_id: int) -> None:
    app.dependency_overrides[get_current_user_id] = lambda: usuario_id


@pytest.fixture
async def turma_com_notas(session_factory):
    """
    Construção de Software (60h -> limite 15 faltas). Situação esperada:
      Ana   nota 8,0                      -> Regular
      Bruno nota 4,0                      -> Em exame
      Carla nota 9,0 + 16 faltas          -> Reprovado por falta
      Davi  nota 4,0 + exame 3,0          -> Reprovado
      Eva   sem notas                     -> Sem notas
    """
    alunos = [(1, "Ana"), (2, "Bruno"), (3, "Carla"), (4, "Davi"), (5, "Eva")]
    async with session_factory() as db:
        db.add_all(
            [
                Usuario(
                    id=PROFESSOR,
                    nome="Prof",
                    nome_de_usuario="prof",
                    senha_hash="x",
                    perfil=Perfil.PROFESSOR,
                ),
                Usuario(
                    id=11,
                    nome="Outro Prof",
                    nome_de_usuario="prof2",
                    senha_hash="x",
                    perfil=Perfil.PROFESSOR,
                ),
                *[
                    Usuario(
                        id=i, nome=nome, nome_de_usuario=nome, senha_hash="x", perfil=Perfil.ALUNO
                    )
                    for i, nome in alunos
                ],
                Disciplina(id=1, nome="Construção de Software", carga_horaria=60),
            ]
        )
        await db.flush()
        db.add(
            Turma(
                id=1,
                codigo="A",
                semestre="2026.2",
                sala="I-12",
                dia_semana="segunda",
                horario_inicio=time(8, 0),
                horario_fim=time(9, 40),
                disciplina_id=1,
                professor_id=PROFESSOR,
            )
        )
        await db.flush()
        db.add_all([Matricula(id=i, aluno_id=i, turma_id=1, ano_letivo=2026) for i, _ in alunos])
        db.add_all(
            [
                Avaliacao(id=1, nome="Provas", peso=100, tipo="criterio", codigo="1", turma_id=1),
                Avaliacao(
                    id=2,
                    nome="Prova 1",
                    peso=100,
                    tipo="avaliacao",
                    codigo="1-1",
                    turma_id=1,
                    pai_id=1,
                ),
                Avaliacao(id=3, nome="Exame", peso=100, tipo="exame", codigo="EX", turma_id=1),
            ]
        )
        await db.flush()
        db.add_all(
            [
                Nota(avaliacao_id=2, matricula_id=1, valor=800),
                Nota(avaliacao_id=2, matricula_id=2, valor=400),
                Nota(avaliacao_id=2, matricula_id=3, valor=900),
                Nota(avaliacao_id=2, matricula_id=4, valor=400),
                Nota(avaliacao_id=3, matricula_id=4, valor=300),
                RegistroFrequencia(
                    matricula_id=3,
                    data=date(2026, 9, 7),
                    horario_inicio=time(8, 0),
                    horario_fim=time(9, 40),
                    faltas=16,
                ),
            ]
        )
        await db.commit()


@pytest.mark.asyncio
async def test_lista_todos_com_situacao(client, turma_com_notas):
    como(PROFESSOR)
    resp = await client.get(URL, params={"somente_risco": "false"})
    assert resp.status_code == 200, resp.text
    body = resp.json()

    situacoes = {a["nome"]: a["situacao"] for a in body["alunos"]}
    assert situacoes == {
        "Ana": "Regular",
        "Bruno": "Em exame",
        "Carla": "Reprovado por falta",
        "Davi": "Reprovado",
        "Eva": "Sem notas",
    }
    assert (body["total_alunos"], body["em_exame"], body["reprovados_por_falta"]) == (5, 1, 1)

    ana = next(a for a in body["alunos"] if a["nome"] == "Ana")
    assert ana["media_parcial"] == 8.0
    assert ana["em_risco"] is False
    carla = next(a for a in body["alunos"] if a["nome"] == "Carla")
    assert (carla["total_faltas"], carla["limite_faltas"]) == (16, 15)


@pytest.mark.asyncio
async def test_por_padrao_lista_so_quem_esta_em_risco(client, turma_com_notas):
    como(PROFESSOR)
    body = (await client.get(URL)).json()
    assert [a["nome"] for a in body["alunos"]] == ["Bruno", "Carla", "Davi"]
    assert all(a["em_risco"] for a in body["alunos"])


@pytest.mark.asyncio
async def test_outro_professor_nao_acessa(client, turma_com_notas):
    como(11)
    assert (await client.get(URL)).status_code == 403
    assert (await client.get(f"{URL}/exportar")).status_code == 403


@pytest.mark.asyncio
async def test_exportar_csv(client, turma_com_notas):
    como(PROFESSOR)
    resp = await client.get(f"{URL}/exportar", params={"formato": "csv"})
    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("text/csv")
    assert 'filename="alunos-risco-turma-1.csv"' in resp.headers["content-disposition"]

    linhas = list(csv.reader(io.StringIO(resp.content.decode("utf-8-sig")), delimiter=";"))
    assert linhas[0] == ["Aluno", "Média parcial", "Faltas", "Limite de faltas", "Situação"]
    assert linhas[1:] == [
        ["Bruno", "4,0", "0", "15", "Em exame"],
        ["Carla", "9,0", "16", "15", "Reprovado por falta"],
        ["Davi", "4,0", "0", "15", "Reprovado"],
    ]


@pytest.mark.asyncio
async def test_exportar_pdf(client, turma_com_notas):
    como(PROFESSOR)
    resp = await client.get(f"{URL}/exportar", params={"formato": "pdf"})
    assert resp.status_code == 200
    assert resp.headers["content-type"] == "application/pdf"
    assert resp.content.startswith(b"%PDF")


@pytest.mark.asyncio
async def test_exportar_formato_invalido(client, turma_com_notas):
    como(PROFESSOR)
    resp = await client.get(f"{URL}/exportar", params={"formato": "xlsx"})
    assert resp.status_code == 422