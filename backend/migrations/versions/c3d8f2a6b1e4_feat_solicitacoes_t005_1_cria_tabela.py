"""feat(solicitacoes): T005.1 cria tabela solicitacoes

Revision ID: c3d8f2a6b1e4
Revises: b7c2e1f4a9d0
Create Date: 2026-11-29 19:00:00

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "c3d8f2a6b1e4"
down_revision: str | None = "b7c2e1f4a9d0"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "solicitacoes",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("protocolo", sa.String(length=20), nullable=True),
        sa.Column("aluno_id", sa.Integer(), nullable=False),
        sa.Column("tipo", sa.String(length=100), nullable=False),
        sa.Column("descricao", sa.Text(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("resposta_secretaria", sa.Text(), nullable=True),
        sa.Column("anexos", sa.JSON(), nullable=False),
        sa.Column("criada_em", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "status IN ('Em análise','Deferida','Indeferida')",
            name=op.f("ck_solicitacoes_status_valido"),
        ),
        sa.ForeignKeyConstraint(
            ["aluno_id"],
            ["usuarios.id"],
            name=op.f("fk_solicitacoes_aluno_id_usuarios"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_solicitacoes")),
        sa.UniqueConstraint("protocolo", name=op.f("uq_solicitacoes_protocolo")),
    )
    op.create_index(op.f("ix_solicitacoes_aluno_id"), "solicitacoes", ["aluno_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_solicitacoes_aluno_id"), table_name="solicitacoes")
    op.drop_table("solicitacoes")