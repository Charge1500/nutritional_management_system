"""Caché Redis (cache-aside) y su uso en las valoraciones recientes de un paciente."""
import json
from datetime import date, datetime
from decimal import Decimal

import pytest
from redis.exceptions import ConnectionError as RedisConnectionError

from app.core import cache
from tests.helpers import (
    ANA, BRUNO, ELENA, asignar, login, redis_falso, restore, run, scalar, snapshot, valorar,  # noqa: F401
)

ID_ANA = 6
ID_BRUNO = 7
CLAVE_ANA = f"paciente:{ID_ANA}:valoraciones_recientes"
CLAVE_BRUNO = f"paciente:{ID_BRUNO}:valoraciones_recientes"


@pytest.fixture(autouse=True)
def limpiar_datos_creados(redis_falso):
    foto = snapshot()
    yield
    restore(foto)


def recientes(client, headers, id_paciente=ID_ANA, filtro=""):
    respuesta = client.get(f"/api/v1/pacientes/{id_paciente}/valoraciones?recientes=true{filtro}", headers=headers)
    assert respuesta.status_code == 200, respuesta.text
    return respuesta.json()


# ---------------------------------------------------------------- funciones de caché


def test_cached_calls_the_loader_only_on_a_miss(redis_falso):
    llamadas = []

    def cargar():
        llamadas.append(1)
        return {"valor": 42}

    assert cache.cached("clave", 60, cargar) == ({"valor": 42}, False)
    assert cache.cached("clave", 60, cargar) == ({"valor": 42}, True)
    assert len(llamadas) == 1
    assert 0 < redis_falso.ttl("clave") <= 60


def test_cache_delete_forces_a_new_load(redis_falso):
    cache.cache_set("a", [1], 60)
    cache.cache_set("b", [2], 60)
    cache.cache_delete("a", "b")
    assert cache.cache_get("a") is None
    assert cache.cache_get("b") is None
    assert cache.cached("a", 60, lambda: [3]) == ([3], False)


def test_dates_and_decimals_are_serialized(redis_falso):
    cache.cache_set("k", {"dia": date(2026, 10, 5), "hora": datetime(2026, 10, 5, 13, 0), "n": Decimal("2.5")}, 60)
    assert cache.cache_get("k") == {"dia": "2026-10-05", "hora": "2026-10-05T13:00:00", "n": 2.5}


def test_an_unreadable_cached_value_is_treated_as_a_miss(redis_falso):
    redis_falso.set("rota", "{no es json")
    assert cache.cache_get("rota") is None
    assert cache.cached("rota", 60, lambda: ["ok"]) == (["ok"], False)


class RedisCaido:
    """Redis apagado: cualquier comando falla como con el servidor sin conexión."""

    def __getattr__(self, nombre):
        def comando(*args, **kwargs):
            raise RedisConnectionError("Redis no responde")

        return comando


@pytest.fixture()
def sin_redis(monkeypatch):
    monkeypatch.setattr("app.core.cache.get_redis", lambda: RedisCaido())


def test_cache_functions_survive_a_redis_outage(sin_redis):
    assert cache.cache_get("k") is None
    cache.cache_set("k", [1], 60)
    cache.cache_delete("k")
    assert cache.cached("k", 60, lambda: [7]) == ([7], False)


# ---------------------------------------------------------------- valoraciones recientes


def test_recent_valuations_are_stored_in_redis_for_five_minutes(client, redis_falso):
    ana = login(client, ANA)
    assert redis_falso.get(CLAVE_ANA) is None
    primera = recientes(client, ana)
    assert len(primera) == 4
    guardado = json.loads(redis_falso.get(CLAVE_ANA))
    assert guardado == primera
    assert 0 < redis_falso.ttl(CLAVE_ANA) <= 300
    assert recientes(client, ana) == primera  # la segunda sale de la caché con el mismo formato


def test_the_second_request_is_served_from_the_cache(client, redis_falso):
    ana = login(client, ANA)
    primera = recientes(client, ana)
    # Una valoración que entra sin pasar por la API no invalida la caché: la lista reciente sigue igual.
    id_asignacion = asignar(client, login(client, ELENA)).json()["id_menu_asignado"]
    run(
        "INSERT INTO valoracion_nutricional (id_menu_asignado, id_nutricionista, puntuacion) VALUES (:a, 3, 55)",
        a=id_asignacion,
    )
    assert recientes(client, ana) == primera
    # Y sin caché la consulta completa sí la ve.
    todas = client.get(f"/api/v1/pacientes/{ID_ANA}/valoraciones", headers=ana).json()
    assert len(todas) == len(primera) + 1


def test_a_new_valuation_invalidates_the_cache(client, redis_falso):
    ana, elena = login(client, ANA), login(client, ELENA)
    recientes(client, ana)
    recientes(client, login(client, BRUNO), id_paciente=ID_BRUNO)
    assert redis_falso.exists(CLAVE_ANA) and redis_falso.exists(CLAVE_BRUNO)

    id_asignacion = asignar(client, elena).json()["id_menu_asignado"]
    nueva = valorar(client, elena, id_asignacion, puntuacion=91).json()

    assert not redis_falso.exists(CLAVE_ANA)  # la de Ana se invalida...
    assert redis_falso.exists(CLAVE_BRUNO)  # ...la de otro paciente no se toca
    assert recientes(client, ana)[0]["id_valoracion"] == nueva["id_valoracion"]
    assert redis_falso.exists(CLAVE_ANA)  # y se vuelve a llenar


def test_a_failed_valuation_does_not_invalidate_the_cache(client, redis_falso):
    ana, elena = login(client, ANA), login(client, ELENA)
    recientes(client, ana)
    id_asignacion = asignar(client, elena).json()["id_menu_asignado"]
    assert valorar(client, elena, id_asignacion, puntuacion=0).status_code == 422
    assert redis_falso.exists(CLAVE_ANA)


def test_attending_a_revaluation_invalidates_the_cache_of_the_patient(client, redis_falso):
    bruno, elena = login(client, BRUNO), login(client, ELENA)
    id_asignacion = asignar(client, elena, id_paciente=ID_BRUNO).json()["id_menu_asignado"]
    solicitud = client.post(
        "/api/v1/solicitudes/revalorizacion", json={"id_destinatario": 3, "descripcion": "Revisar."}, headers=bruno
    ).json()
    antes = recientes(client, bruno, id_paciente=ID_BRUNO)  # las 3 ordinarias del seed
    assert redis_falso.exists(CLAVE_BRUNO)

    atendida = client.post(
        f"/api/v1/solicitudes/{solicitud['id_solicitud']}/atender",
        json={"id_menu_asignado": id_asignacion, "puntuacion": 77},
        headers=elena,
    )
    assert atendida.status_code == 200, atendida.text
    assert not redis_falso.exists(CLAVE_BRUNO)
    despues = recientes(client, bruno, id_paciente=ID_BRUNO)
    assert len(despues) == len(antes) + 1
    assert despues[0]["tipo"] == "revalorizacion"


def test_filtered_queries_are_not_cached(client, redis_falso):
    ana = login(client, ANA)
    recientes(client, ana, filtro="&id_dieta=1")
    assert not redis_falso.exists(CLAVE_ANA)
    client.get(f"/api/v1/pacientes/{ID_ANA}/valoraciones", headers=ana)  # sin recientes tampoco
    assert not redis_falso.exists(CLAVE_ANA)


def test_the_api_works_when_redis_is_down(client, sin_redis):
    ana, elena = login(client, ANA), login(client, ELENA)
    assert len(recientes(client, ana)) == 4
    id_asignacion = asignar(client, elena).json()["id_menu_asignado"]
    assert valorar(client, elena, id_asignacion).status_code == 201  # invalidar con Redis caído no falla
    assert len(recientes(client, ana)) == 5
    assert scalar("SELECT COUNT(*) FROM valoracion_nutricional WHERE id_menu_asignado = :a", a=id_asignacion) == 1
