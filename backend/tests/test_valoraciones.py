"""Valoraciones nutricionales: creación por el nutricionista y consulta por paciente."""
import pytest

from tests.helpers import (
    ADMIN, ANA, BRUNO, ELENA, JEFE, RAIMUNDO, asignar, login, redis_falso, restore, snapshot, valorar,  # noqa: F401
)

ID_ANA = 6


@pytest.fixture(autouse=True)
def limpiar_datos_creados(redis_falso):
    foto = snapshot()
    yield
    restore(foto)


@pytest.fixture()
def asignacion_de_ana(client):
    return asignar(client, login(client, ELENA)).json()["id_menu_asignado"]


# ---------------------------------------------------------------- crear una valoración


def test_nutritionist_creates_an_ordinary_valuation(client, asignacion_de_ana):
    respuesta = valorar(client, login(client, ELENA), asignacion_de_ana)
    assert respuesta.status_code == 201, respuesta.text
    valoracion = respuesta.json()
    assert valoracion["tipo"] == "ordinaria"
    assert valoracion["id_nutricionista"] == 3
    assert valoracion["id_menu_asignado"] == asignacion_de_ana
    assert valoracion["puntuacion"] == 78
    assert valoracion["observaciones"] == "Buena adherencia."


def test_jefe_can_value_any_diet(client, asignacion_de_ana):
    respuesta = valorar(client, login(client, JEFE), asignacion_de_ana)
    assert respuesta.status_code == 201
    assert respuesta.json()["id_nutricionista"] == 2


def test_blank_observations_are_stored_as_null(client, asignacion_de_ana):
    respuesta = valorar(client, login(client, ELENA), asignacion_de_ana, observaciones="   ")
    assert respuesta.status_code == 201
    assert respuesta.json()["observaciones"] is None
    assert valorar(client, login(client, ELENA), asignacion_de_ana, observaciones=None).json()["observaciones"] is None


@pytest.mark.parametrize("puntuacion", [1, 100])
def test_score_limits_are_accepted(client, asignacion_de_ana, puntuacion):
    assert valorar(client, login(client, ELENA), asignacion_de_ana, puntuacion=puntuacion).status_code == 201


@pytest.mark.parametrize("puntuacion", [0, 101, -5, 78.5, "alta"])
def test_invalid_score_is_rejected(client, asignacion_de_ana, puntuacion):
    respuesta = valorar(client, login(client, ELENA), asignacion_de_ana, puntuacion=puntuacion)
    assert respuesta.status_code == 422
    assert respuesta.json()["codigo"] == "DATOS_INVALIDOS"
    assert "puntuacion" in respuesta.json()["campos"]


def test_valuation_needs_an_existing_assignment(client):
    respuesta = valorar(client, login(client, ELENA), 999999)
    assert respuesta.status_code == 404
    assert respuesta.json()["codigo"] == "NO_ENCONTRADO"


def test_only_nutritionists_create_valuations(client, asignacion_de_ana):
    assert client.post("/api/v1/valoraciones", json={"id_menu_asignado": 1, "puntuacion": 50}).status_code == 401
    for correo in (ANA, ADMIN):
        respuesta = valorar(client, login(client, correo), asignacion_de_ana)
        assert respuesta.status_code == 403, correo
        assert respuesta.json()["codigo"] == "SIN_PERMISO"


def test_nutritionist_must_attend_the_diet_of_the_assignment(client, asignacion_de_ana):
    respuesta = valorar(client, login(client, RAIMUNDO), asignacion_de_ana)  # Raimundo atiende las dietas 2 y 3
    assert respuesta.status_code == 403
    assert respuesta.json()["codigo"] == "NUTRICIONISTA_NO_AUTORIZADO"


# ---------------------------------------------------------------- valoraciones de un paciente


def test_patient_lists_own_valuations_newest_first(client):
    respuesta = client.get(f"/api/v1/pacientes/{ID_ANA}/valoraciones", headers=login(client, ANA))
    assert respuesta.status_code == 200
    valoraciones = respuesta.json()
    # El seed da a Ana 3 valoraciones ordinarias y 1 revalorización.
    assert len(valoraciones) == 4
    fechas = [v["fecha"] for v in valoraciones]
    assert fechas == sorted(fechas, reverse=True)
    assert valoraciones[0]["tipo"] == "revalorizacion"
    assert {v["tipo"] for v in valoraciones[1:]} == {"ordinaria"}
    primera = valoraciones[0]
    assert primera["paciente"] == {"id_usuario": ID_ANA, "nombre": "Ana Pérez"}
    assert primera["nutricionista"]["id_usuario"] == 3
    assert primera["menu"]["id_menu"] == 1
    assert primera["dieta"]["id_dieta"] == 1


def test_patient_valuations_filtered_by_diet(client):
    ana = login(client, ANA)
    assert len(client.get(f"/api/v1/pacientes/{ID_ANA}/valoraciones?id_dieta=1", headers=ana).json()) == 4
    assert client.get(f"/api/v1/pacientes/{ID_ANA}/valoraciones?id_dieta=2", headers=ana).json() == []


def test_recent_valuations_are_limited_to_ten(client, asignacion_de_ana):
    elena = login(client, ELENA)
    for puntuacion in range(60, 68):  # 8 nuevas + 4 del seed = 12
        assert valorar(client, elena, asignacion_de_ana, puntuacion=puntuacion).status_code == 201
    ana = login(client, ANA)
    todas = client.get(f"/api/v1/pacientes/{ID_ANA}/valoraciones", headers=ana).json()
    recientes = client.get(f"/api/v1/pacientes/{ID_ANA}/valoraciones?recientes=true", headers=ana).json()
    assert len(todas) == 12
    assert [v["id_valoracion"] for v in recientes] == [v["id_valoracion"] for v in todas[:10]]
    # Con filtro de dieta tampoco pasan de 10.
    filtradas = client.get(f"/api/v1/pacientes/{ID_ANA}/valoraciones?recientes=true&id_dieta=1", headers=ana).json()
    assert len(filtradas) == 10


def test_patient_valuations_access(client):
    assert client.get(f"/api/v1/pacientes/{ID_ANA}/valoraciones", headers=login(client, BRUNO)).status_code == 403
    assert client.get(f"/api/v1/pacientes/{ID_ANA}/valoraciones", headers=login(client, ADMIN)).status_code == 403
    assert client.get(f"/api/v1/pacientes/{ID_ANA}/valoraciones", headers=login(client, ELENA)).status_code == 200
    assert client.get(f"/api/v1/pacientes/{ID_ANA}/valoraciones").status_code == 401
    assert client.get("/api/v1/pacientes/9999/valoraciones", headers=login(client, ELENA)).status_code == 404


# ---------------------------------------------------------------- valoraciones que ve el nutricionista


def test_nutritionist_sees_only_valuations_of_the_diets_it_attends(client):
    respuesta = client.get("/api/v1/valoraciones", headers=login(client, ELENA))  # atiende las dietas 1 y 2
    assert respuesta.status_code == 200
    dietas = {v["dieta"]["id_dieta"] for v in respuesta.json()}
    assert dietas == {1, 2}


def test_jefe_sees_all_valuations(client):
    dietas = {v["dieta"]["id_dieta"] for v in client.get("/api/v1/valoraciones", headers=login(client, JEFE)).json()}
    assert dietas == {1, 2, 3, 4}


def test_valuations_can_be_filtered_by_patient_and_diet(client):
    elena = login(client, ELENA)
    de_ana = client.get(f"/api/v1/valoraciones?id_paciente={ID_ANA}", headers=elena).json()
    assert len(de_ana) == 4
    assert {v["paciente"]["id_usuario"] for v in de_ana} == {ID_ANA}
    dieta_2 = client.get("/api/v1/valoraciones?id_dieta=2", headers=elena).json()
    assert dieta_2 and {v["dieta"]["id_dieta"] for v in dieta_2} == {2}


def test_valuations_of_a_diet_the_nutritionist_does_not_attend(client):
    respuesta = client.get("/api/v1/valoraciones?id_dieta=3", headers=login(client, ELENA))
    assert respuesta.status_code == 403
    assert respuesta.json()["codigo"] == "NUTRICIONISTA_NO_AUTORIZADO"
    assert client.get("/api/v1/valoraciones?id_dieta=99", headers=login(client, ELENA)).status_code == 404


def test_patients_cannot_list_all_valuations(client):
    assert client.get("/api/v1/valoraciones", headers=login(client, ANA)).status_code == 403
    assert client.get("/api/v1/valoraciones").status_code == 401
