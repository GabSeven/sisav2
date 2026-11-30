"""merge: unifica os heads de autenticacao e solicitacoes

Revision ID: d4e5f6a7b8c9
Revises: 27db76d97d6e, c3d8f2a6b1e4
Create Date: 2026-11-30 02:10:00

"""

from collections.abc import Sequence

revision: str = "d4e5f6a7b8c9"
down_revision: str | tuple[str, ...] | None = (
    "27db76d97d6e",
    "c3d8f2a6b1e4",
)
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Apenas mescla os heads; nao ha DDL adicional."""


def downgrade() -> None:
    """Nada a desfazer alem da propria revisao de merge."""
