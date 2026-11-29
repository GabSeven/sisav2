"""feat(afastamentos): T017.1 cria tabela afastamentos

Revision ID: d9e4a7c2f5b8
Revises: c3d8f2a6b1e4
Create Date: 2026-11-29 19:10:00

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "d9e4a7c2f5b8"
down_revision: str | None = "c3d8f2a6b1e4"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "afastamentos",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("aluno_id", sa.Integer(), nullable=False),
        sa.Column("tipo", sa.String(length=50), nullable=False),
        sa.Column("motivo", sa.Text(), nullable=False),
        sa.Column("observacoes", sa.Text(), nullable=True),
        sa.Column("data_inicio", sa.Date(), nullable=False),
        sa.Column("data_fim", sa.Date(), nullable=False),
        sa.Column("criado_em", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("data_fim >= data_inicio", name=op.f("ck_afastamentos_periodo_valido")),
        sa.ForeignKeyConstraint(
            ["aluno_id"],
            ["usuarios.id"],
            name=op.f("fk_afastamentos_aluno_id_usuarios"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_afastamentos")),
    )
    op.create_index(op.f("ix_afastamentos_aluno_id"), "afastamentos", ["aluno_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_afastamentos_aluno_id"), table_name="afastamentos")
    op.drop_table("afastamentos")