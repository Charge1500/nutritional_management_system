"""Pruebas de concurrencia para ``cached(..., single_flight=True)``."""
import json
import threading
import time
from concurrent.futures import ThreadPoolExecutor

import pytest
from redis.exceptions import ConnectionError as RedisConnectionError

from app.core import cache
from tests.helpers import redis_falso  # noqa: F401

CLAVE = "prueba:valor"
CANDADO = "lock:prueba:valor"


class RedisCaido:
    def __getattr__(self, nombre):
        def comando(*args, **kwargs):
            raise RedisConnectionError("Redis no responde")

        return comando


@pytest.fixture()
def sin_redis(monkeypatch):
    monkeypatch.setattr("app.core.cache.get_redis", lambda: RedisCaido())


@pytest.fixture()
def espera_corta(monkeypatch):
    monkeypatch.setattr(cache, "WAIT_SECONDS", 0.3)
    monkeypatch.setattr(cache, "POLL_SECONDS", 0.02)


def en_hilo(funcion, resultados, nombre):
    def objetivo():
        try:
            resultados[nombre] = funcion()
        except Exception as error:  # noqa: BLE001 - se comprueba en el hilo principal
            resultados[nombre] = error

    hilo = threading.Thread(target=objetivo)
    hilo.start()
    return hilo


def test_concurrent_misses_run_the_loader_once(redis_falso):
    llamadas = []
    llegada = threading.Barrier(10)

    def cargar():
        llamadas.append(1)
        time.sleep(0.3)
        return {"total": 42}

    def pedir(_):
        llegada.wait()
        return cache.cached(CLAVE, 60, cargar, single_flight=True)

    with ThreadPoolExecutor(max_workers=10) as hilos:
        resultados = list(hilos.map(pedir, range(10)))

    assert len(llamadas) == 1
    assert sorted(desde for _, desde in resultados) == [False] + [True] * 9
    assert all(valor == {"total": 42} for valor, _ in resultados)
    assert not redis_falso.exists(CANDADO)
    assert 0 < redis_falso.ttl(CLAVE) <= 60


def test_without_single_flight_every_concurrent_miss_runs_the_loader(redis_falso):
    llamadas = []
    llegada = threading.Barrier(5)

    def cargar():
        llamadas.append(1)
        time.sleep(0.3)
        return {"total": 42}

    def pedir(_):
        llegada.wait()
        return cache.cached(CLAVE, 60, cargar)

    with ThreadPoolExecutor(max_workers=5) as hilos:
        resultados = list(hilos.map(pedir, range(5)))

    assert len(llamadas) == 5
    assert all(desde is False for _, desde in resultados)


def test_without_single_flight_no_lock_is_used(redis_falso):
    def cargar():
        assert not redis_falso.exists(CANDADO)
        return {"v": 8}

    assert cache.cached(CLAVE, 60, cargar) == ({"v": 8}, False)
    assert cache.cached(CLAVE, 60, cargar) == ({"v": 8}, True)


def test_a_cached_value_is_served_without_touching_the_lock(redis_falso):
    cache.cache_set(CLAVE, {"v": 1}, 60)
    assert cache.cached(CLAVE, 60, lambda: pytest.fail("no debe cargar"), single_flight=True) == ({"v": 1}, True)
    assert not redis_falso.exists(CANDADO)


def test_the_lock_is_taken_while_loading_and_expires_by_itself(redis_falso):
    visto = {}

    def cargar():
        visto["valor"] = redis_falso.get(CANDADO)
        visto["ttl"] = redis_falso.ttl(CANDADO)
        return {"v": 7}

    cache.cached(CLAVE, 60, cargar, single_flight=True)
    assert visto["valor"]
    assert 0 < visto["ttl"] <= cache.LOCK_SECONDS
    assert not redis_falso.exists(CANDADO)


def test_a_failing_loader_releases_the_lock_and_stores_nothing(redis_falso):
    def falla():
        raise RuntimeError("se cayó el cálculo")

    with pytest.raises(RuntimeError):
        cache.cached(CLAVE, 60, falla, single_flight=True)
    assert not redis_falso.exists(CANDADO)
    assert not redis_falso.exists(CLAVE)
    assert cache.cached(CLAVE, 60, lambda: {"ok": True}, single_flight=True) == ({"ok": True}, False)


def test_a_waiter_takes_over_when_the_first_loader_fails(redis_falso):
    resultados = {}
    cargas = []

    def primero():
        def falla():
            cargas.append("primero")
            time.sleep(0.3)
            raise RuntimeError("falló")

        return cache.cached(CLAVE, 60, falla, single_flight=True)

    def segundo():
        time.sleep(0.1)

        def cargar():
            cargas.append("segundo")
            return {"v": 2}

        return cache.cached(CLAVE, 60, cargar, single_flight=True)

    hilos = [en_hilo(primero, resultados, "primero"), en_hilo(segundo, resultados, "segundo")]
    for hilo in hilos:
        hilo.join(timeout=10)

    assert isinstance(resultados["primero"], RuntimeError)
    assert resultados["segundo"] == ({"v": 2}, False)
    assert cargas == ["primero", "segundo"]
    assert not redis_falso.exists(CANDADO)


def test_a_waiter_gives_up_waiting_and_computes_itself(redis_falso, espera_corta):
    redis_falso.set(CANDADO, "de-otra-peticion", ex=60)
    inicio = time.monotonic()
    resultado = cache.cached(CLAVE, 60, lambda: {"v": 3}, single_flight=True)
    espera = time.monotonic() - inicio
    assert resultado == ({"v": 3}, False)
    assert 0.25 <= espera < 3
    assert redis_falso.get(CANDADO) == "de-otra-peticion"
    assert json.loads(redis_falso.get(CLAVE)) == {"v": 3}


def test_a_waiter_returns_as_soon_as_the_value_appears(redis_falso, espera_corta):
    redis_falso.set(CANDADO, "de-otra-peticion", ex=60)
    resultados = {}
    hilo = en_hilo(
        lambda: cache.cached(CLAVE, 60, lambda: pytest.fail("no debe cargar"), single_flight=True),
        resultados,
        "espera",
    )
    time.sleep(0.1)
    cache.cache_set(CLAVE, {"v": 9}, 60)
    hilo.join(timeout=10)
    assert resultados["espera"] == ({"v": 9}, True)


def test_a_lock_that_changed_hands_is_not_released(redis_falso):
    def cargar():
        redis_falso.set(CANDADO, "otra", ex=60)
        return {"v": 4}

    assert cache.cached(CLAVE, 60, cargar, single_flight=True) == ({"v": 4}, False)
    assert redis_falso.get(CANDADO) == "otra"


def test_the_value_stored_just_before_taking_the_lock_is_reused(redis_falso, monkeypatch):
    leer = cache.cache_get
    lecturas = []

    def cache_get_con_carrera(key):
        lecturas.append(key)
        if len(lecturas) == 1:
            redis_falso.set(CLAVE, json.dumps({"v": 5}), ex=60)
            return None
        return leer(key)

    monkeypatch.setattr(cache, "cache_get", cache_get_con_carrera)
    cargas = []
    resultado = cache.cached(CLAVE, 60, lambda: cargas.append(1) or {"v": 6}, single_flight=True)
    assert resultado == ({"v": 5}, True)
    assert not cargas
    assert not redis_falso.exists(CANDADO)


def test_with_redis_down_the_loader_runs_without_lock(sin_redis):
    llamadas = []

    def cargar():
        llamadas.append(1)
        return {"v": 1}

    assert cache.cached(CLAVE, 60, cargar, single_flight=True) == ({"v": 1}, False)
    assert cache.cached(CLAVE, 60, cargar, single_flight=True) == ({"v": 1}, False)
    assert len(llamadas) == 2
