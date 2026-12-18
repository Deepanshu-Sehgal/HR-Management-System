"""Seed a read-only demo dataset and query it with SQL and the ORM."""

from datetime import date

from sqlalchemy import create_engine, select, text
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column
from sqlalchemy.pool import StaticPool

from leave_policy import leave_days


class Base(DeclarativeBase):
    pass


class Leave(Base):
    __tablename__ = "leaves"

    id: Mapped[int] = mapped_column(primary_key=True)
    employee: Mapped[str]
    status: Mapped[str]
    days: Mapped[int]
    reason: Mapped[bytes]


def create_database(cipher):
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    with Session(engine) as session, session.begin():
        for employee, status, end, reason in [
            ("Asha", "Approved", 18, "Family trip"),
            ("Ravi", "Pending", 16, "Moving day"),
            ("Meera", "Approved", 17, "Personal leave"),
        ]:
            session.add(Leave(
                employee=employee,
                status=status,
                days=leave_days(date(2026, 12, 16), date(2026, 12, end)),
                reason=cipher.encrypt(reason.encode()),
            ))
    return engine


LEAVE_QUERY = text("""
    SELECT id, employee, status, days
    FROM leaves
    WHERE :status IS NULL OR status = :status
    ORDER BY id
""")


def list_leaves(engine, status):
    with engine.connect() as connection:
        rows = connection.execute(LEAVE_QUERY, {"status": status})
        return tuple(dict(row) for row in rows.mappings())


def encrypted_reason(engine, leave_id):
    with Session(engine) as session:
        return session.scalar(select(Leave.reason).where(Leave.id == leave_id))
