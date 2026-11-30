"""feat(mensagens): T018.1 cria tabela mensagens

Revision ID: b2c3d4e5f6a7
Revises: d9e4a7c2f5b8
Create Date: 2026-11-30 04:40:00

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "b2c3d4e5f6a7"
down_revision: str | None = "d9e4a7c2f5b8"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "mensagens",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("remetente_id", sa.Integer(), nullable=False),
        sa.Column("destinatario_id", sa.Integer(), nullable=False),
        sa.Column("assunto", sa.String(length=150), nullable=False),
        sa.Column("corpo", sa.Text(), nullable=False),
        sa.Column("lida", sa.Boolean(), nullable=False),
        sa.Column("criada_em", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "remetente_id <> destinatario_id",
            name=op.f("ck_mensagens_participantes_distintos"),
        ),
        sa.ForeignKeyConstraint(
            ["destinatario_id"],
            ["usuarios.id"],
            name=op.f("fk_mensagens_destinatario_id_usuarios"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["remetente_id"],
            ["usuarios.id"],
            name=op.f("fk_mensagens_remetente_id_usuarios"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_mensagens")),
    )
    op.create_index(
        op.f("ix_mensagens_remetente_id"), "mensagens", ["remetente_id"], unique=False
    )
    op.create_index(
        op.f("ix_mensagens_destinatario_id"), "mensagens", ["destinatario_id"], unique=False
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_mensagens_destinatario_id"), table_name="mensagens")
    op.drop_index(op.f("ix_mensagens_remetente_id"), table_name="mensagens")
    op.drop_table("mensagens")
