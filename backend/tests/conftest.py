"""Shared fixtures for Engine v2 DB/API integration tests (local Postgres)."""
from __future__ import annotations

import os
from types import SimpleNamespace

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

# Force Postgres for this suite (database.py otherwise falls back to SQLite on localhost).
os.environ.setdefault("USE_SQLITE", "0")
os.environ.setdefault("POSTGRES_HOST", "localhost")
os.environ.setdefault("POSTGRES_PORT", "5433")
os.environ.setdefault("POSTGRES_DB", "ibu_turniere")
os.environ.setdefault("POSTGRES_USER", "ibu_admin")
os.environ.setdefault("POSTGRES_PASSWORD", "changeme")
os.environ.setdefault("ENGINE_V1_ENABLED", "false")


def _database_url() -> str:
    user = os.environ["POSTGRES_USER"]
    password = os.environ["POSTGRES_PASSWORD"]
    host = os.environ["POSTGRES_HOST"]
    port = os.environ["POSTGRES_PORT"]
    db = os.environ["POSTGRES_DB"]
    return f"postgresql://{user}:{password}@{host}:{port}/{db}"


@pytest.fixture(scope="session")
def pg_engine():
    engine = create_engine(_database_url(), pool_pre_ping=True)
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception as exc:  # pragma: no cover - environment gate
        pytest.skip(f"Postgres nicht erreichbar ({exc})")
    yield engine
    engine.dispose()


@pytest.fixture
def db_session(pg_engine):
    Session = sessionmaker(autocommit=False, autoflush=False, bind=pg_engine)
    session = Session()
    try:
        yield session
    finally:
        session.rollback()
        session.close()


@pytest.fixture
def api_client(db_session):
    """FastAPI TestClient with auth + DB overrides (no real JWT)."""
    from fastapi.testclient import TestClient

    from app.core.database import get_db
    from app.core.dependencies import require_user_or_admin
    from app.main import app
    from app.models.user import UserRole

    fake_user = SimpleNamespace(id=1, username="e2e_tester", role=UserRole.ADMIN, is_active=True)

    def _override_db():
        try:
            yield db_session
        finally:
            pass

    def _override_user():
        return fake_user

    app.dependency_overrides[get_db] = _override_db
    app.dependency_overrides[require_user_or_admin] = _override_user
    client = TestClient(app)
    try:
        yield client
    finally:
        app.dependency_overrides.clear()
