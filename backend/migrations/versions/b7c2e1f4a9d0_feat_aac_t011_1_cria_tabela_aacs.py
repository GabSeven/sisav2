"""feat(aac): T011.1 cria tabela aacs

Revision ID: b7c2e1f4a9d0
Revises: 421ea5dd9a19
Create Date: 2026-11-29 18:45:00

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "b7c2e1f4a9d0"
down_revision: str | None = "421ea5dd9a19"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "aacs",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("aluno_id", sa.Integer(), nullable=False),
        sa.Column("atividade", sa.String(length=200), nullable=False),
        sa.Column("tipo", sa.String(length=50), nullable=False),
        sa.Column("horas", sa.Integer(), nullable=False),
        sa.Column("data", sa.Date(), nullable=False),
        sa.Column("situacao", sa.String(length=20), nullable=False),
        sa.Column("anexos", sa.JSON(), nullable=False),
        sa.Column("criada_em", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("horas > 0", name=op.f("ck_aacs_horas_positivas")),
        sa.CheckConstraint(
            "situacao IN ('Em análise','Aprovado','Indeferido')",
            name=op.f("ck_aacs_situacao_valida"),
        ),
        sa.ForeignKeyConstraint(
            ["aluno_id"],
            ["usuarios.id"],
            name=op.f("fk_aacs_aluno_id_usuarios"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_aacs")),
    )
    op.create_index(op.f("ix_aacs_aluno_id"), "aacs", ["aluno_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_aacs_aluno_id"), table_name="aacs")
    op.drop_table("aacs")