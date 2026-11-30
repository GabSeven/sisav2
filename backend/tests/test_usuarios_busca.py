import pytest

from sisav.auth.dependencies import get_current_user_id
from sisav.auth.security import gerar_hash
from sisav.core.config import get_settings
from sisav.main import app
from sisav.usuarios.models import Perfil, Usuario

PREFIXO = get_settings().api_v1_prefix


async def _criar_usuarios(session_factory):
    senha = gerar_hash("senha123")
    async with session_factory() as db:
        db.add_all(
            [
                Usuario(
                    id=1,
                    nome="Ana Silva",
                    nome_de_usuario="ra10001",
                    senha_hash=senha,
                    perfil=Perfil.ALUNO,
                    email_alternativo="ana@externo.com",
                    telefone="44999990001",
                    foto_perfil="ana_privada.jpg",
                ),
                Usuario(
                    id=2,
                    nome="Ana Paula Souza",
                    nome_de_usuario="prof_ana",
                    senha_hash=senha,
                    perfil=Perfil.PROFESSOR,
                    foto_perfil="ana.jpg",
                ),
                Usuario(
                    id=3,
                    nome="Bruno Costa",
                    nome_de_usuario="ra10002",
                    senha_hash=senha,
                    perfil=Perfil.ALUNO,
                ),
                Usuario(
                    id=4,
                    nome="Gestor Local",
                    nome_de_usuario="gestor1",
                    senha_hash=senha,
                    perfil=Perfil.GESTOR,
                ),
            ]
        )
        await db.commit()


def _como(usuario_id: int):
    override_anterior = app.dependency_overrides.get(get_current_user_id)
    app.dependency_overrides[get_current_user_id] = lambda: usuario_id
    return override_anterior


def _restaurar(override_anterior):
    if override_anterior is None:
        app.dependency_overrides.pop(get_current_user_id, None)
    else:
        app.dependency_overrides[get_current_user_id] = override_anterior


@pytest.mark.asyncio
async def test_busca_sem_token_retorna_401(client, session_factory):
    await _criar_usuarios(session_factory)
    override_anterior = app.dependency_overrides.pop(get_current_user_id, None)
    try:
        resp = await client.get(f"{PREFIXO}/usuarios/busca", params={"q": "ana"})
        assert resp.status_code == 401
    finally:
        _restaurar(override_anterior)


@pytest.mark.asyncio
async def test_busca_com_aluno_retorna_403(client, session_factory):
    await _criar_usuarios(session_factory)
    override_anterior = _como(1)
    try:
        resp = await client.get(f"{PREFIXO}/usuarios/busca", params={"q": "ana"})
        assert resp.status_code == 403
    finally:
        _restaurar(override_anterior)


@pytest.mark.asyncio
async def test_busca_por_nome_exclui_proprio_usuario_e_nao_vaza_campos(
    client, session_factory
):
    await _criar_usuarios(session_factory)
    override_anterior = _como(2)
    try:
        resp = await client.get(f"{PREFIXO}/usuarios/busca", params={"q": "ana"})
        assert resp.status_code == 200
        dados = resp.json()
        assert len(dados) == 1
        item = dados[0]
        assert item == {
            "id": 1,
            "nome": "Ana Silva",
            "nome_de_usuario": "ra10001",
            "perfil": "aluno",
        }
        assert "email_institucional" not in item
        assert "foto_url" not in item
        assert "senha_hash" not in item
        assert "email_alternativo" not in item
        assert "telefone" not in item
    finally:
        _restaurar(override_anterior)


@pytest.mark.asyncio
async def test_busca_por_matricula_filtro_perfil_e_paginacao(client, session_factory):
    await _criar_usuarios(session_factory)
    override_anterior = _como(2)
    try:
        resp = await client.get(
            f"{PREFIXO}/usuarios/busca",
            params={"q": "ra100", "perfil": "aluno"},
        )
        assert resp.status_code == 200
        assert [u["nome_de_usuario"] for u in resp.json()] == ["ra10001", "ra10002"]

        resp_paginada = await client.get(
            f"{PREFIXO}/usuarios/busca",
            params={"q": "ra100", "perfil": "aluno", "limit": 1, "offset": 1},
        )
        assert resp_paginada.status_code == 200
        assert [u["nome_de_usuario"] for u in resp_paginada.json()] == ["ra10002"]

        resp_vazio = await client.get(
            f"{PREFIXO}/usuarios/busca",
            params={"q": "ra100", "perfil": "professor"},
        )
        assert resp_vazio.status_code == 200
        assert resp_vazio.json() == []
    finally:
        _restaurar(override_anterior)


@pytest.mark.asyncio
async def test_busca_com_termo_em_branco_retorna_vazio(client, session_factory):
    await _criar_usuarios(session_factory)
    override_anterior = _como(2)
    try:
        resp = await client.get(f"{PREFIXO}/usuarios/busca", params={"q": "   "})
        assert resp.status_code == 200
        assert resp.json() == []
    finally:
        _restaurar(override_anterior)


@pytest.mark.asyncio
async def test_busca_parametros_invalidos(client, session_factory):
    await _criar_usuarios(session_factory)
    override_anterior = _como(2)
    try:
        sem_q = await client.get(f"{PREFIXO}/usuarios/busca")
        q_longa = await client.get(f"{PREFIXO}/usuarios/busca", params={"q": "a" * 101})
        limit_zero = await client.get(
            f"{PREFIXO}/usuarios/busca", params={"q": "ana", "limit": 0}
        )
        limit_alto = await client.get(
            f"{PREFIXO}/usuarios/busca", params={"q": "ana", "limit": 51}
        )
        offset_negativo = await client.get(
            f"{PREFIXO}/usuarios/busca", params={"q": "ana", "offset": -1}
        )

        assert sem_q.status_code == 422
        assert q_longa.status_code == 422
        assert limit_zero.status_code == 422
        assert limit_alto.status_code == 422
        assert offset_negativo.status_code == 422
    finally:
        _restaurar(override_anterior)


@pytest.mark.asyncio
async def test_busca_escapa_curingas(client, session_factory):
    senha = gerar_hash("senha123")
    async with session_factory() as db:
        db.add_all(
            [
                Usuario(
                    id=10,
                    nome="Professor",
                    nome_de_usuario="prof1",
                    senha_hash=senha,
                    perfil=Perfil.PROFESSOR,
                ),
                Usuario(
                    id=11,
                    nome="100% Real",
                    nome_de_usuario="cem",
                    senha_hash=senha,
                    perfil=Perfil.ALUNO,
                ),
                Usuario(
                    id=12,
                    nome="100X Real",
                    nome_de_usuario="xreal",
                    senha_hash=senha,
                    perfil=Perfil.ALUNO,
                ),
                Usuario(
                    id=13,
                    nome="A_B",
                    nome_de_usuario="under",
                    senha_hash=senha,
                    perfil=Perfil.ALUNO,
                ),
                Usuario(
                    id=14,
                    nome="AXB",
                    nome_de_usuario="axb",
                    senha_hash=senha,
                    perfil=Perfil.ALUNO,
                ),
            ]
        )
        await db.commit()

    override_anterior = _como(10)
    try:
        resp_pct = await client.get(f"{PREFIXO}/usuarios/busca", params={"q": "%"})
        assert resp_pct.status_code == 200
        assert [u["nome"] for u in resp_pct.json()] == ["100% Real"]

        resp_under = await client.get(f"{PREFIXO}/usuarios/busca", params={"q": "_"})
        assert resp_under.status_code == 200
        assert [u["nome"] for u in resp_under.json()] == ["A_B"]
    finally:
        _restaurar(override_anterior)


@pytest.mark.asyncio
async def test_busca_desempata_por_id(client, session_factory):
    senha = gerar_hash("senha123")
    async with session_factory() as db:
        db.add_all(
            [
                Usuario(
                    id=20,
                    nome="Professor",
                    nome_de_usuario="prof20",
                    senha_hash=senha,
                    perfil=Perfil.PROFESSOR,
                ),
                Usuario(
                    id=22,
                    nome="Mesmo Nome",
                    nome_de_usuario="user22",
                    senha_hash=senha,
                    perfil=Perfil.ALUNO,
                ),
                Usuario(
                    id=21,
                    nome="Mesmo Nome",
                    nome_de_usuario="user21",
                    senha_hash=senha,
                    perfil=Perfil.ALUNO,
                ),
            ]
        )
        await db.commit()

    override_anterior = _como(20)
    try:
        resp = await client.get(f"{PREFIXO}/usuarios/busca", params={"q": "Mesmo"})
        assert resp.status_code == 200
        assert [u["id"] for u in resp.json()] == [21, 22]
    finally:
        _restaurar(override_anterior)