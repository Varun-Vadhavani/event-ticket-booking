"""create events table

Revision ID: 08bf97a3d3a2
Revises: 09879f589704
Create Date: 2026-12-12 15:20:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "08bf97a3d3a2"
down_revision: Union[str, Sequence[str], None] = "09879f589704"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "events",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("event_code", sa.String(length=50), nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("venue", sa.String(length=200), nullable=False),
        sa.Column("category", sa.String(length=50), nullable=False),
        sa.Column("starts_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ticket_price", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("seats_available", sa.Integer(), nullable=False),
        sa.CheckConstraint(
            "seats_available >= 0", name="ck_events_seats_non_negative"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_events_event_code"), "events", ["event_code"], unique=True)


def downgrade() -> None:
    op.drop_index(op.f("ix_events_event_code"), table_name="events")
    op.drop_table("events")
