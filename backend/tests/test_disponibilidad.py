"""Pruebas de disponibilidad calórica y su caché."""
import json
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime

import pytest
from pymongo.errors import ServerSelectionTimeoutError
from redis.exceptions import ConnectionError as RedisConnectionError
from sqlalchemy import text

from app.core.mongo import get_mongo_db
from app.core.postgres import engine
from app.main import app
from app.services import disponibilidad_service
from tests.helpers import (  # noqa: F401  (redis_falso es una fixture)
    ADMIN, ANA, ELENA, JEFE, RAIMUNDO, login, redis_falso, restore, run, snapshot,
)

COLECCION = "ficha_nutricional"
CLAVE = "dieta:{}:disponibilidad_calorica"
CAMPOS = {
    "id_dieta", "menus_aprobados", "kcal_promedio_por_menu", "kcal_minimo", "kcal_maximo",
    "alimentos_sin_ficha", "alimentos_por_nivel", "calculado_en", "desde_cache",
}


@pytest.fixture(autouse=True)
def entorno(redis_falso, mongo_fake):
    """Aísla los cambios de cada prueba."""
    mongo_fake[COLECCION].delete_many({})
    foto = snapshot()
    yield
    restore(foto)
    run("DELETE FROM dieta WHERE nombre_dieta LIKE 'TEST %'")
    run("DELETE FROM alimento WHERE nombre_alimento LIKE 'TEST %'")
    mongo_fake[COLECCION].delete_many({})


class RedisCaido:
    def __getattr__(self, nombre):
        def comando(*args, **kwargs):
            raise RedisConnectionError("Redis no responde")

        return comando


@pytest.fixture()
def sin_redis(monkeypatch):
    monkeypatch.setattr("app.core.cache.get_redis", lambda: RedisCaido())


class MongoCaido:
    def __getitem__(self, nombre):
        raise ServerSelectionTimeoutError("MongoDB no responde")


def ficha(mongo_fake, id_alimento, calorias, formato="actual"):
    info = {"descripcion": f"Alimento {id_alimento}"}
    info["calorias_totales" if formato == "actual" else "calorias"] = calorias
    mongo_fake[COLECCION].replace_one(
        {"id_alimento": id_alimento}, {"id_alimento": id_alimento, "informacion_nutricional": info}, upsert=True
    )


def fichas_de_diez_veces_el_id(mongo_fake, ids):
    for id_alimento in ids:
        ficha(mongo_fake, id_alimento, 10 * id_alimento)


def disponibilidad(client, headers, id_dieta=3):
    respuesta = client.get(f"/api/v1/dietas/{id_dieta}/disponibilidad-calorica", headers=headers)
    assert respuesta.status_code == 200, respuesta.text
    return respuesta.json()


def niveles(datos):
    return {fila["nivel_calorico"]: fila["alimentos"] for fila in datos["alimentos_por_nivel"]}


def menu_en_estado(id_dieta, ids_alimentos, estado="pendiente"):
    with engine.connect() as conexion:
        id_menu = conexion.execute(
            text(
                "INSERT INTO menu (nombre_menu, id_dieta, id_creador, estado, origen, cantidad_total_alimentos) "
                "VALUES ('TEST menú disponibilidad', :dieta, 3, CAST(:estado AS estado_menu), 'automatico', :total) "
                "RETURNING id_menu"
            ),
            {"dieta": id_dieta, "estado": estado, "total": len(ids_alimentos)},
        ).scalar_one()
        conexion.execute(
            text("INSERT INTO menu_alimento (id_menu, id_alimento) VALUES (:menu, :alimento)"),
            [{"menu": id_menu, "alimento": alimento} for alimento in ids_alimentos],
        )
        conexion.commit()
    return id_menu


def dieta_vacia(nombre="TEST dieta sin menús"):
    with engine.connect() as conexion:
        id_dieta = conexion.execute(
            text("INSERT INTO dieta (nombre_dieta, programa, estado) VALUES (:n, 'Prueba', 'guardado') RETURNING id_dieta"),
            {"n": nombre},
        ).scalar_one()
        conexion.commit()
    return id_dieta


def revisar(client, headers, id_menu, resultado="aprobado", observaciones=None):
    cuerpo = {"resultado": resultado}
    if observaciones:
        cuerpo["observaciones"] = observaciones
    return client.post(f"/api/v1/menus/{id_menu}/revision", json=cuerpo, headers=headers)


def guardar_ficha(client, headers, id_alimento, calorias):
    cuerpo = {
        "informacion_nutricional": {
            "descripcion": "Ficha de prueba",
            "calorias_totales": calorias,
            "macronutrientes": {"proteinas": 5, "carbohidratos": 10, "grasas": 2},
        }
    }
    return client_put(client, headers, id_alimento, cuerpo)


def client_put(client, headers, id_alimento, cuerpo):
    return client.put(f"/api/v1/alimentos/{id_alimento}/ficha", json=cuerpo, headers=headers)


def crear_alimento(client, headers, nombre, nivel="bajo"):
    cuerpo = {
        "nombre_alimento": nombre, "tipo_alimento": "simple", "tipo_preparacion": "entrante",
        "nivel_calorico": nivel, "id_grupo_nutricional": 2, "estado": "guardado",
    }
    respuesta = client.post("/api/v1/alimentos", json=cuerpo, headers=headers)
    assert respuesta.status_code == 201, respuesta.text
    return respuesta.json()["id_alimento"], cuerpo


def editar_alimento(client, headers, id_alimento, cuerpo, **cambios):
    return client.put(f"/api/v1/alimentos/{id_alimento}", json={**cuerpo, **cambios}, headers=headers)


def test_requires_a_token(client):
    respuesta = client.get("/api/v1/dietas/3/disponibilidad-calorica")
    assert respuesta.status_code == 401 and respuesta.json()["codigo"] == "NO_AUTENTICADO"


@pytest.mark.parametrize("correo", [ANA, ELENA, JEFE, ADMIN])
def test_any_signed_in_user_can_read_it(client, correo):
    assert disponibilidad(client, login(client, correo))["id_dieta"] == 3


def test_unknown_diet_is_not_found(client):
    respuesta = client.get("/api/v1/dietas/9999/disponibilidad-calorica", headers=login(client, JEFE))
    assert respuesta.status_code == 404 and respuesta.json()["codigo"] == "NO_ENCONTRADO"


def test_a_non_numeric_id_is_rejected(client):
    respuesta = client.get("/api/v1/dietas/abc/disponibilidad-calorica", headers=login(client, JEFE))
    assert respuesta.status_code == 422 and respuesta.json()["codigo"] == "DATOS_INVALIDOS"


def test_response_has_the_contract_shape(client, mongo_fake):
    fichas_de_diez_veces_el_id(mongo_fake, [2, 6, 7])
    datos = disponibilidad(client, login(client, JEFE))
    assert set(datos) == CAMPOS
    assert datos["id_dieta"] == 3 and datos["desde_cache"] is False
    assert isinstance(datos["calculado_en"], str) and datetime.fromisoformat(datos["calculado_en"])
    assert [fila["nivel_calorico"] for fila in datos["alimentos_por_nivel"]] == ["bajo", "medio", "alto"]


def test_sums_the_calories_of_each_approved_menu(client, mongo_fake):
    fichas_de_diez_veces_el_id(mongo_fake, [1, 2, 5, 6, 12, 15, 19, 20])
    ficha(mongo_fake, 14, 140, formato="anterior")
    mongo_fake[COLECCION].replace_one(
        {"id_alimento": 8}, {"id_alimento": 8, "informacion_nutricional": {"descripcion": "sin calorías"}}, upsert=True
    )
    datos = disponibilidad(client, login(client, JEFE), id_dieta=1)
    assert datos["menus_aprobados"] == 3
    assert datos["kcal_minimo"] == 510.0
    assert datos["kcal_maximo"] == 740.0
    assert datos["kcal_promedio_por_menu"] == 646.7
    assert datos["alimentos_sin_ficha"] == 3
    assert niveles(datos) == {"bajo": 10, "medio": 2, "alto": 0}


def test_a_food_in_several_menus_counts_once_in_the_level_and_missing_figures(client):
    datos = disponibilidad(client, login(client, JEFE), id_dieta=1)
    assert datos["alimentos_sin_ficha"] == 12
    assert sum(niveles(datos).values()) == 12


def test_menus_without_any_calorie_figure_do_not_enter_the_stats(client):
    datos = disponibilidad(client, login(client, JEFE), id_dieta=3)
    assert datos["menus_aprobados"] == 1
    assert datos["kcal_promedio_por_menu"] is None
    assert datos["kcal_minimo"] is None and datos["kcal_maximo"] is None
    assert datos["alimentos_sin_ficha"] == 8
    assert niveles(datos) == {"bajo": 4, "medio": 4, "alto": 0}


def test_partial_menus_add_what_they_have(client, mongo_fake):
    fichas_de_diez_veces_el_id(mongo_fake, [2, 6, 7])
    datos = disponibilidad(client, login(client, JEFE), id_dieta=3)
    assert datos["kcal_promedio_por_menu"] == datos["kcal_minimo"] == datos["kcal_maximo"] == 150.0
    assert datos["alimentos_sin_ficha"] == 5


def test_only_approved_menus_count(client, mongo_fake):
    fichas_de_diez_veces_el_id(mongo_fake, [2, 6, 7])
    menu_en_estado(3, [2, 7, 11], "pendiente")
    menu_en_estado(3, [2, 7, 11], "borrador")
    menu_en_estado(3, [2, 7, 11], "rechazado")
    datos = disponibilidad(client, login(client, JEFE), id_dieta=3)
    assert datos["menus_aprobados"] == 1 and datos["kcal_promedio_por_menu"] == 150.0


def test_a_diet_without_approved_menus_has_empty_figures(client):
    id_dieta = dieta_vacia()
    menu_en_estado(id_dieta, [2, 7], "pendiente")
    datos = disponibilidad(client, login(client, JEFE), id_dieta=id_dieta)
    assert datos["menus_aprobados"] == 0
    assert datos["kcal_promedio_por_menu"] is None and datos["kcal_minimo"] is None and datos["kcal_maximo"] is None
    assert datos["alimentos_sin_ficha"] == 0
    assert niveles(datos) == {"bajo": 0, "medio": 0, "alto": 0}


def test_second_request_is_served_from_redis(client, mongo_fake, redis_falso):
    fichas_de_diez_veces_el_id(mongo_fake, [2, 6, 7])
    jefe = login(client, JEFE)
    assert not redis_falso.exists(CLAVE.format(3))
    primera = disponibilidad(client, jefe)
    assert primera["desde_cache"] is False
    guardado = json.loads(redis_falso.get(CLAVE.format(3)))
    assert "desde_cache" not in guardado and guardado["menus_aprobados"] == 1
    assert 0 < redis_falso.ttl(CLAVE.format(3)) <= 15 * 60
    segunda = disponibilidad(client, jefe)
    assert segunda["desde_cache"] is True
    assert {**segunda, "desde_cache": False} == primera


def test_the_cache_is_not_recomputed_when_the_data_changes_behind_its_back(client, mongo_fake):
    fichas_de_diez_veces_el_id(mongo_fake, [2, 6, 7])
    jefe = login(client, JEFE)
    antes = disponibilidad(client, jefe)
    fichas_de_diez_veces_el_id(mongo_fake, [11])
    assert disponibilidad(client, jefe)["kcal_promedio_por_menu"] == antes["kcal_promedio_por_menu"] == 150.0


def test_every_diet_has_its_own_key(client, redis_falso):
    jefe = login(client, JEFE)
    uno, tres = disponibilidad(client, jefe, id_dieta=1), disponibilidad(client, jefe, id_dieta=3)
    assert uno["id_dieta"] == 1 and tres["id_dieta"] == 3
    assert redis_falso.exists(CLAVE.format(1)) and redis_falso.exists(CLAVE.format(3))
    assert not redis_falso.exists(CLAVE.format(2))
    assert json.loads(redis_falso.get(CLAVE.format(1)))["menus_aprobados"] == 3
    assert json.loads(redis_falso.get(CLAVE.format(3)))["menus_aprobados"] == 1


def test_an_unreadable_cached_value_is_recomputed(client, redis_falso):
    redis_falso.set(CLAVE.format(3), "{no es json", ex=60)
    datos = disponibilidad(client, login(client, JEFE))
    assert datos["desde_cache"] is False
    assert json.loads(redis_falso.get(CLAVE.format(3)))["id_dieta"] == 3


def test_a_deleted_diet_is_not_served_from_the_cache(client, redis_falso):
    id_dieta = dieta_vacia()
    jefe = login(client, JEFE)
    disponibilidad(client, jefe, id_dieta=id_dieta)
    assert redis_falso.exists(CLAVE.format(id_dieta))
    run("DELETE FROM dieta WHERE id_dieta = :d", d=id_dieta)
    respuesta = client.get(f"/api/v1/dietas/{id_dieta}/disponibilidad-calorica", headers=jefe)
    assert respuesta.status_code == 404


def test_approving_a_menu_invalidates_only_its_diet(client, mongo_fake, redis_falso):
    fichas_de_diez_veces_el_id(mongo_fake, [2, 6, 7])
    jefe = login(client, JEFE)
    uno = disponibilidad(client, jefe, id_dieta=1)
    antes = disponibilidad(client, jefe, id_dieta=3)
    assert antes["menus_aprobados"] == 1 and antes["kcal_promedio_por_menu"] == 150.0

    id_menu = menu_en_estado(3, [2, 7, 11], "pendiente")
    assert revisar(client, jefe, id_menu).status_code == 200

    assert not redis_falso.exists(CLAVE.format(3))
    assert redis_falso.exists(CLAVE.format(1))
    despues = disponibilidad(client, jefe, id_dieta=3)
    assert despues["desde_cache"] is False
    assert despues["menus_aprobados"] == 2
    assert despues["kcal_minimo"] == 90.0 and despues["kcal_maximo"] == 150.0
    assert despues["kcal_promedio_por_menu"] == 120.0
    assert disponibilidad(client, jefe, id_dieta=1)["desde_cache"] is True
    assert disponibilidad(client, jefe, id_dieta=1)["calculado_en"] == uno["calculado_en"]


def test_rejecting_a_menu_keeps_the_cache(client, redis_falso):
    jefe = login(client, JEFE)
    disponibilidad(client, jefe)
    id_menu = menu_en_estado(3, [2, 7, 11], "pendiente")
    assert revisar(client, jefe, id_menu, "rechazado", "Faltan verduras.").status_code == 200
    assert redis_falso.exists(CLAVE.format(3))


def test_a_failed_review_keeps_the_cache(client, redis_falso):
    jefe = login(client, JEFE)
    disponibilidad(client, jefe)
    assert revisar(client, jefe, 1).status_code == 409
    assert revisar(client, jefe, 9999).status_code == 404
    assert redis_falso.exists(CLAVE.format(3))


def test_saving_a_sheet_invalidates_the_diets_with_that_food(client, redis_falso):
    jefe, elena = login(client, JEFE), login(client, ELENA)
    for id_dieta in (1, 2, 3, 4):
        disponibilidad(client, jefe, id_dieta=id_dieta)
    assert guardar_ficha(client, elena, 2, 500).status_code == 200
    assert [bool(redis_falso.exists(CLAVE.format(i))) for i in (1, 2, 3, 4)] == [False, False, False, True]
    assert disponibilidad(client, jefe, id_dieta=3)["kcal_promedio_por_menu"] == 500.0


def test_a_food_used_by_one_diet_only_invalidates_that_diet(client, redis_falso):
    jefe, sofia = login(client, JEFE), login(client, "sofia.valdes@menus.local")
    for id_dieta in (1, 3, 4):
        disponibilidad(client, jefe, id_dieta=id_dieta)
    assert guardar_ficha(client, sofia, 7, 300).status_code == 200
    assert [bool(redis_falso.exists(CLAVE.format(i))) for i in (1, 3, 4)] == [True, False, True]


def test_a_food_outside_approved_menus_invalidates_nothing(client, redis_falso):
    jefe, elena = login(client, JEFE), login(client, ELENA)
    for id_dieta in (1, 2, 3, 4):
        disponibilidad(client, jefe, id_dieta=id_dieta)
    assert guardar_ficha(client, elena, 4, 200).status_code == 200
    assert all(redis_falso.exists(CLAVE.format(i)) for i in (1, 2, 3, 4))


def test_a_food_in_a_pending_menu_invalidates_nothing(client, redis_falso):
    jefe, elena = login(client, JEFE), login(client, ELENA)
    menu_en_estado(3, [4], "pendiente")
    disponibilidad(client, jefe)
    assert guardar_ficha(client, elena, 4, 200).status_code == 200
    assert redis_falso.exists(CLAVE.format(3))


def test_a_rejected_sheet_does_not_invalidate(client, redis_falso):
    jefe = login(client, JEFE)
    disponibilidad(client, jefe)
    assert guardar_ficha(client, login(client, RAIMUNDO), 2, 500).status_code == 403
    assert client_put(client, login(client, ELENA), 2, {"informacion_nutricional": {}}).status_code == 422
    assert redis_falso.exists(CLAVE.format(3))


def test_the_new_sheet_changes_the_figures_after_the_invalidation(client, mongo_fake):
    jefe, elena = login(client, JEFE), login(client, ELENA)
    fichas_de_diez_veces_el_id(mongo_fake, [2, 6, 7])
    assert disponibilidad(client, jefe)["kcal_promedio_por_menu"] == 150.0
    assert guardar_ficha(client, elena, 2, 1000).status_code == 200
    datos = disponibilidad(client, jefe)
    assert datos["desde_cache"] is False and datos["kcal_promedio_por_menu"] == 1130.0
    assert datos["alimentos_sin_ficha"] == 5


def test_editing_a_food_invalidates_the_diets_that_use_it(client, redis_falso):
    jefe, elena = login(client, JEFE), login(client, ELENA)
    id_alimento, cuerpo = crear_alimento(client, elena, "TEST alimento nivel", "bajo")
    id_dieta = dieta_vacia()
    menu_en_estado(id_dieta, [id_alimento], "aprobado")
    assert niveles(disponibilidad(client, jefe, id_dieta)) == {"bajo": 1, "medio": 0, "alto": 0}
    assert redis_falso.exists(CLAVE.format(id_dieta))

    assert editar_alimento(client, elena, id_alimento, cuerpo, nivel_calorico="alto").status_code == 200

    assert not redis_falso.exists(CLAVE.format(id_dieta))
    despues = disponibilidad(client, jefe, id_dieta)
    assert despues["desde_cache"] is False
    assert niveles(despues) == {"bajo": 0, "medio": 0, "alto": 1}


def test_editing_a_food_outside_approved_menus_invalidates_nothing(client, redis_falso):
    jefe, elena = login(client, JEFE), login(client, ELENA)
    id_alimento, cuerpo = crear_alimento(client, elena, "TEST alimento suelto", "bajo")
    menu_en_estado(3, [id_alimento], "pendiente")
    disponibilidad(client, jefe)
    assert editar_alimento(client, elena, id_alimento, cuerpo, nivel_calorico="alto").status_code == 200
    assert redis_falso.exists(CLAVE.format(3))


def test_a_rejected_food_edit_does_not_invalidate(client, redis_falso):
    jefe, elena, raimundo = login(client, JEFE), login(client, ELENA), login(client, RAIMUNDO)
    id_alimento, cuerpo = crear_alimento(client, elena, "TEST alimento ajeno", "bajo")
    id_dieta = dieta_vacia()
    menu_en_estado(id_dieta, [id_alimento], "aprobado")
    disponibilidad(client, jefe, id_dieta)
    assert editar_alimento(client, raimundo, id_alimento, cuerpo, nivel_calorico="alto").status_code == 403
    assert editar_alimento(client, elena, id_alimento, cuerpo, nivel_calorico="muy alto").status_code == 422
    assert redis_falso.exists(CLAVE.format(id_dieta))


def test_the_endpoint_works_when_redis_is_down(client, mongo_fake, sin_redis):
    fichas_de_diez_veces_el_id(mongo_fake, [2, 6, 7])
    jefe = login(client, JEFE)
    for _ in range(2):
        datos = disponibilidad(client, jefe)
        assert datos["desde_cache"] is False and datos["kcal_promedio_por_menu"] == 150.0


def test_invalidating_with_redis_down_does_not_break_the_operation(client, sin_redis):
    jefe, elena = login(client, JEFE), login(client, ELENA)
    id_menu = menu_en_estado(3, [2, 7, 11], "pendiente")
    assert revisar(client, jefe, id_menu).status_code == 200
    assert guardar_ficha(client, elena, 2, 500).status_code == 200
    id_alimento, cuerpo = crear_alimento(client, elena, "TEST alimento sin redis", "bajo")
    menu_en_estado(dieta_vacia(), [id_alimento], "aprobado")
    assert editar_alimento(client, elena, id_alimento, cuerpo, nivel_calorico="alto").status_code == 200


def test_mongo_down_gives_503_and_nothing_is_cached(client, redis_falso):
    app.dependency_overrides[get_mongo_db] = lambda: MongoCaido()
    respuesta = client.get("/api/v1/dietas/3/disponibilidad-calorica", headers=login(client, JEFE))
    assert respuesta.status_code == 503 and respuesta.json()["codigo"] == "FICHAS_NO_DISPONIBLES"
    assert not redis_falso.exists(CLAVE.format(3))


def test_a_diet_without_menus_does_not_need_mongo(client):
    app.dependency_overrides[get_mongo_db] = lambda: MongoCaido()
    id_dieta = dieta_vacia()
    respuesta = client.get(f"/api/v1/dietas/{id_dieta}/disponibilidad-calorica", headers=login(client, JEFE))
    assert respuesta.status_code == 200 and respuesta.json()["menus_aprobados"] == 0


def test_concurrent_first_requests_compute_the_figures_once(client, mongo_fake, redis_falso, monkeypatch):
    fichas_de_diez_veces_el_id(mongo_fake, [2, 6, 7])
    calculos = []
    calcular = disponibilidad_service._compute

    def calcular_despacio(db, mongo_db, id_dieta):
        calculos.append(threading.get_ident())
        time.sleep(0.4)
        return calcular(db, mongo_db, id_dieta)

    monkeypatch.setattr(disponibilidad_service, "_compute", calcular_despacio)
    llegada = threading.Barrier(8)

    def pedir(_):
        with engine.connect() as db:
            llegada.wait()
            return disponibilidad_service.get_availability(db, mongo_fake, 3)

    with ThreadPoolExecutor(max_workers=8) as hilos:
        respuestas = list(hilos.map(pedir, range(8)))

    assert len(calculos) == 1
    assert sorted(r["desde_cache"] for r in respuestas) == [False] + [True] * 7
    assert {r["calculado_en"] for r in respuestas} == {respuestas[0]["calculado_en"]}
    assert all(r["kcal_promedio_por_menu"] == 150.0 for r in respuestas)
    assert not redis_falso.exists("lock:" + CLAVE.format(3))
