from collections import Counter

import pytest
from sqlalchemy import text

from app.core.postgres import engine
from tests.helpers import ADMIN, login

PROPORCIONES = {"entrante": 25, "plato_fuerte": 40, "postre": 20, "bebida": 15}
PARAMETROS = {"cantidad_total_alimentos": 8, "proporciones": PROPORCIONES, "grupos_requeridos": [2, 3, 5]}
OBSERVACION = "Cambiar la composición."


@pytest.fixture(autouse=True)
def limpiar_menus_prueba():
    yield
    with engine.connect() as conexion:
        conexion.execute(text("DELETE FROM menu WHERE nombre_menu LIKE 'TEST menú %'"))
        conexion.commit()


# ---------------------------------------------------------------- utilidades


def crear_manual(client, headers, nombre, id_dieta=1, ids_alimentos=(1, 3, 5)):
    return client.post(
        "/api/v1/menus/manual",
        json={"nombre_menu": f"TEST menú {nombre}", "id_dieta": id_dieta, "ids_alimentos": list(ids_alimentos)},
        headers=headers,
    )


def crear_automatico(client, headers, nombre, id_dieta=1, **cambios):
    cuerpo = {"nombre_menu": f"TEST menú {nombre}", "id_dieta": id_dieta, **PARAMETROS, **cambios}
    return client.post("/api/v1/menus/automatico", json=cuerpo, headers=headers)


def enviar(client, headers, id_menu):
    return client.post(f"/api/v1/menus/{id_menu}/enviar-revision", headers=headers)


def revisar(client, headers, id_menu, resultado, observaciones=None):
    cuerpo = {"resultado": resultado}
    if observaciones is not None:
        cuerpo["observaciones"] = observaciones
    return client.post(f"/api/v1/menus/{id_menu}/revision", json=cuerpo, headers=headers)


def menu_manual_en_estado(client, jefe, nombre, estado="borrador", **opciones):
    """Crea un menú manual y lo lleva, por la API, al estado pedido."""
    creado = crear_manual(client, jefe, nombre, **opciones)
    assert creado.status_code == 201, creado.text
    id_menu = creado.json()["id_menu"]
    if estado != "borrador":
        assert enviar(client, jefe, id_menu).status_code == 200
    if estado == "aprobado":
        assert revisar(client, jefe, id_menu, "aprobado").status_code == 200
    elif estado == "rechazado":
        assert revisar(client, jefe, id_menu, "rechazado", OBSERVACION).status_code == 200
    return id_menu


def insertar_borrador(nombre, id_dieta, ids_alimentos, id_creador=2):
    """Inserta por SQL, sin pasar por la API, un menú manual en borrador."""
    with engine.connect() as conexion:
        id_menu = conexion.execute(
            text(
                "INSERT INTO menu (nombre_menu, id_dieta, id_creador, estado, origen, id_jefe_indica) "
                "VALUES (:n, :d, :c, 'borrador', 'manual', 2) RETURNING id_menu"
            ),
            {"n": nombre, "d": id_dieta, "c": id_creador},
        ).scalar_one()
        for id_alimento in ids_alimentos:
            conexion.execute(
                text("INSERT INTO menu_alimento (id_menu, id_alimento) VALUES (:m, :a)"),
                {"m": id_menu, "a": id_alimento},
            )
        conexion.commit()
    return id_menu


def ids_de(respuesta):
    return [menu["id_menu"] for menu in respuesta.json()]


def ids_alimentos_de(menu):
    return [alimento["id_alimento"] for alimento in menu["alimentos"]]


# ---------------------------------------------------------------- listados


def test_list_menus_requires_token(client):
    respuesta = client.get("/api/v1/menus")
    assert respuesta.status_code == 401


def test_list_menus_by_diet_rf12(client, otro_nutricionista):
    respuesta = client.get("/api/v1/menus?id_dieta=1", headers=otro_nutricionista)
    assert respuesta.status_code == 200
    assert any(menu["id_menu"] == 2 for menu in respuesta.json())


def test_list_menus_invalid_state(client, paciente):
    respuesta = client.get("/api/v1/menus?estado=desconocido", headers=paciente)
    assert respuesta.status_code == 422
    assert respuesta.json()["codigo"] == "DATOS_INVALIDOS"
    assert "estado" in respuesta.json()["campos"]


def test_jefe_lists_every_menu_newest_first(client, jefe):
    respuesta = client.get("/api/v1/menus", headers=jefe)
    assert respuesta.status_code == 200
    assert set(range(1, 11)) <= set(ids_de(respuesta))
    fechas = [menu["fecha_creacion"] for menu in respuesta.json()]
    assert fechas == sorted(fechas, reverse=True)
    primero = respuesta.json()[0]
    assert set(primero) >= {"id_menu", "nombre_menu", "id_dieta", "id_creador", "creador", "estado", "origen"}


def test_list_menus_filters_by_state(client, jefe):
    assert ids_de(client.get("/api/v1/menus?estado=pendiente", headers=jefe)) == [6]
    assert ids_de(client.get("/api/v1/menus?estado=borrador", headers=jefe)) == [8]
    assert ids_de(client.get("/api/v1/menus?estado=rechazado", headers=jefe)) == []
    aprobados = client.get("/api/v1/menus?estado=aprobado", headers=jefe).json()
    assert len(aprobados) == 8
    assert {menu["estado"] for menu in aprobados} == {"aprobado"}


def test_list_menus_combines_diet_and_state_filters(client, jefe):
    assert ids_de(client.get("/api/v1/menus?id_dieta=2", headers=jefe)) == [6, 5, 4]
    assert ids_de(client.get("/api/v1/menus?id_dieta=2&estado=pendiente", headers=jefe)) == [6]
    assert ids_de(client.get("/api/v1/menus?id_dieta=2&estado=borrador", headers=jefe)) == []


def test_nutritionist_lists_the_menus_of_her_diets(client, otro_nutricionista):
    # Elena atiende las dietas 1 y 2.
    ids = set(ids_de(client.get("/api/v1/menus", headers=otro_nutricionista)))
    assert {1, 2, 3, 4, 5, 6} <= ids
    assert ids.isdisjoint({7, 8, 9, 10})


def test_nutritionist_also_sees_menus_she_created_in_other_diets(client, otro_nutricionista, creador_alimento5):
    # Raimundo atiende las dietas 2 y 3; el menú de la dieta 4 lo ve por ser suyo.
    id_menu = insertar_borrador("TEST menú de otra dieta", 4, [3, 5, 20], id_creador=4)
    assert id_menu in ids_de(client.get("/api/v1/menus", headers=creador_alimento5))
    assert id_menu not in ids_de(client.get("/api/v1/menus", headers=otro_nutricionista))


def test_list_menus_of_a_diet_requires_attending_it(client, otro_nutricionista):
    respuesta = client.get("/api/v1/menus?id_dieta=3", headers=otro_nutricionista)
    assert respuesta.status_code == 403
    assert respuesta.json()["codigo"] == "SIN_PERMISO"


def test_list_menus_of_an_unknown_diet(client, jefe):
    respuesta = client.get("/api/v1/menus?id_dieta=999", headers=jefe)
    assert respuesta.status_code == 404
    assert respuesta.json()["codigo"] == "NO_ENCONTRADO"


def test_patients_see_no_menus_but_admins_see_every_menu(client, paciente):
    assert client.get("/api/v1/menus", headers=paciente).json() == []
    admin = login(client, ADMIN)
    assert set(range(1, 11)) <= set(ids_de(client.get("/api/v1/menus", headers=admin)))
    assert client.get("/api/v1/menus?id_dieta=1", headers=paciente).status_code == 403
    assert len(client.get("/api/v1/menus?id_dieta=1", headers=admin).json()) > 0


# ---------------------------------------------------------------- detalle


def test_get_menu_detail_with_composition_parameters_and_reviews(client, otro_nutricionista):
    automatico = client.get("/api/v1/menus/1", headers=otro_nutricionista)
    assert automatico.status_code == 200
    menu = automatico.json()
    assert (menu["nombre_menu"], menu["estado"], menu["origen"]) == ("Hipocalórico - Semana 1", "aprobado", "automatico")
    assert menu["cantidad_total_alimentos"] == 8 and menu["id_jefe_indica"] is None
    assert ids_alimentos_de(menu) == [1, 2, 5, 6, 12, 14, 15, 19]
    assert [(p["tipo_preparacion"], p["proporcion"]) for p in menu["proporciones"]] == [
        ("entrante", 25.0), ("plato_fuerte", 40.0), ("postre", 20.0), ("bebida", 15.0),
    ]
    assert {g["id_grupo_nutricional"] for g in menu["grupos_requeridos"]} == {2, 3, 5}
    assert menu["creador"]["id_usuario"] == 3

    rechazado_y_corregido = client.get("/api/v1/menus/4", headers=otro_nutricionista).json()
    assert [(r["num_revision"], r["resultado"]) for r in rechazado_y_corregido["revisiones"]] == [
        (1, "rechazado"), (2, "aprobado"),
    ]
    assert rechazado_y_corregido["revisiones"][0]["jefe"]["id_usuario"] == 2
    assert rechazado_y_corregido["revisiones"][0]["observaciones"] == "Falta variedad en los postres."

    manual = client.get("/api/v1/menus/3", headers=otro_nutricionista).json()
    assert manual["origen"] == "manual" and manual["id_jefe_indica"] == 2
    assert manual["cantidad_total_alimentos"] is None and manual["proporciones"] == []


def test_get_menu_requires_attending_its_diet(client, otro_nutricionista, paciente, jefe):
    # El menú 9 es de la dieta 4, que Elena no atiende; el jefe atiende todas.
    sin_permiso = client.get("/api/v1/menus/9", headers=otro_nutricionista)
    assert sin_permiso.status_code == 403 and sin_permiso.json()["codigo"] == "SIN_PERMISO"
    assert client.get("/api/v1/menus/1", headers=paciente).status_code == 403
    assert client.get("/api/v1/menus/9", headers=jefe).status_code == 200


def test_admin_can_get_menu_details(client):
    admin = login(client, ADMIN)
    assert client.get("/api/v1/menus/9", headers=admin).status_code == 200


def test_get_unknown_menu(client, jefe):
    respuesta = client.get("/api/v1/menus/9999", headers=jefe)
    assert respuesta.status_code == 404
    assert respuesta.json()["codigo"] == "NO_ENCONTRADO"


# ---------------------------------------------------------------- creación manual


def test_create_manual_menu_only_jefe(client, otro_nutricionista):
    respuesta = client.post(
        "/api/v1/menus/manual",
        json={"nombre_menu": "TEST menú manual permiso", "id_dieta": 1, "ids_alimentos": [1, 3, 5]},
        headers=otro_nutricionista,
    )
    assert respuesta.status_code == 403
    assert respuesta.json()["codigo"] == "SIN_PERMISO"


def test_create_manual_menu_stores_composition_and_indicating_boss(client, jefe):
    respuesta = crear_manual(client, jefe, "manual detalle", ids_alimentos=[5, 1, 3])
    assert respuesta.status_code == 201, respuesta.text
    menu = respuesta.json()
    assert (menu["origen"], menu["estado"]) == ("manual", "borrador")
    assert menu["id_jefe_indica"] == 2 and menu["cantidad_total_alimentos"] is None
    assert ids_alimentos_de(menu) == [1, 3, 5]
    assert [a["nombre_alimento"] for a in menu["alimentos"]][0] == "Ensalada de lechuga y tomate"
    assert menu["revisiones"] == []


@pytest.mark.parametrize(
    "cuerpo, campo",
    [
        ({"nombre_menu": "TEST menú vacío", "id_dieta": 1, "ids_alimentos": []}, "ids_alimentos"),
        ({"nombre_menu": "TEST menú repetido", "id_dieta": 1, "ids_alimentos": [1, 1]}, "ids_alimentos"),
        ({"nombre_menu": "", "id_dieta": 1, "ids_alimentos": [1]}, "nombre_menu"),
        ({"id_dieta": 1, "ids_alimentos": [1]}, "nombre_menu"),
        ({"nombre_menu": "TEST menú sin dieta", "ids_alimentos": [1]}, "id_dieta"),
    ],
)
def test_create_manual_menu_validates_the_body(client, jefe, cuerpo, campo):
    respuesta = client.post("/api/v1/menus/manual", json=cuerpo, headers=jefe)
    assert respuesta.status_code == 422
    assert respuesta.json()["codigo"] == "DATOS_INVALIDOS"
    assert campo in respuesta.json()["campos"]


def test_create_manual_menu_with_unknown_foods_or_diet(client, jefe):
    alimentos = crear_manual(client, jefe, "alimento inexistente", ids_alimentos=[1, 999])
    assert alimentos.status_code == 422
    assert alimentos.json()["codigo"] == "DATOS_INVALIDOS"
    assert "999" in alimentos.json()["campos"]["ids_alimentos"]
    dieta = crear_manual(client, jefe, "dieta inexistente", id_dieta=999)
    assert dieta.status_code == 404
    assert dieta.json()["codigo"] == "NO_ENCONTRADO"


def test_manual_menu_cannot_contain_foods_excluded_by_the_diet(client, jefe):
    respuesta = crear_manual(client, jefe, "alimento excluido", id_dieta=1, ids_alimentos=[1, 16])
    assert respuesta.status_code == 422
    assert respuesta.json()["codigo"] == "RESTRICCION_DIETA_VIOLADA"
    assert "Flan" in respuesta.json()["mensaje"]
    # El menú no llegó a crearse.
    assert not [m for m in client.get("/api/v1/menus?id_dieta=1", headers=jefe).json()
                if m["nombre_menu"] == "TEST menú alimento excluido"]


def test_manual_menu_must_contain_the_foods_the_diet_requires(client, jefe):
    sin_obligatorio = crear_manual(client, jefe, "sin obligatorio", id_dieta=4, ids_alimentos=[3, 20])
    assert sin_obligatorio.status_code == 422
    assert sin_obligatorio.json()["codigo"] == "RESTRICCION_DIETA_VIOLADA"
    assert "Pechuga de pollo a la plancha" in sin_obligatorio.json()["mensaje"]
    assert "obligatorio" in sin_obligatorio.json()["mensaje"]
    con_obligatorio = crear_manual(client, jefe, "con obligatorio", id_dieta=4, ids_alimentos=[3, 5, 20])
    assert con_obligatorio.status_code == 201, con_obligatorio.text


def test_manual_menu_allows_a_food_the_diet_limits_to_one(client, jefe):
    # La dieta 3 admite el cerdo asado (10) entre 0 y 1 veces.
    assert crear_manual(client, jefe, "limitado", id_dieta=3, ids_alimentos=[3, 10]).status_code == 201


# ---------------------------------------------------------------- creación automática


def test_create_automatic_menu(client, otro_nutricionista):
    respuesta = crear_automatico(client, otro_nutricionista, "automático")
    assert respuesta.status_code == 201, respuesta.text
    menu = respuesta.json()
    assert menu["origen"] == "automatico"
    assert menu["cantidad_total_alimentos"] == 8
    assert sum(item["proporcion"] for item in menu["proporciones"]) == 100


def test_create_automatic_menu_stores_its_parameters_as_draft(client, otro_nutricionista):
    menu = crear_automatico(client, otro_nutricionista, "parámetros").json()
    assert (menu["estado"], menu["id_jefe_indica"], menu["id_creador"]) == ("borrador", None, 3)
    assert len(menu["alimentos"]) == 8
    assert {g["id_grupo_nutricional"] for g in menu["grupos_requeridos"]} == {2, 3, 5}
    assert [(p["tipo_preparacion"], p["proporcion"]) for p in menu["proporciones"]] == [
        ("entrante", 25.0), ("plato_fuerte", 40.0), ("postre", 20.0), ("bebida", 15.0),
    ]
    guardado = client.get(f"/api/v1/menus/{menu['id_menu']}", headers=otro_nutricionista).json()
    assert ids_alimentos_de(guardado) == ids_alimentos_de(menu)


def test_create_automatic_menu_without_groups_requires_those_of_the_diet(client, otro_nutricionista):
    respuesta = crear_automatico(client, otro_nutricionista, "grupos de la dieta", grupos_requeridos=[])
    assert respuesta.status_code == 201, respuesta.text
    assert {g["id_grupo_nutricional"] for g in respuesta.json()["grupos_requeridos"]} == {2, 3, 4, 5, 8}


def test_automatic_menu_of_the_jefe_and_the_mandatory_food(client, jefe):
    # La dieta 4 exige la pechuga de pollo (5); el jefe puede crear menús automáticos de cualquier dieta.
    respuesta = crear_automatico(
        client, jefe, "con obligatorio", id_dieta=4, cantidad_total_alimentos=4,
        proporciones={"entrante": 25, "plato_fuerte": 50, "postre": 0, "bebida": 25}, grupos_requeridos=[1, 5],
    )
    assert respuesta.status_code == 201, respuesta.text
    menu = respuesta.json()
    assert menu["id_creador"] == 2
    assert len(menu["alimentos"]) == 4 and 5 in ids_alimentos_de(menu)


def test_automatic_menu_requires_attending_the_diet(client, otro_nutricionista):
    ajena = crear_automatico(client, otro_nutricionista, "dieta ajena", id_dieta=3)
    assert ajena.status_code == 403
    assert ajena.json()["codigo"] == "SIN_PERMISO"
    inexistente = crear_automatico(client, otro_nutricionista, "dieta inexistente", id_dieta=999)
    assert inexistente.status_code == 404
    assert inexistente.json()["codigo"] == "NO_ENCONTRADO"


def test_patients_cannot_create_automatic_menus(client, paciente):
    assert crear_automatico(client, paciente, "paciente").status_code == 403


def test_automatic_menu_groups_must_belong_to_the_diet(client, otro_nutricionista):
    # El grupo 1 no es de la dieta 1.
    respuesta = crear_automatico(client, otro_nutricionista, "grupo ajeno", grupos_requeridos=[1])
    assert respuesta.status_code == 422
    assert respuesta.json()["codigo"] == "DATOS_INVALIDOS"
    assert "grupos_requeridos" in respuesta.json()["campos"]


@pytest.mark.parametrize(
    "cambios",
    [
        {"proporciones": {"entrante": 25, "plato_fuerte": 40, "postre": 20, "bebida": 10}},  # suma 95
        {"proporciones": {"entrante": 50, "plato_fuerte": 50}},  # faltan tipos
        {"proporciones": {"entrante": 25, "plato_fuerte": 40, "postre": 20, "sopa": 15}},  # tipo desconocido
        {"proporciones": {"entrante": 125, "plato_fuerte": -25, "postre": 0, "bebida": 0}},  # fuera de rango
        {"cantidad_total_alimentos": 0},
        {"cantidad_total_alimentos": 2},  # 3 grupos requeridos para 2 alimentos
        {"grupos_requeridos": [2, 2]},
    ],
)
def test_automatic_menu_validates_its_parameters(client, otro_nutricionista, cambios):
    respuesta = crear_automatico(client, otro_nutricionista, "parámetros inválidos", **cambios)
    assert respuesta.status_code == 422
    assert respuesta.json()["codigo"] == "DATOS_INVALIDOS"


def test_automatic_menu_reports_when_there_are_not_enough_foods(client, otro_nutricionista):
    # La dieta 1 no tiene 40 alimentos guardados.
    respuesta = crear_automatico(client, otro_nutricionista, "muchos alimentos", cantidad_total_alimentos=40)
    assert respuesta.status_code == 422
    assert respuesta.json()["codigo"] == "ALIMENTOS_INSUFICIENTES"


# ---------------------------------------------------------------- edición


def test_create_manual_update_send_and_delete(client, jefe):
    creado = client.post(
        "/api/v1/menus/manual",
        json={"nombre_menu": "TEST menú manual crud", "id_dieta": 1, "ids_alimentos": [1, 3, 5]},
        headers=jefe,
    )
    assert creado.status_code == 201, creado.text
    menu = creado.json()
    assert menu["origen"] == "manual"
    assert menu["estado"] == "borrador"
    assert menu["creador"]["id_usuario"] == 2

    editado = client.put(
        f"/api/v1/menus/{menu['id_menu']}",
        json={"nombre_menu": "TEST menú manual editado"},
        headers=jefe,
    )
    assert editado.status_code == 200
    assert editado.json()["nombre_menu"] == "TEST menú manual editado"
    assert ids_alimentos_de(editado.json()) == [1, 3, 5]

    enviado = client.post(f"/api/v1/menus/{menu['id_menu']}/enviar-revision", headers=jefe)
    assert enviado.status_code == 200
    assert enviado.json()["estado"] == "pendiente"

    eliminado = client.delete(f"/api/v1/menus/{menu['id_menu']}", headers=jefe)
    assert eliminado.status_code == 409
    assert eliminado.json()["codigo"] == "MENU_NO_BORRADOR"


def test_update_manual_menu_composition(client, jefe):
    id_menu = menu_manual_en_estado(client, jefe, "cambia composición")
    respuesta = client.put(f"/api/v1/menus/{id_menu}", json={"ids_alimentos": [2, 6, 12]}, headers=jefe)
    assert respuesta.status_code == 200, respuesta.text
    assert ids_alimentos_de(respuesta.json()) == [2, 6, 12]
    assert respuesta.json()["estado"] == "borrador"


def test_update_rejects_a_composition_that_breaks_the_diet_and_keeps_the_old_one(client, jefe):
    id_menu = menu_manual_en_estado(client, jefe, "composición inválida")
    respuesta = client.put(f"/api/v1/menus/{id_menu}", json={"ids_alimentos": [1, 16]}, headers=jefe)
    assert respuesta.status_code == 422
    assert respuesta.json()["codigo"] == "RESTRICCION_DIETA_VIOLADA"
    assert ids_alimentos_de(client.get(f"/api/v1/menus/{id_menu}", headers=jefe).json()) == [1, 3, 5]


def test_update_needs_at_least_one_field(client, jefe):
    id_menu = menu_manual_en_estado(client, jefe, "sin cambios")
    respuesta = client.put(f"/api/v1/menus/{id_menu}", json={}, headers=jefe)
    assert respuesta.status_code == 422
    assert respuesta.json()["codigo"] == "DATOS_INVALIDOS"


def test_update_of_unknown_menu(client, jefe):
    respuesta = client.put("/api/v1/menus/9999", json={"nombre_menu": "TEST menú nada"}, headers=jefe)
    assert respuesta.status_code == 404
    assert respuesta.json()["codigo"] == "NO_ENCONTRADO"


def test_update_keeps_manual_and_automatic_menus_apart(client, jefe, otro_nutricionista):
    manual = menu_manual_en_estado(client, jefe, "manual con parámetros")
    parametros = client.put(
        f"/api/v1/menus/{manual}",
        json={"cantidad_total_alimentos": 8, "proporciones": PROPORCIONES},
        headers=jefe,
    )
    assert parametros.status_code == 422
    assert parametros.json()["codigo"] == "DATOS_INVALIDOS"

    automatico = crear_automatico(client, otro_nutricionista, "automático con alimentos").json()["id_menu"]
    alimentos = client.put(f"/api/v1/menus/{automatico}", json={"ids_alimentos": [1, 2]}, headers=otro_nutricionista)
    assert alimentos.status_code == 422
    assert alimentos.json()["codigo"] == "DATOS_INVALIDOS"


def test_update_parameters_must_come_together(client, otro_nutricionista):
    id_menu = crear_automatico(client, otro_nutricionista, "parámetros juntos").json()["id_menu"]
    for cuerpo in ({"cantidad_total_alimentos": 6}, {"proporciones": PROPORCIONES}):
        respuesta = client.put(f"/api/v1/menus/{id_menu}", json=cuerpo, headers=otro_nutricionista)
        assert respuesta.status_code == 422
        assert respuesta.json()["codigo"] == "DATOS_INVALIDOS"


def test_update_automatic_menu_regenerates_it_and_keeps_its_groups(client, otro_nutricionista):
    id_menu = crear_automatico(client, otro_nutricionista, "regenera").json()["id_menu"]
    nuevas = {"entrante": 33, "plato_fuerte": 34, "postre": 33, "bebida": 0}
    respuesta = client.put(
        f"/api/v1/menus/{id_menu}",
        json={"cantidad_total_alimentos": 6, "proporciones": nuevas},
        headers=otro_nutricionista,
    )
    assert respuesta.status_code == 200, respuesta.text
    menu = respuesta.json()
    assert menu["cantidad_total_alimentos"] == 6
    assert [(p["tipo_preparacion"], p["proporcion"]) for p in menu["proporciones"]] == [
        ("entrante", 33.0), ("plato_fuerte", 34.0), ("postre", 33.0), ("bebida", 0.0),
    ]
    assert dict(Counter(a["tipo_preparacion"] for a in menu["alimentos"])) == {
        "entrante": 2, "plato_fuerte": 2, "postre": 2,
    }
    # No se enviaron grupos: se conservan los que tenía el menú.
    assert {g["id_grupo_nutricional"] for g in menu["grupos_requeridos"]} == {2, 3, 5}
    assert menu["estado"] == "borrador"


def test_update_automatic_menu_with_new_groups(client, otro_nutricionista):
    id_menu = crear_automatico(client, otro_nutricionista, "cambia grupos").json()["id_menu"]
    nuevos = client.put(
        f"/api/v1/menus/{id_menu}", json={**PARAMETROS, "grupos_requeridos": [2, 4]}, headers=otro_nutricionista,
    )
    assert nuevos.status_code == 200, nuevos.text
    assert {g["id_grupo_nutricional"] for g in nuevos.json()["grupos_requeridos"]} == {2, 4}
    ajeno = client.put(
        f"/api/v1/menus/{id_menu}", json={**PARAMETROS, "grupos_requeridos": [1]}, headers=otro_nutricionista,
    )
    assert ajeno.status_code == 422
    assert "grupos_requeridos" in ajeno.json()["campos"]
    # El rechazo no cambió el menú.
    guardado = client.get(f"/api/v1/menus/{id_menu}", headers=otro_nutricionista).json()
    assert {g["id_grupo_nutricional"] for g in guardado["grupos_requeridos"]} == {2, 4}


def test_update_automatic_menu_with_empty_groups_requires_those_of_the_diet(client, otro_nutricionista):
    id_menu = crear_automatico(client, otro_nutricionista, "grupos vacíos").json()["id_menu"]
    respuesta = client.put(
        f"/api/v1/menus/{id_menu}", json={**PARAMETROS, "grupos_requeridos": []}, headers=otro_nutricionista,
    )
    assert respuesta.status_code == 200, respuesta.text
    assert {g["id_grupo_nutricional"] for g in respuesta.json()["grupos_requeridos"]} == {2, 3, 4, 5, 8}


@pytest.mark.parametrize("estado", ["pendiente", "aprobado"])
def test_only_draft_or_rejected_menus_can_be_edited(client, jefe, estado):
    id_menu = menu_manual_en_estado(client, jefe, f"no editable {estado}", estado=estado)
    respuesta = client.put(f"/api/v1/menus/{id_menu}", json={"nombre_menu": "TEST menú otro nombre"}, headers=jefe)
    assert respuesta.status_code == 409
    assert respuesta.json()["codigo"] == "MENU_NO_EDITABLE"


def test_a_rejected_menu_goes_back_to_pending_when_it_is_corrected(client, jefe):
    id_menu = menu_manual_en_estado(client, jefe, "corregido", estado="rechazado")
    corregido = client.put(f"/api/v1/menus/{id_menu}", json={"ids_alimentos": [2, 6, 12]}, headers=jefe)
    assert corregido.status_code == 200, corregido.text
    assert corregido.json()["estado"] == "pendiente"
    assert ids_alimentos_de(corregido.json()) == [2, 6, 12]
    # Vuelve a la cola del jefe: puede aprobarlo y la revisión es la segunda.
    aprobado = revisar(client, jefe, id_menu, "aprobado", "Corregido.")
    assert aprobado.status_code == 200
    assert aprobado.json()["num_revision"] == 2


def test_a_rejected_menu_renamed_also_goes_back_to_pending(client, jefe):
    id_menu = menu_manual_en_estado(client, jefe, "renombrado", estado="rechazado")
    respuesta = client.put(f"/api/v1/menus/{id_menu}", json={"nombre_menu": "TEST menú renombrado y corregido"},
                           headers=jefe)
    assert respuesta.status_code == 200
    assert respuesta.json()["estado"] == "pendiente"


def test_a_failed_correction_leaves_the_menu_rejected(client, jefe):
    id_menu = menu_manual_en_estado(client, jefe, "corrección fallida", estado="rechazado")
    respuesta = client.put(f"/api/v1/menus/{id_menu}", json={"ids_alimentos": [1, 16]}, headers=jefe)
    assert respuesta.status_code == 422
    assert client.get(f"/api/v1/menus/{id_menu}", headers=jefe).json()["estado"] == "rechazado"


def test_only_the_creator_or_the_jefe_can_change_a_menu(client, jefe, otro_nutricionista, creador_alimento5):
    # Raimundo y Elena atienden la dieta 2; el menú es de Raimundo.
    id_menu = crear_automatico(client, creador_alimento5, "de Raimundo", id_dieta=2).json()["id_menu"]
    ruta = f"/api/v1/menus/{id_menu}"
    for respuesta in (
        client.put(ruta, json={"nombre_menu": "TEST menú robado"}, headers=otro_nutricionista),
        client.delete(ruta, headers=otro_nutricionista),
        enviar(client, otro_nutricionista, id_menu),
    ):
        assert respuesta.status_code == 403
        assert respuesta.json()["codigo"] == "SIN_PERMISO"
    propio = client.put(ruta, json={"nombre_menu": "TEST menú de Raimundo editado"}, headers=creador_alimento5)
    assert propio.status_code == 200
    del_jefe = client.put(ruta, json={"nombre_menu": "TEST menú editado por el jefe"}, headers=jefe)
    assert del_jefe.status_code == 200
    assert del_jefe.json()["id_creador"] == 4


def test_patients_cannot_change_menus(client, jefe, paciente):
    id_menu = menu_manual_en_estado(client, jefe, "de un paciente")
    ruta = f"/api/v1/menus/{id_menu}"
    assert client.put(ruta, json={"nombre_menu": "TEST menú otro"}, headers=paciente).status_code == 403
    assert client.delete(ruta, headers=paciente).status_code == 403
    assert enviar(client, paciente, id_menu).status_code == 403


# ---------------------------------------------------------------- eliminación


def test_delete_draft_menu(client, jefe):
    creado = client.post(
        "/api/v1/menus/manual",
        json={"nombre_menu": "TEST menú borrar", "id_dieta": 1, "ids_alimentos": [1, 5]},
        headers=jefe,
    )
    assert creado.status_code == 201, creado.text

    eliminado = client.delete(f"/api/v1/menus/{creado.json()['id_menu']}", headers=jefe)
    assert eliminado.status_code == 204
    assert client.get(f"/api/v1/menus/{creado.json()['id_menu']}", headers=jefe).status_code == 404


@pytest.mark.parametrize("estado", ["pendiente", "aprobado"])
def test_only_draft_or_rejected_menus_can_be_deleted(client, jefe, estado):
    id_menu = menu_manual_en_estado(client, jefe, f"no se borra {estado}", estado=estado)
    respuesta = client.delete(f"/api/v1/menus/{id_menu}", headers=jefe)
    assert respuesta.status_code == 409
    assert respuesta.json()["codigo"] == "MENU_NO_BORRADOR"
    assert client.get(f"/api/v1/menus/{id_menu}", headers=jefe).status_code == 200


def test_delete_rejected_menu(client, jefe):
    id_menu = menu_manual_en_estado(client, jefe, "eliminar rechazado", estado="rechazado")

    eliminado = client.delete(f"/api/v1/menus/{id_menu}", headers=jefe)

    assert eliminado.status_code == 204
    assert client.get(f"/api/v1/menus/{id_menu}", headers=jefe).status_code == 404


def test_delete_unknown_menu(client, jefe):
    respuesta = client.delete("/api/v1/menus/9999", headers=jefe)
    assert respuesta.status_code == 404
    assert respuesta.json()["codigo"] == "NO_ENCONTRADO"


# ---------------------------------------------------------------- envío a revisión


def test_sending_a_menu_to_review_makes_it_pending(client, jefe):
    id_menu = menu_manual_en_estado(client, jefe, "se envía")
    respuesta = enviar(client, jefe, id_menu)
    assert respuesta.status_code == 200
    assert respuesta.json()["estado"] == "pendiente"
    assert id_menu in ids_de(client.get("/api/v1/menus?estado=pendiente", headers=jefe))


@pytest.mark.parametrize("estado", ["pendiente", "aprobado"])
def test_only_draft_or_rejected_menus_can_be_sent(client, jefe, estado):
    id_menu = menu_manual_en_estado(client, jefe, f"no se reenvía {estado}", estado=estado)
    respuesta = enviar(client, jefe, id_menu)
    assert respuesta.status_code == 409
    assert respuesta.json()["codigo"] == "MENU_NO_REENVIABLE"


def test_send_unknown_menu(client, jefe):
    assert enviar(client, jefe, 9999).status_code == 404


def test_sending_to_review_rechecks_the_diet_restrictions(client, jefe):
    # Un borrador con un alimento excluido (por ejemplo, creado antes de que la dieta lo excluyera).
    id_menu = insertar_borrador("TEST menú con alimento excluido", 1, [1, 16])
    respuesta = enviar(client, jefe, id_menu)
    assert respuesta.status_code == 422
    assert respuesta.json()["codigo"] == "RESTRICCION_DIETA_VIOLADA"
    assert client.get(f"/api/v1/menus/{id_menu}", headers=jefe).json()["estado"] == "borrador"


def test_a_nutritionist_sends_her_own_automatic_menu(client, otro_nutricionista):
    id_menu = crear_automatico(client, otro_nutricionista, "se envía").json()["id_menu"]
    respuesta = enviar(client, otro_nutricionista, id_menu)
    assert respuesta.status_code == 200
    assert respuesta.json()["estado"] == "pendiente"


# ---------------------------------------------------------------- revisión del jefe


def test_create_manual_reject_approve(client, jefe):
    creado = client.post(
        "/api/v1/menus/manual",
        json={"nombre_menu": "TEST menú manual revision", "id_dieta": 1, "ids_alimentos": [1, 3, 5]},
        headers=jefe,
    )
    assert creado.status_code == 201, creado.text
    id_menu = creado.json()["id_menu"]

    enviado = client.post(f"/api/v1/menus/{id_menu}/enviar-revision", headers=jefe)
    assert enviado.status_code == 200

    rechazar_sin_observaciones = client.post(
        f"/api/v1/menus/{id_menu}/revision",
        json={"resultado": "rechazado"},
        headers=jefe,
    )
    assert rechazar_sin_observaciones.status_code == 422

    rechazado = client.post(
        f"/api/v1/menus/{id_menu}/revision",
        json={"resultado": "rechazado", "observaciones": "Cambiar la composición."},
        headers=jefe,
    )
    assert rechazado.status_code == 200
    assert rechazado.json()["num_revision"] == 1
    assert rechazado.json()["resultado"] == "rechazado"

    enviado_corregido = client.post(f"/api/v1/menus/{id_menu}/enviar-revision", headers=jefe)
    assert enviado_corregido.status_code == 200
    assert enviado_corregido.json()["estado"] == "pendiente"

    aprobado = client.post(
        f"/api/v1/menus/{id_menu}/revision",
        json={"resultado": "aprobado", "observaciones": "Corregido."},
        headers=jefe,
    )
    assert aprobado.status_code == 200
    assert aprobado.json()["num_revision"] == 2
    assert aprobado.json()["resultado"] == "aprobado"


def test_a_review_changes_the_menu_state_and_is_listed_in_its_detail(client, jefe):
    id_menu = menu_manual_en_estado(client, jefe, "revisión visible", estado="pendiente")
    respuesta = revisar(client, jefe, id_menu, "rechazado", "  Falta una bebida.  ")
    assert respuesta.status_code == 200
    revision = respuesta.json()
    assert revision["id_menu"] == id_menu and revision["num_revision"] == 1
    assert revision["observaciones"] == "Falta una bebida."
    assert revision["jefe"]["id_usuario"] == 2 and revision["id_jefe"] == 2
    detalle = client.get(f"/api/v1/menus/{id_menu}", headers=jefe).json()
    assert detalle["estado"] == "rechazado"
    assert [(r["num_revision"], r["resultado"], r["observaciones"]) for r in detalle["revisiones"]] == [
        (1, "rechazado", "Falta una bebida."),
    ]


def test_approving_does_not_need_observations(client, jefe):
    id_menu = menu_manual_en_estado(client, jefe, "aprobación simple", estado="pendiente")
    respuesta = revisar(client, jefe, id_menu, "aprobado")
    assert respuesta.status_code == 200
    assert respuesta.json()["observaciones"] is None
    assert client.get(f"/api/v1/menus/{id_menu}", headers=jefe).json()["estado"] == "aprobado"


@pytest.mark.parametrize("observaciones", [None, "", "   "])
def test_rejecting_requires_observations(client, jefe, observaciones):
    id_menu = menu_manual_en_estado(client, jefe, "rechazo sin motivo", estado="pendiente")
    respuesta = revisar(client, jefe, id_menu, "rechazado", observaciones)
    assert respuesta.status_code == 422
    assert respuesta.json()["codigo"] == "DATOS_INVALIDOS"
    assert client.get(f"/api/v1/menus/{id_menu}", headers=jefe).json()["estado"] == "pendiente"


def test_invalid_review_result(client, jefe):
    id_menu = menu_manual_en_estado(client, jefe, "resultado inválido", estado="pendiente")
    respuesta = revisar(client, jefe, id_menu, "tal vez")
    assert respuesta.status_code == 422
    assert respuesta.json()["codigo"] == "DATOS_INVALIDOS"


def test_only_the_jefe_reviews_menus(client, jefe, otro_nutricionista, paciente):
    id_menu = menu_manual_en_estado(client, jefe, "revisa el jefe", estado="pendiente")
    for headers in (otro_nutricionista, paciente):
        respuesta = revisar(client, headers, id_menu, "aprobado")
        assert respuesta.status_code == 403
        assert respuesta.json()["codigo"] == "SIN_PERMISO"
    assert client.get(f"/api/v1/menus/{id_menu}", headers=jefe).json()["estado"] == "pendiente"


@pytest.mark.parametrize("estado", ["borrador", "aprobado", "rechazado"])
def test_only_pending_menus_are_reviewed(client, jefe, estado):
    id_menu = menu_manual_en_estado(client, jefe, f"no pendiente {estado}", estado=estado)
    respuesta = revisar(client, jefe, id_menu, "aprobado")
    assert respuesta.status_code == 409
    assert respuesta.json()["codigo"] == "MENU_NO_PENDIENTE"


def test_review_of_unknown_menu(client, jefe):
    respuesta = revisar(client, jefe, 9999, "aprobado")
    assert respuesta.status_code == 404
    assert respuesta.json()["codigo"] == "NO_ENCONTRADO"
