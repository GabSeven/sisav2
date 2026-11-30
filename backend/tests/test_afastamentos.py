from datetime import UTC, date, datetime, time, timedelta

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from sisav.academico.models import Disciplina, Matricula, Turma
from sisav.afastamentos.models import Afastamento, StatusAfastamento, status_afastamento
from sisav.auth.dependencies import get_current_user_id
from sisav.core.config import get_settings
from sisav.main import app
from sisav.notificacoes.models import Notificacao
from sisav.usuarios.models import Perfil, Usuario

API = get_settings().api_v1_prefix
URL = f"{API}/academico/professores/me/alunos-afastados"
NOTIFICAR_URL = f"{API}/academico/afastamentos"
HOJE = date.today()
PROFESSOR = 10


# --- regra de prazo (pura) -------------------------------------------------


@pytest.mark.parametrize(
    ("data_fim", "esperado"),
    [
        (HOJE + timedelta(days=5), StatusAfastamento.ATIVO),
        (HOJE, StatusAfastamento.ATIVO),  # último dia ainda conta como ativo
        (HOJE - timedelta(days=1), StatusAfastamento.ENCERRADO),
    ],
)
def test_status_afastamento(data_fim, esperado):
    assert status_afastamento(data_fim, HOJE) == esperado


# --- endpoint ----------------------------------------------------------------


@pytest.fixture
async def cenario_afastamentos(session_factory):
    """
    Professor 10 leciona a turma 1 (aberta) e a turma 2 (fechada).
    Aluno 1 -> turma 1 | Aluno 2 -> turma 3 (outro professor) | Aluno 3 -> turma 2 (fechada)
    """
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
                Usuario(
                    id=1, nome="Ana", nome_de_usuario="ana", senha_hash="x", perfil=Perfil.ALUNO
                ),
                Usuario(
                    id=2, nome="Bia", nome_de_usuario="bia", senha_hash="x", perfil=Perfil.ALUNO
                ),
                Usuario(
                    id=3, nome="Caio", nome_de_usuario="caio", senha_hash="x", perfil=Perfil.ALUNO
                ),
                Disciplina(id=1, nome="Construção de Software", carga_horaria=60),
            ]
        )
        await db.flush()
        comum = dict(
            semestre="2026.2",
            sala="I-12",
            dia_semana="segunda",
            horario_inicio=time(8, 0),
            horario_fim=time(9, 40),
            disciplina_id=1,
        )
        db.add_all(
            [
                Turma(id=1, codigo="A", professor_id=PROFESSOR, **comum),
                Turma(
                    id=2,
                    codigo="B",
                    professor_id=PROFESSOR,
                    fechada_em=datetime.now(UTC),
                    **comum,
                ),
                Turma(id=3, codigo="C", professor_id=11, **comum),
            ]
        )
        await db.flush()
        db.add_all(
            [
                Matricula(aluno_id=1, turma_id=1, ano_letivo=2026),
                Matricula(aluno_id=2, turma_id=3, ano_letivo=2026),
                Matricula(aluno_id=3, turma_id=2, ano_letivo=2026),
            ]
        )

        def afastamento(id_, aluno_id, inicio, fim, tipo="Atividade Domiciliar"):
            return Afastamento(
                id=id_,
                aluno_id=aluno_id,
                tipo=tipo,
                motivo="Motivo de teste",
                data_inicio=inicio,
                data_fim=fim,
            )

        db.add_all(
            [
                afastamento(1, 1, HOJE - timedelta(days=10), HOJE),  # ativo (último dia)
                afastamento(
                    2,
                    1,
                    HOJE - timedelta(days=60),
                    HOJE - timedelta(days=1),
                    tipo="Afastamento por COVID",
                ),  # encerrado ontem
                afastamento(3, 2, HOJE, HOJE + timedelta(days=30)),  # aluno de outro professor
                afastamento(4, 3, HOJE, HOJE + timedelta(days=30)),  # turma já fechada
            ]
        )
        await db.commit()


@pytest.mark.asyncio
async def test_lista_so_alunos_das_turmas_abertas_do_professor(client, cenario_afastamentos):
    app.dependency_overrides[get_current_user_id] = lambda: PROFESSOR

    resp = await client.get(URL)
    assert resp.status_code == 200
    body = resp.json()

    assert [a["id"] for a in body["alunos"]] == [1, 2]
    assert (body["ativos"], body["encerrados"]) == (1, 1)

    ativo, encerrado = body["alunos"]
    assert ativo["nome"] == "Ana"
    assert ativo["matricula"] == "ana"
    assert ativo["status"] == "Ativo"
    assert ativo["dias_restantes"] == 0
    assert ativo["disciplinas"] == ["Construção de Software"]
    assert encerrado["status"] == "Encerrado"
    assert encerrado["tipo"] == "Afastamento por COVID"


@pytest.mark.asyncio
async def test_filtra_por_status(client, cenario_afastamentos):
    app.dependency_overrides[get_current_user_id] = lambda: PROFESSOR

    resp = await client.get(URL, params={"status": "Ativo"})
    body = resp.json()
    assert [a["id"] for a in body["alunos"]] == [1]
    assert (body["ativos"], body["encerrados"]) == (1, 1)  # contagem não muda com filtro


@pytest.mark.asyncio
async def test_professor_sem_turmas_recebe_lista_vazia(
    client, session_factory, cenario_afastamentos
):
    async with session_factory() as db:
        db.add(
            Usuario(
                id=12,
                nome="Prof Novo",
                nome_de_usuario="prof3",
                senha_hash="x",
                perfil=Perfil.PROFESSOR,
            )
        )
        await db.commit()
    app.dependency_overrides[get_current_user_id] = lambda: 12

    resp = await client.get(URL)
    assert resp.status_code == 200
    assert resp.json() == {"ativos": 0, "encerrados": 0, "alunos": []}


@pytest.mark.asyncio
async def test_aluno_nao_acessa(client, cenario_afastamentos):
    app.dependency_overrides[get_current_user_id] = lambda: 1
    assert (await client.get(URL)).status_code == 403


@pytest.mark.asyncio
async def test_banco_rejeita_periodo_invertido(session_factory, cenario_afastamentos):
    async with session_factory() as db:
        db.add(
            Afastamento(
                aluno_id=1,
                tipo="Atividade Domiciliar",
                motivo="Período inválido",
                data_inicio=HOJE,
                data_fim=HOJE - timedelta(days=1),
            )
        )
        with pytest.raises(IntegrityError):
            await db.commit()


# --- notificação e flag de aviso -------------------------------------------


@pytest.mark.asyncio
async def test_notificar_grava_flag_e_cria_notificacao(
    client, session_factory, cenario_afastamentos
):
    app.dependency_overrides[get_current_user_id] = lambda: PROFESSOR

    resp = await client.post(f"{NOTIFICAR_URL}/1/notificar")
    assert resp.status_code == 200
    corpo = resp.json()
    assert corpo["afastamento_id"] == 1
    assert corpo["notificado_em"] is not None

    async with session_factory() as db:
        afastamento = await db.get(Afastamento, 1)
        assert afastamento.notificado_em is not None
        assert afastamento.notificado_por_id == PROFESSOR
        notificacoes = (
            await db.scalars(select(Notificacao).where(Notificacao.usuario_id == 1))
        ).all()
        assert len(notificacoes) == 1
        assert "Construção de Software" in notificacoes[0].mensagem

    lista = await client.get(URL)
    assert lista.json()["alunos"][0]["notificado_em"] == corpo["notificado_em"]


@pytest.mark.asyncio
async def test_notificar_e_idempotente(
    client, session_factory, cenario_afastamentos
):
    app.dependency_overrides[get_current_user_id] = lambda: PROFESSOR

    primeira = await client.post(f"{NOTIFICAR_URL}/1/notificar")
    segunda = await client.post(f"{NOTIFICAR_URL}/1/notificar")
    assert primeira.json()["notificado_em"] == segunda.json()["notificado_em"]

    async with session_factory() as db:
        notificacoes = (
            await db.scalars(select(Notificacao).where(Notificacao.usuario_id == 1))
        ).all()
        assert len(notificacoes) == 1


@pytest.mark.asyncio
async def test_nao_notifica_afastamento_encerrado(client, cenario_afastamentos):
    app.dependency_overrides[get_current_user_id] = lambda: PROFESSOR
    assert (await client.post(f"{NOTIFICAR_URL}/2/notificar")).status_code == 409


@pytest.mark.asyncio
async def test_nao_notifica_aluno_de_outro_professor(client, cenario_afastamentos):
    app.dependency_overrides[get_current_user_id] = lambda: PROFESSOR
    assert (await client.post(f"{NOTIFICAR_URL}/3/notificar")).status_code == 404


@pytest.mark.asyncio
async def test_notificar_todos_apenas_ativos_do_professor(
    client, session_factory, cenario_afastamentos
):
    app.dependency_overrides[get_current_user_id] = lambda: PROFESSOR

    primeira = await client.post(f"{NOTIFICAR_URL}/notificar-todos")
    assert primeira.status_code == 200
    assert primeira.json() == {"notificados": 1}

    segunda = await client.post(f"{NOTIFICAR_URL}/notificar-todos")
    assert segunda.json() == {"notificados": 0}

    async with session_factory() as db:
        assert (await db.get(Afastamento, 2)).notificado_em is None
        assert (await db.get(Afastamento, 3)).notificado_em is None
        assert (await db.get(Afastamento, 4)).notificado_em is None


@pytest.mark.asyncio
async def test_aluno_nao_notifica(client, cenario_afastamentos):
    app.dependency_overrides[get_current_user_id] = lambda: 1
    assert (await client.post(f"{NOTIFICAR_URL}/1/notificar")).status_code == 403