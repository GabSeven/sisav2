from datetime import UTC, date, datetime
from enum import StrEnum

from sqlalchemy import JSON, CheckConstraint, Date, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from sisav.core.db import Base

HORAS_EXIGIDAS_AAC = 200  # carga horária total exigida pelo curso (H011, critério 1)


class TipoAAC(StrEnum):
    PALESTRA = "Palestra"
    EXTENSAO = "Extensão"
    MONITORIA = "Monitoria"
    CONGRESSO = "Congresso"
    MINICURSO = "Minicurso / Oficina"
    INICIACAO_CIENTIFICA = "Iniciação Científica"
    PUBLICACAO = "Publicação de Artigo"
    REPRESENTACAO = "Representação Estudantil"
    ESTAGIO = "Estágio Não Obrigatório"
    ORGANIZACAO_EVENTO = "Organização de Evento Acadêmico"


class SituacaoAAC(StrEnum):
    EM_ANALISE = "Em análise"
    APROVADO = "Aprovado"
    INDEFERIDO = "Indeferido"


class AAC(Base):
    __tablename__ = "aacs"
    __table_args__ = (
        CheckConstraint("horas > 0", name="horas_positivas"),
        CheckConstraint(
            "situacao IN ('Em análise','Aprovado','Indeferido')", name="situacao_valida"
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    aluno_id: Mapped[int] = mapped_column(
        ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True
    )
    atividade: Mapped[str] = mapped_column(String(200), nullable=False)
    tipo: Mapped[str] = mapped_column(String(50), nullable=False)
    horas: Mapped[int] = mapped_column(Integer, nullable=False)
    data: Mapped[date] = mapped_column(Date, nullable=False)
    situacao: Mapped[str] = mapped_column(
        String(20), nullable=False, default=SituacaoAAC.EM_ANALISE.value
    )
    anexos: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    criada_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(UTC)
    )