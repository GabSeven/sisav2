"""feat(afastamentos): flag de notificação do afastamento

Revision ID: f6a7b8c9d0e1
Revises: b2c3d4e5f6a7
Create Date: 2026-11-30 12:00:00

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "f6a7b8c9d0e1"
down_revision: str | None = "b2c3d4e5f6a7"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "afastamentos", sa.Column("notificado_em", sa.DateTime(timezone=True), nullable=True)
    )
    op.add_column("afastamentos", sa.Column("notificado_por_id", sa.Integer(), nullable=True))
    op.create_foreign_key(
        op.f("fk_afastamentos_notificado_por_id_usuarios"),
        "afastamentos",
        "usuarios",
        ["notificado_por_id"],
        ["id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    op.drop_constraint(
        op.f("fk_afastamentos_notificado_por_id_usuarios"),
        "afastamentos",
        type_="foreignkey",
    )
    op.drop_column("afastamentos", "notificado_por_id")
    op.drop_column("afastamentos", "notificado_em")
