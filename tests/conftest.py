# tests/conftest.py
import os
import tempfile
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

from backend.database import Base, get_db


@pytest.fixture(scope="function")
def tmp_data_dir(tmp_path):
    return str(tmp_path)


@pytest.fixture(scope="function")
def db_engine(tmp_data_dir):
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    yield engine
    Base.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture(scope="function")
def db_session(db_engine):
    Session = sessionmaker(bind=db_engine)
    session = Session()
    yield session
    session.close()


from unittest.mock import patch
from backend.main import app


@pytest.fixture(scope="function")
def client(db_engine, tmp_data_dir, monkeypatch):
    monkeypatch.setenv("DATA_DIR", tmp_data_dir)
    # Patch the already-loaded settings object so upload uses tmp_data_dir
    import backend.api.videos as _videos_module
    monkeypatch.setattr(_videos_module.settings, "data_dir", tmp_data_dir)

    def override_get_db():
        Session = sessionmaker(bind=db_engine)
        session = Session()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    with patch("backend.main.init_db"):
        with TestClient(app) as c:
            yield c
    app.dependency_overrides.clear()
