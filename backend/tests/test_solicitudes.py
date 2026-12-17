"""Solicitudes: revalorización del paciente y peticiones entre nutricionistas."""
import pytest
from sqlalchemy import text

from app.core.postgres import engine
from tests.helpers import (
    ADMIN, ANA, BRUNO, ELENA, JEFE, RAIMUNDO, SOFIA, asignar, login, redis_falso, restore, rows, scalar,  # noqa: F401
    snapshot,
)

ID_BRUNO = 7
ID_ELENA = 3
ID_RAIMUNDO = 4
ID_SOFIA = 5


@pytest.fixture(autouse=True)
def limpiar_datos_creados(redis_falso):
    foto = snapshot()
    yield
    restore(foto)


def pedir_revalorizacion(client, headers, id_destinatario=ID_ELENA, descripcion="No estoy de acuerdo."):
    return client.post(
        "/api/v1/solicitudes/revalorizacion",
        json={"id_destinatario": id_destinatario, "descripcion": descripcion},
        headers=headers,
    )


def pedir_a_nutricionista(client, headers, id_destinatario=ID_RAIMUNDO, tipo="menu", descripcion="Necesito un menú."):
    return client.post(
        "/api/v1/solicitudes/nutricionista",
        json={"id_destinatario": id_destinatario, "tipo": tipo, "descripcion": descripcion},
        headers=headers,
    )


def atender(client, headers, id_solicitud, cuerpo=None):
    return client.post(f"/api/v1/solicitudes/{id_solicitud}/atender", json=cuerpo, headers=headers) if cuerpo is not None \
        else client.post(f"/api/v1/solicitudes/{id_solicitud}/atender", headers=headers)


# ---------------------------------------------------------------- solicitud de revalorización


def test_patient_requests_a_revaluation(client):
    respuesta = pedir_revalorizacion(client, login(client, BRUNO))
    assert respuesta.status_code == 201, respuesta.text
    solicitud = respuesta.json()
    assert solicitud["tipo"] == "revalorizacion"
    assert solicitud["subtipo"] is None
    assert solicitud["estado"] == "pendiente"
    assert solicitud["remitente"] == {"id_usuario": ID_BRUNO, "nombre": "Bruno Díaz"}
    assert solicitud["destinatario"]["id_usuario"] == ID_ELENA
    assert solicitud["descripcion"] == "No estoy de acuerdo."
    assert solicitud["id_valoracion"] is None


def test_two_pending_revaluations_to_the_same_nutritionist_are_rejected(client):
    bruno = login(client, BRUNO)
    assert pedir_revalorizacion(client, bruno).status_code == 201
    repetida = pedir_revalorizacion(client, bruno)
    assert repetida.status_code == 409
    assert repetida.json()["codigo"] == "REVALORIZACION_DUPLICADA"
    # A otro nutricionista sí puede pedirla.
    assert pedir_revalorizacion(client, bruno, id_destinatario=ID_SOFIA).status_code == 201


def test_a_new_revaluation_is_allowed_once_the_previous_one_is_attended(client):
    bruno, elena = login(client, BRUNO), login(client, ELENA)
    id_asignacion = asignar(client, elena, id_paciente=ID_BRUNO).json()["id_menu_asignado"]
    primera = pedir_revalorizacion(client, bruno).json()
    cuerpo = {"id_menu_asignado": id_asignacion, "puntuacion": 70}
    assert atender(client, elena, primera["id_solicitud"], cuerpo).status_code == 200
    assert pedir_revalorizacion(client, bruno).status_code == 201


def test_revaluation_request_validation(client):
    bruno = login(client, BRUNO)
    for descripcion in ("", "   "):
        respuesta = pedir_revalorizacion(client, bruno, descripcion=descripcion)
        assert respuesta.status_code == 422
        assert "descripcion" in respuesta.json()["campos"]
    assert pedir_revalorizacion(client, bruno, descripcion="x" * 2001).status_code == 422
    # El destinatario debe ser un nutricionista (el 6 es un paciente; el 9999 no existe).
    for destinatario in (6, 9999):
        respuesta = pedir_revalorizacion(client, bruno, id_destinatario=destinatario)
        assert respuesta.status_code == 422
        assert "id_destinatario" in respuesta.json()["campos"]


def test_only_patients_request_revaluations(client):
    assert client.post("/api/v1/solicitudes/revalorizacion", json={}).status_code == 401
    for correo in (ELENA, JEFE, ADMIN):
        assert pedir_revalorizacion(client, login(client, correo)).status_code == 403, correo


# ---------------------------------------------------------------- solicitud entre nutricionistas


def test_nutritionist_asks_another_nutritionist(client):
    respuesta = pedir_a_nutricionista(client, login(client, ELENA), tipo="alimento", descripcion="Falta un alimento.")
    assert respuesta.status_code == 201, respuesta.text
    solicitud = respuesta.json()
    assert solicitud["tipo"] == "nutricionista"
    assert solicitud["subtipo"] == "alimento"
    assert solicitud["estado"] == "pendiente"
    assert solicitud["remitente"]["id_usuario"] == ID_ELENA
    assert solicitud["destinatario"]["id_usuario"] == ID_RAIMUNDO


def test_a_nutritionist_can_ask_the_jefe(client):
    assert pedir_a_nutricionista(client, login(client, ELENA), id_destinatario=2).status_code == 201


def test_nutritionist_request_validation(client):
    elena = login(client, ELENA)
    # No puede pedirse algo a sí mismo ni a quien no es nutricionista.
    for destinatario in (ID_ELENA, 6, 9999):
        respuesta = pedir_a_nutricionista(client, elena, id_destinatario=destinatario)
        assert respuesta.status_code == 422, destinatario
        assert "id_destinatario" in respuesta.json()["campos"]
    assert pedir_a_nutricionista(client, elena, tipo="receta").status_code == 422
    assert pedir_a_nutricionista(client, elena, descripcion="  ").status_code == 422


def test_only_nutritionists_send_nutritionist_requests(client):
    assert client.post("/api/v1/solicitudes/nutricionista", json={}).status_code == 401
    for correo in (ANA, ADMIN):
        assert pedir_a_nutricionista(client, login(client, correo)).status_code == 403, correo


# ---------------------------------------------------------------- listado


def test_requests_are_listed_for_sender_and_recipient_only(client):
    bruno, elena, sofia = login(client, BRUNO), login(client, ELENA), login(client, SOFIA)
    nueva = pedir_revalorizacion(client, bruno).json()["id_solicitud"]

    def ids(headers, consulta=""):
        respuesta = client.get(f"/api/v1/solicitudes{consulta}", headers=headers)
        assert respuesta.status_code == 200, respuesta.text
        return [s["id_solicitud"] for s in respuesta.json()]

    assert nueva in ids(bruno)  # la envió
    assert nueva in ids(elena)  # la recibió
    assert nueva not in ids(sofia)  # una tercera persona no la ve
    assert nueva in ids(elena, "?recibidas=true")
    assert nueva not in ids(bruno, "?recibidas=true")
    assert nueva in ids(elena, "?tipo=revalorizacion&estado=pendiente")
    assert nueva not in ids(elena, "?tipo=nutricionista")
    assert nueva not in ids(elena, "?estado=atendida")
    assert ids(elena)[0] == nueva  # la más reciente va primero


def test_admin_can_list_all_requests(client):
    nueva = pedir_revalorizacion(client, login(client, BRUNO)).json()["id_solicitud"]

    respuesta = client.get("/api/v1/solicitudes", headers=login(client, ADMIN))
    assert respuesta.status_code == 200, respuesta.text
    assert nueva in [solicitud["id_solicitud"] for solicitud in respuesta.json()]


def test_seed_requests_are_visible_to_their_users(client):
    # Solicitud 4 del seed: Elena (3) pide un menú al jefe (2).
    del_jefe = client.get("/api/v1/solicitudes?recibidas=true&tipo=nutricionista", headers=login(client, JEFE)).json()
    solicitud = next(s for s in del_jefe if s["id_solicitud"] == 4)
    assert solicitud["subtipo"] == "menu"
    assert solicitud["remitente"]["id_usuario"] == ID_ELENA


def test_seeded_revaluations_with_a_link_are_attended():
    pending_linked_requests = scalar(
        """
        SELECT COUNT(*)
        FROM solicitud s
        JOIN origina o ON o.id_solicitud = s.id_solicitud
        WHERE s.estado = 'pendiente'
        """
    )
    assert pending_linked_requests == 0


def test_list_requests_validates_filters_and_token(client):
    elena = login(client, ELENA)
    assert client.get("/api/v1/solicitudes?estado=cerrada", headers=elena).status_code == 422
    assert client.get("/api/v1/solicitudes?tipo=otra", headers=elena).status_code == 422
    assert client.get("/api/v1/solicitudes").status_code == 401


# ---------------------------------------------------------------- atender una solicitud


def test_attending_a_nutritionist_request_marks_it_attended(client):
    id_solicitud = pedir_a_nutricionista(client, login(client, ELENA)).json()["id_solicitud"]
    raimundo = login(client, RAIMUNDO)
    respuesta = atender(client, raimundo, id_solicitud)
    assert respuesta.status_code == 200, respuesta.text
    assert respuesta.json()["solicitud"]["estado"] == "atendida"
    assert respuesta.json()["valoracion"] is None
    # También se acepta un cuerpo vacío, pero ya no se puede atender dos veces.
    repetida = atender(client, raimundo, id_solicitud, {})
    assert repetida.status_code == 409
    assert repetida.json()["codigo"] == "SOLICITUD_YA_ATENDIDA"


def test_only_the_recipient_attends_a_request(client):
    id_solicitud = pedir_a_nutricionista(client, login(client, ELENA)).json()["id_solicitud"]
    for correo in (ELENA, SOFIA, JEFE):  # ni quien la envió, ni otros nutricionistas, ni el jefe
        respuesta = atender(client, login(client, correo), id_solicitud)
        assert respuesta.status_code == 403, correo
        assert respuesta.json()["codigo"] == "SIN_PERMISO"
    assert atender(client, login(client, ANA), id_solicitud).status_code == 403
    assert atender(client, login(client, RAIMUNDO), 999999).status_code == 404
    assert client.post(f"/api/v1/solicitudes/{id_solicitud}/atender").status_code == 401
    assert scalar("SELECT estado FROM solicitud WHERE id_solicitud = :id", id=id_solicitud) == "pendiente"


def test_attending_a_revaluation_creates_the_valuation_and_links_it(client):
    bruno, elena = login(client, BRUNO), login(client, ELENA)
    id_asignacion = asignar(client, elena, id_paciente=ID_BRUNO).json()["id_menu_asignado"]
    id_solicitud = pedir_revalorizacion(client, bruno).json()["id_solicitud"]

    respuesta = atender(
        client, elena, id_solicitud,
        {"id_menu_asignado": id_asignacion, "puntuacion": 82, "observaciones": "Mejora clara."},
    )
    assert respuesta.status_code == 200, respuesta.text
    cuerpo = respuesta.json()
    valoracion = cuerpo["valoracion"]
    assert valoracion["tipo"] == "revalorizacion"
    assert valoracion["puntuacion"] == 82
    assert valoracion["id_nutricionista"] == ID_ELENA
    assert valoracion["id_menu_asignado"] == id_asignacion
    assert cuerpo["solicitud"]["estado"] == "atendida"
    assert cuerpo["solicitud"]["id_valoracion"] == valoracion["id_valoracion"]
    assert rows("SELECT id_valoracion FROM origina WHERE id_solicitud = :id", id=id_solicitud) == [
        {"id_valoracion": valoracion["id_valoracion"]}
    ]
    # La valoración aparece en las del paciente.
    del_paciente = client.get(f"/api/v1/pacientes/{ID_BRUNO}/valoraciones", headers=bruno).json()
    assert del_paciente[0]["id_valoracion"] == valoracion["id_valoracion"]
    assert del_paciente[0]["tipo"] == "revalorizacion"


def test_attending_pending_request_with_existing_valuation_repairs_its_state(client):
    bruno, elena = login(client, BRUNO), login(client, ELENA)
    assignment_id = asignar(client, elena, id_paciente=ID_BRUNO).json()["id_menu_asignado"]
    request_id = pedir_revalorizacion(client, bruno).json()["id_solicitud"]
    body = {"id_menu_asignado": assignment_id, "puntuacion": 82}
    first = atender(client, elena, request_id, body)
    assert first.status_code == 200, first.text
    valuation_id = first.json()["valoracion"]["id_valoracion"]

    with engine.connect() as connection:
        connection.execute(
            text("UPDATE solicitud SET estado = 'pendiente' WHERE id_solicitud = :id"),
            {"id": request_id},
        )
        connection.commit()

    recovered = atender(client, elena, request_id, body)
    assert recovered.status_code == 200, recovered.text
    assert recovered.json()["solicitud"]["estado"] == "atendida"
    assert recovered.json()["valoracion"]["id_valoracion"] == valuation_id
    assert scalar("SELECT COUNT(*) FROM origina WHERE id_solicitud = :id", id=request_id) == 1


def test_attending_a_revaluation_requires_assignment_and_score(client):
    id_solicitud = pedir_revalorizacion(client, login(client, BRUNO)).json()["id_solicitud"]
    elena = login(client, ELENA)
    respuesta = atender(client, elena, id_solicitud)
    assert respuesta.status_code == 422
    assert respuesta.json()["codigo"] == "DATOS_INVALIDOS"
    assert set(respuesta.json()["campos"]) == {"id_menu_asignado", "puntuacion"}
    # Nada cambió: sigue pendiente y sin valoración.
    assert scalar("SELECT estado FROM solicitud WHERE id_solicitud = :id", id=id_solicitud) == "pendiente"
    assert scalar("SELECT COUNT(*) FROM origina WHERE id_solicitud = :id", id=id_solicitud) == 0


@pytest.mark.parametrize("puntuacion", [0, 101])
def test_revaluation_score_must_be_between_1_and_100(client, puntuacion):
    elena = login(client, ELENA)
    id_asignacion = asignar(client, elena, id_paciente=ID_BRUNO).json()["id_menu_asignado"]
    id_solicitud = pedir_revalorizacion(client, login(client, BRUNO)).json()["id_solicitud"]
    respuesta = atender(client, elena, id_solicitud, {"id_menu_asignado": id_asignacion, "puntuacion": puntuacion})
    assert respuesta.status_code == 422
    assert "puntuacion" in respuesta.json()["campos"]


def test_revaluation_must_be_about_an_assignment_of_the_requesting_patient(client):
    elena = login(client, ELENA)
    de_ana = asignar(client, elena).json()["id_menu_asignado"]  # asignación de Ana, no de Bruno
    id_solicitud = pedir_revalorizacion(client, login(client, BRUNO)).json()["id_solicitud"]
    for id_asignacion in (de_ana, 999999):
        respuesta = atender(client, elena, id_solicitud, {"id_menu_asignado": id_asignacion, "puntuacion": 60})
        assert respuesta.status_code == 422
        assert "id_menu_asignado" in respuesta.json()["campos"]
    assert scalar("SELECT estado FROM solicitud WHERE id_solicitud = :id", id=id_solicitud) == "pendiente"


def test_revaluation_nutritionist_must_attend_the_diet(client):
    id_asignacion = asignar(client, login(client, ELENA), id_paciente=ID_BRUNO).json()["id_menu_asignado"]
    id_solicitud = pedir_revalorizacion(client, login(client, BRUNO), id_destinatario=ID_RAIMUNDO).json()["id_solicitud"]
    # Raimundo atiende las dietas 2 y 3; la asignación es de la dieta 1.
    respuesta = atender(
        client, login(client, RAIMUNDO), id_solicitud, {"id_menu_asignado": id_asignacion, "puntuacion": 60}
    )
    assert respuesta.status_code == 403
    assert respuesta.json()["codigo"] == "NUTRICIONISTA_NO_AUTORIZADO"
    assert scalar("SELECT estado FROM solicitud WHERE id_solicitud = :id", id=id_solicitud) == "pendiente"
