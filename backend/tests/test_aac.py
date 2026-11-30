from datetime import date, timedelta

import pytest

from sisav.aac.models import AAC, SituacaoAAC
from sisav.auth.dependencies import get_current_user_id
from sisav.core.config import get_settings
from sisav.main import app
from sisav.usuarios.models import Perfil, Usuario

URL = f"{get_settings().api_v1_prefix}/aac"
PDF = b"%PDF-1.4 conteudo de teste"
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 20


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
        "atividade": "Semana da Computação UEM 2026",
        "tipo": "Palestra",
        "horas": "8",
        "data": "2026-09-22",
    }
    dados.update(extra)
    return dados


@pytest.mark.asyncio
async def test_submeter_aac_com_anexos(client, usuarios, pasta_uploads):
    resp = await client.post(
        URL,
        data=_form(),
        files=[
            ("anexos", ("certificado.pdf", PDF, "application/pdf")),
            ("anexos", ("foto.png", PNG, "image/png")),
        ],
    )
    assert resp.status_code == 201, resp.text
    body = resp.json()
    assert body["situacao"] == "Em análise"
    assert body["tipo"] == "Palestra"
    assert body["horas"] == 8
    assert len(body["anexos"]) == 2
    assert all(a.startswith("/uploads/aac/") for a in body["anexos"])
    assert len(list((pasta_uploads / "aac").iterdir())) == 2


@pytest.mark.asyncio
async def test_submeter_aac_sem_anexo(client, usuarios, pasta_uploads):
    resp = await client.post(URL, data=_form())
    assert resp.status_code == 201
    assert resp.json()["anexos"] == []


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "extra",
    [
        {"tipo": "Tipo inventado"},
        {"horas": "0"},
        {"data": (date.today() + timedelta(days=1)).isoformat()},
    ],
)
async def test_submeter_aac_valida_campos(client, usuarios, pasta_uploads, extra):
    resp = await client.post(URL, data=_form(**extra))
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_submeter_aac_rejeita_arquivo_disfarcado(client, usuarios, pasta_uploads):
    resp = await client.post(
        URL,
        data=_form(),
        files=[("anexos", ("virus.pdf", b"MZ executavel", "application/pdf"))],
    )
    assert resp.status_code == 422
    assert not (pasta_uploads / "aac").exists()


@pytest.mark.asyncio
async def test_consultar_minhas_aac_soma_so_aprovadas(client, usuarios, session_factory):
    async with session_factory() as db:
        db.add_all(
            [
                AAC(
                    aluno_id=1,
                    atividade="Extensão",
                    tipo="Extensão",
                    horas=40,
                    data=date(2026, 6, 1),
                    situacao=SituacaoAAC.APROVADO.value,
                    anexos=[],
                ),
                AAC(
                    aluno_id=1,
                    atividade="Monitoria",
                    tipo="Monitoria",
                    horas=60,
                    data=date(2025, 4, 30),
                    situacao=SituacaoAAC.APROVADO.value,
                    anexos=[],
                ),
                AAC(
                    aluno_id=1,
                    atividade="Congresso",
                    tipo="Congresso",
                    horas=20,
                    data=date(2026, 8, 10),
                    situacao=SituacaoAAC.EM_ANALISE.value,
                    anexos=[],
                ),
                AAC(
                    aluno_id=2,
                    atividade="Outro usuário",
                    tipo="Palestra",
                    horas=99,
                    data=date(2026, 1, 1),
                    situacao=SituacaoAAC.APROVADO.value,
                    anexos=[],
                ),
            ]
        )
        await db.commit()

    resp = await client.get(f"{URL}/me")
    assert resp.status_code == 200
    body = resp.json()
    assert body["horas_exigidas"] == 200
    assert body["horas_aprovadas"] == 100
    assert body["horas_restantes"] == 100
    assert body["percentual_concluido"] == 50
    assert [a["atividade"] for a in body["atividades"]] == ["Congresso", "Extensão", "Monitoria"]


@pytest.mark.asyncio
async def test_aac_bloqueia_professor(client, usuarios):
    app.dependency_overrides[get_current_user_id] = lambda: 2
    assert (await client.get(f"{URL}/me")).status_code == 403
    assert (await client.post(URL, data=_form())).status_code == 403