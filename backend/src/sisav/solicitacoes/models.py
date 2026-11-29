from datetime import UTC, datetime
from enum import StrEnum

from sqlalchemy import JSON, CheckConstraint, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from sisav.core.db import Base


class TipoSolicitacao(StrEnum):
    ATESTADO_MATRICULA = "Atestado de Matrícula"
    ATESTADO_CRITERIOS = "Atestado de Critérios de Avaliação do Rendimento Escolar"
    DISPENSA_UEM = "Dispensa de Disciplina (UEM)"
    DISPENSA_OUTRAS_IES = "Dispensa de disciplinas por ter cursado em outras IES"
    EQUIVALENCIA = "Equivalência de Disciplinas"
    AFASTAMENTO_COVID = "Afastamento por COVID"
    ATIVIDADE_DOMICILIAR = "Atividade Domiciliar"
    AAC = "Atividades Acadêmicas Complementares (AAC)"
    DISPENSA_JOGOS = "Dispensa para Jogos e Eventos"
    FOTO_CARTEIRINHA = "Envio de foto para carteirinha de registro acadêmico digital"
    MOBILIDADE = "Mobilidade Acadêmica"
    UCE = "UCE - Unidade Curricular de Extensão"
    CANCELAMENTO = "Cancelamento de Matrícula"


class StatusSolicitacao(StrEnum):
    EM_ANALISE = "Em análise"
    DEFERIDA = "Deferida"
    INDEFERIDA = "Indeferida"


class Solicitacao(Base):
    __tablename__ = "solicitacoes"
    __table_args__ = (
        CheckConstraint("status IN ('Em análise','Deferida','Indeferida')", name="status_valido"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    protocolo: Mapped[str | None] = mapped_column(String(20), unique=True, nullable=True)
    aluno_id: Mapped[int] = mapped_column(
        ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True
    )
    tipo: Mapped[str] = mapped_column(String(100), nullable=False)
    descricao: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default=StatusSolicitacao.EM_ANALISE.value
    )
    resposta_secretaria: Mapped[str | None] = mapped_column(Text, nullable=True)
    anexos: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    criada_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(UTC)
    )


def gerar_protocolo(solicitacao_id: int, ano: int) -> str:
    """Ex.: id 42 em 2026 -> 'SOL-2026-000042'."""
    return f"SOL-{ano}-{solicitacao_id:06d}"