import asyncio
import logging
import smtplib
from email.message import EmailMessage
from html import escape
from typing import Protocol

from sisav.core.config import Settings, get_settings

logger = logging.getLogger(__name__)


class EnviadorLink(Protocol):
    async def __call__(self, usuario_id: int, token: str, destinos: list[str]) -> None: ...


async def enviador_link_dev(usuario_id: int, token: str, destinos: list[str]) -> None:
    if get_settings().mostrar_link_recuperacao:
        url = get_settings().password_reset_url.format(token=token)
        print(f"[DEV] recuperação {destinos}: {url}")


def _montar_mensagem(link: str, destinos: list[str], settings: Settings) -> EmailMessage:
    mensagem = EmailMessage()
    mensagem["Subject"] = "Redefinição de senha — SISAV"
    mensagem["From"] = settings.smtp_from
    if destinos:
        mensagem["To"] = ", ".join(destinos)

    validade = f"{settings.jwt_reset_minutes} minutos"
    mensagem.set_content(
        "Olá,\n\n"
        "Recebemos uma solicitação para redefinir a senha da sua conta SISAV.\n"
        "Acesse o link abaixo para criar uma nova senha:\n\n"
        f"{link}\n\n"
        f"Este link é válido por {validade} e pode ser usado apenas uma vez.\n"
        "Se você não solicitou esta redefinição, ignore esta mensagem.\n\n"
        "Equipe SISAV\n"
    )
    mensagem.add_alternative(
        "<p>Olá,</p>"
        "<p>Recebemos uma solicitação para redefinir a senha da sua conta SISAV.</p>"
        f'<p><a href="{escape(link, quote=True)}">Clique aqui para criar uma nova senha</a></p>'
        f"<p>Este link é válido por {escape(validade)} e pode ser usado apenas uma vez.</p>"
        "<p>Se você não solicitou esta redefinição, ignore esta mensagem.</p>"
        "<p>Equipe SISAV</p>",
        subtype="html",
    )
    return mensagem


def _enviar_smtp(link: str, destinos: list[str], settings: Settings) -> None:
    mensagem = _montar_mensagem(link, destinos, settings)
    with smtplib.SMTP(
        settings.smtp_host, settings.smtp_port, timeout=settings.smtp_timeout_s
    ) as servidor:
        if settings.smtp_starttls:
            servidor.starttls()
        if settings.smtp_user:
            servidor.login(settings.smtp_user, settings.smtp_password)
        servidor.send_message(mensagem, to_addrs=destinos)


async def enviador_link_smtp(usuario_id: int, token: str, destinos: list[str]) -> None:
    settings = get_settings()
    link = settings.password_reset_url.format(token=token)
    try:
        await asyncio.to_thread(_enviar_smtp, link, list(destinos), settings)
    except (smtplib.SMTPException, OSError) as erro:
        logger.error(
            "Falha ao enviar link de redefinição de senha por SMTP: %s",
            type(erro).__name__,
        )


def get_enviador_link() -> EnviadorLink:
    if get_settings().smtp_host:
        return enviador_link_smtp
    return enviador_link_dev
