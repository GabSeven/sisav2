from datetime import UTC, date, datetime
from enum import StrEnum

from sqlalchemy import CheckConstraint, Date, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from sisav.core.db import Base


class TipoAfastamento(StrEnum):
    ATIVIDADE_DOMICILIAR = "Atividade Domiciliar"
    COVID = "Afastamento por COVID"
    MOBILIDADE = "Mobilidade Acadêmica"


class StatusAfastamento(StrEnum):
    ATIVO = "Ativo"
    ENCERRADO = "Encerrado"


class Afastamento(Base):
    __tablename__ = "afastamentos"
    __table_args__ = (CheckConstraint("data_fim >= data_inicio", name="periodo_valido"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    aluno_id: Mapped[int] = mapped_column(
        ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True
    )
    tipo: Mapped[str] = mapped_column(String(50), nullable=False)
    motivo: Mapped[str] = mapped_column(Text, nullable=False)
    observacoes: Mapped[str | None] = mapped_column(Text, nullable=True)
    data_inicio: Mapped[date] = mapped_column(Date, nullable=False)
    data_fim: Mapped[date] = mapped_column(Date, nullable=False)
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(UTC)
    )
    notificado_em: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    notificado_por_id: Mapped[int | None] = mapped_column(
        ForeignKey("usuarios.id", ondelete="SET NULL"), nullable=True
    )


def status_afastamento(data_fim: date, hoje: date) -> StatusAfastamento:
    """Ativo até o último dia do período (inclusive); depois, Encerrado."""
    return StatusAfastamento.ATIVO if hoje <= data_fim else StatusAfastamento.ENCERRADO