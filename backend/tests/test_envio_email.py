import logging
import smtplib
from collections.abc import Callable
from email.message import EmailMessage
from typing import Self

import pytest

from sisav.auth import envio
from sisav.core.config import Settings

pytestmark = pytest.mark.asyncio

LINK = "https://app.exemplo/redefinir?token=token-de-teste"


class ServidorSMTPFake:
    def __init__(self, host: str, port: int, falha: Exception | None = None) -> None:
        self.host = host
        self.port = port
        self.falha = falha
        self.starttls_chamado = False
        self.login_chamado: tuple[str, str] | None = None
        self.mensagens: list[tuple[EmailMessage, list[str]]] = []

    def __enter__(self) -> Self:
        return self

    def __exit__(self, *exc: object) -> bool:
        return False

    def starttls(self) -> None:
        self.starttls_chamado = True

    def login(self, usuario: str, senha: str) -> None:
        self.login_chamado = (usuario, senha)

    def send_message(
        self, mensagem: EmailMessage, to_addrs: list[str] | tuple[str, ...] | None = None
    ) -> None:
        if self.falha is not None:
            raise self.falha
        self.mensagens.append((mensagem, list(to_addrs or [])))


@pytest.fixture
def smtp_settings(monkeypatch: pytest.MonkeyPatch) -> Callable[..., Settings]:
    for nome in (
        "SMTP_HOST",
        "SMTP_PORT",
        "SMTP_USER",
        "SMTP_PASSWORD",
        "SMTP_FROM",
        "SMTP_STARTTLS",
        "SMTP_TIMEOUT_S",
    ):
        monkeypatch.delenv(nome, raising=False)

    def _criar(**overrides: object) -> Settings:
        valores = {
            "smtp_host": "smtp.exemplo.com",
            "smtp_port": 2525,
            "smtp_user": "usuario",
            "smtp_password": "segredo",
            "smtp_from": "SISAV <nao-responder@uem.br>",
            "smtp_starttls": True,
            "smtp_timeout_s": 5,
            "password_reset_url": "https://app.exemplo/redefinir?token={token}",
            "jwt_reset_minutes": 30,
        }
        valores.update(overrides)
        return Settings(_env_file=None, **valores)

    return _criar


def _patch_smtp(
    monkeypatch: pytest.MonkeyPatch, servidor: ServidorSMTPFake
) -> list[tuple[str, int, int | None]]:
    chamadas: list[tuple[str, int, int | None]] = []

    def _criar(host: str, port: int, timeout: int | None = None) -> ServidorSMTPFake:
        chamadas.append((host, port, timeout))
        return servidor

    monkeypatch.setattr(smtplib, "SMTP", _criar)
    return chamadas


async def test_envio_smtp_inclui_destinatarios_e_link_no_texto_e_html(
    monkeypatch: pytest.MonkeyPatch,
    smtp_settings: Callable[..., Settings],
    capsys: pytest.CaptureFixture[str],
) -> None:
    settings = smtp_settings()
    monkeypatch.setattr(envio, "get_settings", lambda: settings)
    servidor = ServidorSMTPFake(settings.smtp_host, settings.smtp_port)
    chamadas = _patch_smtp(monkeypatch, servidor)

    assert envio.get_enviador_link() is envio.enviador_link_smtp

    await envio.enviador_link_smtp(
        7, "token-de-teste", ["aluno@uem.br", "alternativo@exemplo.com"]
    )

    assert chamadas == [("smtp.exemplo.com", 2525, 5)]
    assert servidor.starttls_chamado is True
    assert servidor.login_chamado == ("usuario", "segredo")
    assert len(servidor.mensagens) == 1

    mensagem, destinos = servidor.mensagens[0]
    assert destinos == ["aluno@uem.br", "alternativo@exemplo.com"]
    assert mensagem["Subject"] == "Redefinição de senha — SISAV"
    assert mensagem["From"] == "SISAV <nao-responder@uem.br>"

    texto = mensagem.get_body(preferencelist=("plain",)).get_content()
    html = mensagem.get_body(preferencelist=("html",)).get_content()
    assert LINK in texto
    assert f'href="{LINK}"' in html
    assert "30 minutos" in texto
    assert "30 minutos" in html
    assert capsys.readouterr().out == ""


async def test_falha_smtp_e_logada_e_nao_propagada(
    monkeypatch: pytest.MonkeyPatch,
    smtp_settings: Callable[..., Settings],
    caplog: pytest.LogCaptureFixture,
) -> None:
    settings = smtp_settings()
    monkeypatch.setattr(envio, "get_settings", lambda: settings)
    servidor = ServidorSMTPFake(
        settings.smtp_host,
        settings.smtp_port,
        falha=smtplib.SMTPException("detalhe sensivel do servidor"),
    )
    _patch_smtp(monkeypatch, servidor)

    with caplog.at_level(logging.ERROR, logger="sisav.auth.envio"):
        await envio.enviador_link_smtp(7, "token-de-teste", ["aluno@uem.br"])

    assert "Falha ao enviar link de redefinição de senha por SMTP" in caplog.text
    assert "detalhe sensivel do servidor" not in caplog.text
    assert servidor.mensagens == []


async def test_sem_smtp_host_mantem_fallback_dev(
    monkeypatch: pytest.MonkeyPatch,
    smtp_settings: Callable[..., Settings],
    capsys: pytest.CaptureFixture[str],
) -> None:
    settings = smtp_settings(smtp_host="", mostrar_link_recuperacao=True)
    monkeypatch.setattr(envio, "get_settings", lambda: settings)

    def _nao_deve_conectar(*args: object, **kwargs: object) -> None:
        raise AssertionError("SMTP não deve ser usado sem smtp_host")

    monkeypatch.setattr(smtplib, "SMTP", _nao_deve_conectar)

    assert envio.get_enviador_link() is envio.enviador_link_dev

    await envio.enviador_link_dev(7, "token-de-teste", ["aluno@uem.br"])
    saida = capsys.readouterr().out
    assert "[DEV] recuperação" in saida
    assert LINK in saida

    settings.mostrar_link_recuperacao = False
    await envio.enviador_link_dev(7, "token-de-teste", ["aluno@uem.br"])
    assert capsys.readouterr().out == ""
