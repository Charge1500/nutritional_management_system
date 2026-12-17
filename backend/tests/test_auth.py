from sqlalchemy import text

from app.core.postgres import engine
from tests.conftest import PASSWORD, _login


def test_health(client):
    assert client.get("/health").json() == {"estado": "ok"}


def test_login_ok_y_no_expone_contrasena(client):
    r = client.post("/api/v1/auth/login", json={"identificador": "alberto.cabrera@menus.local", "contrasena": PASSWORD})
    assert r.status_code == 200
    cuerpo = r.json()
    assert cuerpo["usuario"]["rol"] == "jefe"
    assert "contrasena" not in cuerpo["usuario"]


def test_login_por_id(client):
    r = client.post("/api/v1/auth/login", json={"identificador": "1", "contrasena": PASSWORD})
    assert r.status_code == 200 and r.json()["usuario"]["rol"] == "admin"


def test_login_clave_incorrecta(client):
    r = client.post("/api/v1/auth/login", json={"identificador": "1", "contrasena": "mala"})
    assert r.status_code == 401 and r.json()["codigo"] == "CREDENCIALES_INVALIDAS"


def test_login_is_limited_after_five_failed_attempts(client):
    payload = {"identificador": "alberto.cabrera@menus.local", "contrasena": "incorrecta"}
    for _ in range(5):
        response = client.post("/api/v1/auth/login", json=payload)
        assert response.status_code == 401

    limited = client.post("/api/v1/auth/login", json=payload)
    assert limited.status_code == 429
    assert limited.json()["codigo"] == "LIMITE_LOGIN"


def test_successful_login_clears_failed_attempts(client):
    identifier = "alberto.cabrera@menus.local"
    for _ in range(4):
        assert client.post(
            "/api/v1/auth/login",
            json={"identificador": identifier, "contrasena": "incorrecta"},
        ).status_code == 401

    assert client.post(
        "/api/v1/auth/login",
        json={"identificador": identifier, "contrasena": PASSWORD},
    ).status_code == 200
    for _ in range(5):
        response = client.post(
            "/api/v1/auth/login",
            json={"identificador": identifier, "contrasena": "incorrecta"},
        )
        assert response.status_code == 401


def test_login_paciente_pendiente(client):
    r = client.post("/api/v1/auth/login", json={"identificador": "16", "contrasena": PASSWORD})
    assert r.status_code == 403 and r.json()["codigo"] == "CUENTA_PENDIENTE"


def test_me_sin_token(client):
    r = client.get("/api/v1/auth/me")
    assert r.status_code == 401 and r.json()["codigo"] == "NO_AUTENTICADO"


def test_me_con_token(client, paciente):
    r = client.get("/api/v1/auth/me", headers=paciente)
    assert r.status_code == 200 and r.json()["rol"] == "paciente"


def test_activar_cuenta_pendiente(client):
    admin = _login(client, "marta.quesada@menus.local")
    with engine.connect() as c:
        original_email = c.execute(text("SELECT email FROM usuario WHERE id_usuario = 16")).scalar_one()
    r = client.post(
        "/api/v1/pacientes/16/activar",
        json={"email": "test.activar@menus.local", "contrasena": "Nueva123"},
        headers=admin,
    )
    try:
        assert r.status_code == 200 and r.json()["estado_cuenta"] == "activa"
        # una segunda activación ya no procede
        r2 = client.post(
            "/api/v1/pacientes/16/activar",
            json={"email": "otro@menus.local", "contrasena": "Nueva123"},
            headers=admin,
        )
        assert r2.status_code == 409 and r2.json()["codigo"] == "CUENTA_NO_PENDIENTE"
    finally:  # dejar la base como estaba
        with engine.connect() as c:
            c.execute(text("UPDATE usuario SET email = :email WHERE id_usuario = 16"), {"email": original_email})
            c.execute(text("UPDATE usuario SET contrasena = NULL WHERE id_usuario = 16"))
            c.execute(text("UPDATE paciente SET estado_cuenta = 'pendiente' WHERE id_usuario = 16"))
            c.commit()


def test_activation_uses_admin_patient_route_only(client, paciente, jefe):
    body = {"email": "test.activar@menus.local", "contrasena": "Nueva123"}
    assert client.post("/api/v1/pacientes/16/activar", json=body).status_code == 401
    assert client.post("/api/v1/pacientes/16/activar", json=body, headers=jefe).status_code == 403
    assert client.post("/api/v1/auth/activar", json={"id_usuario": 16, **body}).status_code == 404
