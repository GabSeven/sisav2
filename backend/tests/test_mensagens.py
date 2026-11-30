from datetime import UTC, datetime, timedelta

import pytest

from sisav.auth.dependencies import get_current_user_id
from sisav.core.config import get_settings
from sisav.main import app
from sisav.mensagens.models import Mensagem
from sisav.usuarios.models import Perfil, Usuario

PREFIXO = f"{get_settings().api_v1_prefix}/mensagens"


async def _popular_usuarios(session_factory):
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
                    nome="Professor Teste",
                    nome_de_usuario="prof1",
                    senha_hash="x",
                    perfil=Perfil.PROFESSOR,
                ),
                Usuario(
                    id=3,
                    nome="Gestor Teste",
                    nome_de_usuario="gestor1",
                    senha_hash="x",
                    perfil=Perfil.GESTOR,
                ),
            ]
        )
        await db.commit()


@pytest.mark.asyncio
async def test_enviar_mensagem_cria_registro(client, session_factory):
    await _popular_usuarios(session_factory)

    resp = await client.post(
        PREFIXO,
        json={
            "destinatario_id": 2,
            "assunto": "Dúvida sobre notas",
            "corpo": "Professora, poderia revisar a nota da avaliação?",
        },
    )

    assert resp.status_code == 201
    corpo = resp.json()
    assert corpo["remetente_id"] == 1
    assert corpo["destinatario_id"] == 2
    assert corpo["assunto"] == "Dúvida sobre notas"
    assert corpo["lida"] is False

    async with session_factory() as db:
        mensagem = await db.get(Mensagem, corpo["id"])
        assert mensagem is not None
        assert mensagem.corpo == "Professora, poderia revisar a nota da avaliação?"


@pytest.mark.asyncio
async def test_enviar_mensagem_para_si_retorna_422(client, session_factory):
    await _popular_usuarios(session_factory)

    resp = await client.post(
        PREFIXO,
        json={"destinatario_id": 1, "assunto": "Teste", "corpo": "Não pode."},
    )

    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_enviar_mensagem_para_contato_inexistente_retorna_404(client, session_factory):
    await _popular_usuarios(session_factory)

    resp = await client.post(
        PREFIXO,
        json={"destinatario_id": 999, "assunto": "Teste", "corpo": "Não existe."},
    )

    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_listar_conversas_agrupa_por_contato_e_conta_nao_lidas(client, session_factory):
    await _popular_usuarios(session_factory)
    agora = datetime.now(UTC)
    async with session_factory() as db:
        db.add_all(
            [
                Mensagem(
                    remetente_id=1,
                    destinatario_id=2,
                    assunto="Antiga",
                    corpo="Mensagem antiga.",
                    criada_em=agora - timedelta(hours=3),
                ),
                Mensagem(
                    remetente_id=1,
                    destinatario_id=3,
                    assunto="Intermediária",
                    corpo="Enviada ao gestor.",
                    criada_em=agora - timedelta(hours=2),
                ),
                Mensagem(
                    remetente_id=2,
                    destinatario_id=1,
                    assunto="Recente",
                    corpo="Resposta do professor.",
                    criada_em=agora - timedelta(hours=1),
                ),
            ]
        )
        await db.commit()

    resp = await client.get(f"{PREFIXO}/conversas")

    assert resp.status_code == 200
    corpo = resp.json()
    assert corpo["total_nao_lidas"] == 1
    assert [item["contato"]["id"] for item in corpo["conversas"]] == [2, 3]
    assert [item["total_mensagens"] for item in corpo["conversas"]] == [2, 1]
    assert [item["nao_lidas"] for item in corpo["conversas"]] == [1, 0]
    assert corpo["conversas"][0]["ultima_mensagem"]["assunto"] == "Recente"


@pytest.mark.asyncio
async def test_listar_conversas_de_outro_usuario_nao_inclui_conversas_alheias(
    client, session_factory
):
    await _popular_usuarios(session_factory)
    async with session_factory() as db:
        db.add(
            Mensagem(
                remetente_id=1,
                destinatario_id=2,
                assunto="Privada",
                corpo="Só entre 1 e 2.",
            )
        )
        await db.commit()
    app.dependency_overrides[get_current_user_id] = lambda: 3

    resp = await client.get(f"{PREFIXO}/conversas")

    assert resp.status_code == 200
    assert resp.json() == {"conversas": [], "total_nao_lidas": 0}


@pytest.mark.asyncio
async def test_obter_conversa_e_idempotente_e_nao_altera_lidas(client, session_factory):
    await _popular_usuarios(session_factory)
    agora = datetime.now(UTC)
    async with session_factory() as db:
        db.add_all(
            [
                Mensagem(
                    remetente_id=2,
                    destinatario_id=1,
                    assunto="Pergunta",
                    corpo="Primeira mensagem.",
                    criada_em=agora - timedelta(minutes=3),
                ),
                Mensagem(
                    remetente_id=1,
                    destinatario_id=2,
                    assunto="Resposta",
                    corpo="Segunda mensagem.",
                    criada_em=agora - timedelta(minutes=2),
                ),
                Mensagem(
                    remetente_id=2,
                    destinatario_id=1,
                    assunto="Complemento",
                    corpo="Terceira mensagem.",
                    criada_em=agora - timedelta(minutes=1),
                ),
            ]
        )
        await db.commit()

    resp = await client.get(f"{PREFIXO}/conversas/2")

    assert resp.status_code == 200
    corpo = resp.json()
    assert corpo["contato"]["nome"] == "Professor Teste"
    assert [item["corpo"] for item in corpo["mensagens"]] == [
        "Primeira mensagem.",
        "Segunda mensagem.",
        "Terceira mensagem.",
    ]
    assert corpo["nao_lidas"] == 2
    assert [item["lida"] for item in corpo["mensagens"]] == [False, False, False]
    assert (await client.get(f"{PREFIXO}/conversas/2")).json() == corpo

    lista = (await client.get(f"{PREFIXO}/conversas")).json()
    assert lista["total_nao_lidas"] == 2


@pytest.mark.asyncio
async def test_marcar_conversa_como_lida_e_explicito_e_idempotente(client, session_factory):
    await _popular_usuarios(session_factory)
    agora = datetime.now(UTC)
    async with session_factory() as db:
        db.add_all(
            [
                Mensagem(
                    remetente_id=2,
                    destinatario_id=1,
                    assunto="Pergunta",
                    corpo="Primeira mensagem.",
                    criada_em=agora - timedelta(minutes=2),
                ),
                Mensagem(
                    remetente_id=1,
                    destinatario_id=2,
                    assunto="Resposta",
                    corpo="Segunda mensagem.",
                    criada_em=agora - timedelta(minutes=1),
                ),
            ]
        )
        await db.commit()

    primeira = await client.patch(f"{PREFIXO}/conversas/2/marcar-lidas")
    segunda = await client.patch(f"{PREFIXO}/conversas/2/marcar-lidas")

    assert primeira.status_code == 200
    assert primeira.json() == {"atualizadas": 1}
    assert segunda.json() == {"atualizadas": 0}

    conversa = (await client.get(f"{PREFIXO}/conversas/2")).json()
    assert conversa["nao_lidas"] == 0
    assert [item["lida"] for item in conversa["mensagens"]] == [True, False]


@pytest.mark.asyncio
async def test_obter_conversa_com_contato_inexistente_retorna_404(client, session_factory):
    await _popular_usuarios(session_factory)

    resp = await client.get(f"{PREFIXO}/conversas/999")

    assert resp.status_code == 404
