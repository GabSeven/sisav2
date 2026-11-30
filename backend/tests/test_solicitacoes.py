from datetime import UTC, datetime, timedelta

import pytest

from sisav.auth.dependencies import get_current_user_id
from sisav.core.config import get_settings
from sisav.main import app
from sisav.solicitacoes.models import Solicitacao, StatusSolicitacao, gerar_protocolo
from sisav.usuarios.models import Perfil, Usuario

URL = f"{get_settings().api_v1_prefix}/solicitacoes"
PDF = b"%PDF-1.4 conteudo de teste"
JPG = b"\xff\xd8\xff\xe0" + b"0" * 20


@pytest.fixture
def pasta_uploads(tmp_path, monkeypatch):
    """Grava os anexos numa pasta temporária, não na pasta real do projeto."""
    monkeypatch.setattr(get_settings(), "upload_dir", tmp_path)
    return tmp_path


@pytest.fixture
async def usuarios(session_factory):
    async with session_factory() as db:
        db.add_all(
            [
                Usuario(
                    id=1,
                    nome="Aluno",
                    nome_de_usuario="aluno",
                    senha_hash="x",
                    perfil=Perfil.ALUNO,
                ),
                Usuario(
                    id=2,
                    nome="Prof",
                    nome_de_usuario="prof",
                    senha_hash="x",
                    perfil=Perfil.PROFESSOR,
                ),
            ]
        )
        await db.commit()


def _form(**extra):
    dados = {
        "tipo": "Atestado de Matrícula",
        "descricao": "Preciso comprovar vínculo para o estágio.",
    }
    dados.update(extra)
    return dados


def test_gerar_protocolo():
    assert gerar_protocolo(42, 2026) == "SOL-2026-000042"


# --- POST /solicitacoes (T005.2) e upload no FileStore (T005.4) ------------


@pytest.mark.asyncio
async def test_criar_solicitacao_gera_protocolo(client, usuarios, pasta_uploads):
    resp = await client.post(URL, data=_form())
    assert resp.status_code == 201, resp.text
    body = resp.json()
    assert body["protocolo"] == f"SOL-{datetime.now(UTC).year}-000001"
    assert body["status"] == "Em análise"
    assert body["resposta_secretaria"] is None
    assert body["anexos"] == []


@pytest.mark.asyncio
async def test_upload_grava_arquivos_no_filestore(client, usuarios, pasta_uploads):
    resp = await client.post(
        URL,
        data=_form(tipo="Atividade Domiciliar"),
        files=[
            ("anexos", ("atestado.pdf", PDF, "application/pdf")),
            ("anexos", ("foto.jpg", JPG, "image/jpeg")),
        ],
    )
    assert resp.status_code == 201, resp.text
    anexos = resp.json()["anexos"]
    assert len(anexos) == 2
    assert anexos[0].endswith(".pdf") and anexos[1].endswith(".jpg")

    gravados = sorted((pasta_uploads / "solicitacoes").iterdir())
    assert len(gravados) == 2
    conteudos = {arquivo.read_bytes() for arquivo in gravados}
    assert conteudos == {PDF, JPG}


@pytest.mark.asyncio
async def test_upload_rejeita_tipo_nao_permitido(client, usuarios, pasta_uploads):
    resp = await client.post(
        URL,
        data=_form(),
        files=[("anexos", ("planilha.xlsx", b"PK\x03\x04", "application/vnd.ms-excel"))],
    )
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_upload_rejeita_arquivo_disfarcado_e_nao_grava_nada(client, usuarios, pasta_uploads):
    resp = await client.post(
        URL,
        data=_form(),
        files=[
            ("anexos", ("ok.pdf", PDF, "application/pdf")),
            ("anexos", ("virus.pdf", b"MZ executavel", "application/pdf")),
        ],
    )
    assert resp.status_code == 422
    assert not (pasta_uploads / "solicitacoes").exists()


@pytest.mark.asyncio
async def test_upload_rejeita_arquivo_maior_que_5mb(client, usuarios, pasta_uploads):
    grande = b"%PDF" + b"0" * (5 * 1024 * 1024)
    resp = await client.post(
        URL, data=_form(), files=[("anexos", ("grande.pdf", grande, "application/pdf"))]
    )
    assert resp.status_code == 422
    assert "5 MB" in resp.json()["detail"]


@pytest.mark.asyncio
async def test_criar_solicitacao_rejeita_tipo_inexistente(client, usuarios, pasta_uploads):
    resp = await client.post(URL, data=_form(tipo="Pedido inventado"))
    assert resp.status_code == 422


# --- GET /solicitacoes/me (T009.1) -----------------------------------------


async def _popular(session_factory):
    agora = datetime.now(UTC)
    async with session_factory() as db:
        dados = [
            (1, "Atestado de Matrícula", StatusSolicitacao.DEFERIDA, agora - timedelta(days=30)),
            (1, "Atividade Domiciliar", StatusSolicitacao.INDEFERIDA, agora - timedelta(days=10)),
            (1, "Equivalência de Disciplinas", StatusSolicitacao.EM_ANALISE, agora),
            (2, "Atestado de Matrícula", StatusSolicitacao.EM_ANALISE, agora),  # outro usuário
        ]
        for i, (aluno_id, tipo, status_, criada_em) in enumerate(dados, start=1):
            db.add(
                Solicitacao(
                    id=i,
                    protocolo=gerar_protocolo(i, criada_em.year),
                    aluno_id=aluno_id,
                    tipo=tipo,
                    descricao="Teste",
                    status=status_.value,
                    anexos=[],
                    criada_em=criada_em,
                )
            )
        await db.commit()
    return agora


@pytest.mark.asyncio
async def test_listar_minhas_solicitacoes(client, usuarios, session_factory):
    await _popular(session_factory)

    resp = await client.get(f"{URL}/me")
    assert resp.status_code == 200
    body = resp.json()
    assert body["total"] == 3
    assert (body["em_analise"], body["deferidas"], body["indeferidas"]) == (1, 1, 1)
    assert [s["id"] for s in body["solicitacoes"]] == [3, 2, 1]  # mais recente primeiro


@pytest.mark.asyncio
async def test_listar_filtra_por_status(client, usuarios, session_factory):
    await _popular(session_factory)

    resp = await client.get(f"{URL}/me", params={"status": "Deferida"})
    assert [s["id"] for s in resp.json()["solicitacoes"]] == [1]


@pytest.mark.asyncio
async def test_listar_filtra_por_periodo(client, usuarios, session_factory):
    agora = await _popular(session_factory)

    inicio = (agora - timedelta(days=15)).date().isoformat()
    resp = await client.get(f"{URL}/me", params={"data_inicio": inicio})
    assert [s["id"] for s in resp.json()["solicitacoes"]] == [3, 2]

    fim = (agora - timedelta(days=20)).date().isoformat()
    resp = await client.get(f"{URL}/me", params={"data_fim": fim})
    assert [s["id"] for s in resp.json()["solicitacoes"]] == [1]


@pytest.mark.asyncio
async def test_solicitacoes_bloqueia_professor(client, usuarios):
    app.dependency_overrides[get_current_user_id] = lambda: 2
    assert (await client.get(f"{URL}/me")).status_code == 403
    assert (await client.post(URL, data=_form())).status_code == 403