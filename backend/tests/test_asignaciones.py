"""Asignación de menús a pacientes y registro de consumos."""
import pytest

from tests.helpers import (
    ADMIN, ANA, BRUNO, ELENA, FECHA_PRUEBA, JEFE, KARINA, RAIMUNDO, asignar, login, restore, scalar, snapshot,
)

ID_ANA = 6
ID_BRUNO = 7
ID_DANIEL = 9
MENU_APROBADO_DIETA_1 = 1  # Hipocalórico - Semana 1 (alimentos 1, 2, 5, 12, 6, 14, 15, 19)
FECHA = FECHA_PRUEBA.isoformat()


@pytest.fixture(autouse=True)
def limpiar_datos_creados():
    foto = snapshot()
    yield
    restore(foto)


# ---------------------------------------------------------------- asignar un menú


def test_assign_menu_ok(client):
    elena = login(client, ELENA)
    respuesta = asignar(client, elena)
    assert respuesta.status_code == 201, respuesta.text
    asignacion = respuesta.json()
    assert asignacion["id_menu"] == MENU_APROBADO_DIETA_1
    assert asignacion["id_paciente"] == ID_ANA
    assert asignacion["id_nutricionista"] == 3
    assert asignacion["fecha_asignacion"] == FECHA


def test_assign_defaults_to_today(client):
    respuesta = asignar(client, login(client, ELENA), fecha=None)
    assert respuesta.status_code == 201, respuesta.text
    assert respuesta.json()["fecha_asignacion"] == str(scalar("SELECT CURRENT_DATE"))


def test_jefe_can_assign_any_diet(client):
    respuesta = asignar(client, login(client, JEFE))
    assert respuesta.status_code == 201, respuesta.text
    assert respuesta.json()["id_nutricionista"] == 2


def test_assign_requires_token_and_nutritionist_role(client):
    assert client.post("/api/v1/asignaciones", json={"id_menu": 1, "id_paciente": ID_ANA}).status_code == 401
    for correo in (ANA, ADMIN):
        respuesta = asignar(client, login(client, correo))
        assert respuesta.status_code == 403
        assert respuesta.json()["codigo"] == "SIN_PERMISO"


def test_assign_duplicate_same_day_is_rejected(client):
    elena = login(client, ELENA)
    assert asignar(client, elena).status_code == 201
    respuesta = asignar(client, elena)
    assert respuesta.status_code == 409
    assert respuesta.json()["codigo"] == "ASIGNACION_DUPLICADA"
    # El mismo menú otro día sí se puede asignar.
    assert asignar(client, elena, fecha="2030-06-02").status_code == 201


@pytest.mark.parametrize("id_menu", [6, 8])  # 6: pendiente, 8: borrador
def test_assign_only_approved_menus(client, id_menu):
    respuesta = asignar(client, login(client, RAIMUNDO), id_paciente=ID_DANIEL, id_menu=id_menu)
    assert respuesta.status_code == 409
    assert respuesta.json()["codigo"] == "MENU_NO_APROBADO"


def test_assign_only_to_patients_enrolled_in_the_diet(client):
    # Daniel (9) está en la dieta 2; el menú 1 es de la dieta 1.
    respuesta = asignar(client, login(client, JEFE), id_paciente=ID_DANIEL)
    assert respuesta.status_code == 409
    assert respuesta.json()["codigo"] == "PACIENTE_NO_INSCRITO"


def test_assign_to_pending_patient_is_rejected(client):
    respuesta = asignar(client, login(client, JEFE), id_paciente=16)
    assert respuesta.status_code == 409
    assert respuesta.json()["codigo"] == "PACIENTE_PENDIENTE"


def test_assign_requires_the_nutritionist_to_attend_the_diet(client):
    # Raimundo atiende las dietas 2 y 3, no la 1.
    respuesta = asignar(client, login(client, RAIMUNDO))
    assert respuesta.status_code == 403
    assert respuesta.json()["codigo"] == "NUTRICIONISTA_NO_AUTORIZADO"


def test_assign_unknown_menu_or_patient(client):
    elena = login(client, ELENA)
    assert asignar(client, elena, id_menu=9999).status_code == 404
    desconocido = asignar(client, elena, id_paciente=9999)
    assert desconocido.status_code == 404
    assert desconocido.json()["codigo"] == "NO_ENCONTRADO"
    # Un nutricionista no es un paciente.
    assert asignar(client, elena, id_paciente=3).status_code == 404


def test_assign_invalid_body(client):
    respuesta = client.post("/api/v1/asignaciones", json={"id_menu": 1}, headers=login(client, ELENA))
    assert respuesta.status_code == 422
    assert respuesta.json()["codigo"] == "DATOS_INVALIDOS"
    assert "id_paciente" in respuesta.json()["campos"]


# ---------------------------------------------------------------- consultar asignaciones


def test_patient_lists_own_assignments_newest_first(client):
    ana = login(client, ANA)
    respuesta = client.get(f"/api/v1/pacientes/{ID_ANA}/asignaciones", headers=ana)
    assert respuesta.status_code == 200
    asignaciones = respuesta.json()
    # El seed asigna a Ana los 3 menús aprobados de la dieta 1 en dos fechas.
    assert len(asignaciones) == 6
    fechas = [a["fecha_asignacion"] for a in asignaciones]
    assert fechas == sorted(fechas, reverse=True)
    primera = asignaciones[0]
    assert primera["dieta"] == {"id_dieta": 1, "nombre_dieta": "Hipocalórica", "programa": "Control de peso"}
    assert primera["menu"]["estado"] == "aprobado"


def test_list_assignments_filtered_by_diet(client):
    ana = login(client, ANA)
    assert len(client.get(f"/api/v1/pacientes/{ID_ANA}/asignaciones?id_dieta=1", headers=ana).json()) == 6
    assert client.get(f"/api/v1/pacientes/{ID_ANA}/asignaciones?id_dieta=2", headers=ana).json() == []


def test_new_assignment_appears_first_in_the_list(client):
    nueva = asignar(client, login(client, ELENA)).json()
    lista = client.get(f"/api/v1/pacientes/{ID_ANA}/asignaciones", headers=login(client, ANA)).json()
    assert lista[0]["id_menu_asignado"] == nueva["id_menu_asignado"]


def test_assignments_are_private_to_each_patient(client):
    bruno = login(client, BRUNO)
    assert client.get(f"/api/v1/pacientes/{ID_ANA}/asignaciones", headers=bruno).status_code == 403
    assert client.get(f"/api/v1/pacientes/{ID_ANA}/consumos", headers=bruno).status_code == 403
    # Los nutricionistas consultan a cualquier paciente; el administrador no accede a datos clínicos.
    assert client.get(f"/api/v1/pacientes/{ID_ANA}/asignaciones", headers=login(client, ELENA)).status_code == 200
    assert client.get(f"/api/v1/pacientes/{ID_ANA}/asignaciones", headers=login(client, ADMIN)).status_code == 403
    assert client.get(f"/api/v1/pacientes/{ID_ANA}/asignaciones").status_code == 401


def test_list_assignments_of_unknown_patient(client):
    respuesta = client.get("/api/v1/pacientes/9999/asignaciones", headers=login(client, ELENA))
    assert respuesta.status_code == 404
    # Un nutricionista tampoco es un paciente.
    assert client.get("/api/v1/pacientes/3/asignaciones", headers=login(client, ELENA)).status_code == 404


def test_assignment_detail_has_menu_foods_and_consumptions(client):
    asignacion = asignar(client, login(client, ELENA)).json()
    detalle = client.get(f"/api/v1/asignaciones/{asignacion['id_menu_asignado']}", headers=login(client, ANA))
    assert detalle.status_code == 200
    cuerpo = detalle.json()
    assert cuerpo["menu"]["nombre_menu"] == "Hipocalórico - Semana 1"
    assert sorted(a["id_alimento"] for a in cuerpo["alimentos"]) == [1, 2, 5, 6, 12, 14, 15, 19]
    assert cuerpo["consumos"] == []


def test_assignment_detail_access(client):
    id_asignacion = asignar(client, login(client, ELENA)).json()["id_menu_asignado"]
    assert client.get(f"/api/v1/asignaciones/{id_asignacion}", headers=login(client, BRUNO)).status_code == 403
    assert client.get(f"/api/v1/asignaciones/{id_asignacion}", headers=login(client, ELENA)).status_code == 200
    assert client.get("/api/v1/asignaciones/999999", headers=login(client, ELENA)).status_code == 404


# ---------------------------------------------------------------- consumos


def consumir(client, headers, id_asignacion, id_alimento=5, resultado="aceptado", fecha_hora=f"{FECHA}T13:00:00"):
    cuerpo = {"id_alimento": id_alimento, "resultado": resultado}
    if fecha_hora is not None:
        cuerpo["fecha_hora"] = fecha_hora
    return client.post(f"/api/v1/asignaciones/{id_asignacion}/consumos", json=cuerpo, headers=headers)


@pytest.fixture()
def asignacion_de_ana(client):
    return asignar(client, login(client, ELENA)).json()["id_menu_asignado"]


def test_patient_registers_consumption(client, asignacion_de_ana):
    ana = login(client, ANA)
    respuesta = consumir(client, ana, asignacion_de_ana)
    assert respuesta.status_code == 201, respuesta.text
    consumo = respuesta.json()
    assert consumo["id_alimento"] == 5
    assert consumo["resultado"] == "aceptado"
    assert consumo["fecha_hora"] == f"{FECHA}T13:00:00"

    detalle = client.get(f"/api/v1/asignaciones/{asignacion_de_ana}", headers=ana).json()
    assert [c["id_consumo"] for c in detalle["consumos"]] == [consumo["id_consumo"]]

    historial = client.get(f"/api/v1/pacientes/{ID_ANA}/consumos", headers=ana).json()
    assert historial[0]["id_consumo"] == consumo["id_consumo"]  # el más reciente va primero
    assert historial[0]["alimento"] == {
        "id_alimento": 5, "nombre_alimento": "Pechuga de pollo a la plancha", "nivel_calorico": "bajo",
    }
    assert historial[0]["menu"] == {"id_menu": 1, "nombre_menu": "Hipocalórico - Semana 1"}
    fechas = [c["fecha_hora"] for c in historial]
    assert fechas == sorted(fechas, reverse=True)


def test_same_food_can_be_registered_at_another_time_but_not_twice_at_the_same_time(client, asignacion_de_ana):
    ana = login(client, ANA)
    assert consumir(client, ana, asignacion_de_ana).status_code == 201
    repetido = consumir(client, ana, asignacion_de_ana)
    assert repetido.status_code == 409
    assert repetido.json()["codigo"] == "CONSUMO_DUPLICADO"
    assert consumir(client, ana, asignacion_de_ana, fecha_hora=f"{FECHA}T20:00:00").status_code == 201


def test_consumption_defaults_to_now(client):
    ana = login(client, ANA)
    id_asignacion = asignar(client, login(client, ELENA), fecha=None).json()["id_menu_asignado"]
    respuesta = consumir(client, ana, id_asignacion, fecha_hora=None)
    assert respuesta.status_code == 201, respuesta.text
    assert respuesta.json()["fecha_hora"][:10] == str(scalar("SELECT CURRENT_DATE"))


def test_consumption_with_time_zone_is_stored_without_it(client, asignacion_de_ana):
    respuesta = consumir(client, login(client, ANA), asignacion_de_ana, fecha_hora=f"{FECHA}T13:00:00Z")
    assert respuesta.status_code == 201, respuesta.text
    assert respuesta.json()["fecha_hora"] == f"{FECHA}T13:00:00"


def test_consumed_food_must_belong_to_the_menu(client, asignacion_de_ana):
    respuesta = consumir(client, login(client, ANA), asignacion_de_ana, id_alimento=16)  # el flan no está en el menú 1
    assert respuesta.status_code == 409
    assert respuesta.json()["codigo"] == "ALIMENTO_NO_EN_MENU"


def test_consumption_cannot_be_before_the_assignment_date(client, asignacion_de_ana):
    respuesta = consumir(client, login(client, ANA), asignacion_de_ana, fecha_hora="2030-05-31T23:59:00")
    assert respuesta.status_code == 422
    assert respuesta.json()["codigo"] == "DATOS_INVALIDOS"
    assert "fecha_hora" in respuesta.json()["campos"]


def test_consumption_invalid_result(client, asignacion_de_ana):
    respuesta = consumir(client, login(client, ANA), asignacion_de_ana, resultado="parcial")
    assert respuesta.status_code == 422
    assert "resultado" in respuesta.json()["campos"]


def test_only_the_owner_patient_registers_consumptions(client, asignacion_de_ana):
    for correo in (BRUNO, ELENA, JEFE, ADMIN):
        respuesta = consumir(client, login(client, correo), asignacion_de_ana)
        assert respuesta.status_code == 403, correo
    assert consumir(client, login(client, ANA), 999999).status_code == 404
    assert client.post(f"/api/v1/asignaciones/{asignacion_de_ana}/consumos", json={}).status_code == 401


def test_pending_patient_cannot_log_in_so_cannot_consume(client):
    respuesta = client.post("/api/v1/auth/login", json={"identificador": KARINA, "contrasena": "Menus2026!"})
    assert respuesta.status_code in (401, 403)
