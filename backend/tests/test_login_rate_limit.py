from concurrent.futures import ThreadPoolExecutor

import fakeredis
import pytest
from redis.exceptions import ConnectionError as RedisConnectionError
from fastapi.testclient import TestClient

from app.core import login_rate_limit
from app.core.errors import AppError, credenciales_invalidas
from app.core.postgres import get_db
from app.main import app


@pytest.fixture()
def redis_falso(monkeypatch):
    servidor = fakeredis.FakeRedis(decode_responses=True)
    monkeypatch.setattr("app.core.login_rate_limit.get_redis", lambda: servidor)
    return servidor


def test_login_rate_limit_blocks_sixth_failure_and_expires(redis_falso):
    identifier = "person@example.com"
    client_ip = "192.0.2.10"

    for _ in range(login_rate_limit.MAX_FAILED_ATTEMPTS):
        login_rate_limit.register_login_attempt(identifier, client_ip)

    with pytest.raises(AppError) as error:
        login_rate_limit.register_login_attempt(identifier, client_ip)

    assert error.value.status_code == 429
    assert error.value.codigo == "LIMITE_LOGIN"
    assert 0 < redis_falso.ttl(login_rate_limit._key(identifier, client_ip)) <= login_rate_limit.WINDOW_SECONDS


def test_login_rate_limit_normalizes_identifier_and_clears_after_success(redis_falso):
    login_rate_limit.register_login_attempt(" Person@Example.com ", "192.0.2.10")
    login_rate_limit.clear_login_failures("person@example.com", "192.0.2.10")

    assert redis_falso.get(login_rate_limit._key("person@example.com", "192.0.2.10")) is None


def test_login_rate_limit_fails_closed_when_redis_is_unavailable(monkeypatch):
    class RedisDown:
        def pipeline(self, transaction=True):
            raise RedisConnectionError("Redis unavailable")

        def delete(self, key):
            raise RedisConnectionError("Redis unavailable")

    monkeypatch.setattr("app.core.login_rate_limit.get_redis", lambda: RedisDown())
    with pytest.raises(AppError) as error:
        login_rate_limit.register_login_attempt("person@example.com", "192.0.2.10")
    assert error.value.codigo == "LIMITADOR_NO_DISPONIBLE"
    login_rate_limit.clear_login_failures("person@example.com", "192.0.2.10")


def test_concurrent_login_attempts_never_exceed_the_limit(redis_falso):
    def attempt(_):
        try:
            login_rate_limit.register_login_attempt("person@example.com", "192.0.2.10")
            return True
        except AppError as error:
            assert error.codigo == "LIMITE_LOGIN"
            return False

    with ThreadPoolExecutor(max_workers=10) as pool:
        results = list(pool.map(attempt, range(10)))

    assert results.count(True) == login_rate_limit.MAX_FAILED_ATTEMPTS
    assert results.count(False) == 10 - login_rate_limit.MAX_FAILED_ATTEMPTS


def test_login_endpoint_returns_the_rate_limit_error_without_database(redis_falso, monkeypatch):
    def invalid_login(db, identifier, password):
        raise credenciales_invalidas()

    app.dependency_overrides[get_db] = lambda: None
    monkeypatch.setattr("app.api.auth.auth_service.login", invalid_login)
    monkeypatch.setattr("app.core.login_rate_limit.get_redis", lambda: redis_falso)
    try:
        client = TestClient(app)
        payload = {"identificador": "person@example.com", "contrasena": "invalid"}
        for _ in range(login_rate_limit.MAX_FAILED_ATTEMPTS):
            assert client.post("/api/v1/auth/login", json=payload).status_code == 401

        response = client.post("/api/v1/auth/login", json=payload)

        assert response.status_code == 429
        assert response.json()["codigo"] == "LIMITE_LOGIN"
    finally:
        app.dependency_overrides.pop(get_db, None)
