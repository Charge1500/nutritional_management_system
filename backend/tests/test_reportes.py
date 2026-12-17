from tests.helpers import ADMIN, login


def test_list_reviewers_requires_report_access(client, paciente):
    assert client.get("/api/v1/revisores").status_code == 401
    assert client.get("/api/v1/revisores", headers=paciente).status_code == 403


def test_list_reviewers_returns_only_authorized_reviewers(client, jefe):
    response = client.get("/api/v1/revisores", headers=jefe)

    assert response.status_code == 200, response.text
    assert response.json() == [
        {
            "id_usuario": 2,
            "nombre": "Dr. Alberto Cabrera",
            "especialidad": "Nutrición clínica",
        }
    ]


def test_report_one_and_three_routes_are_mounted(client, jefe):
    automatic_menus = client.get(
        "/api/v1/reportes/menus-automaticos",
        params={"id_dieta": 1},
        headers=jefe,
    )
    validated_menus = client.get(
        "/api/v1/reportes/menus-validados",
        params={"id_revisor": 2},
        headers=jefe,
    )

    assert automatic_menus.status_code == 200, automatic_menus.text
    assert validated_menus.status_code == 200, validated_menus.text


def test_admin_can_access_read_only_reports(client):
    response = client.get(
        "/api/v1/reportes/menus-automaticos",
        params={"id_dieta": 1},
        headers=login(client, ADMIN),
    )
    assert response.status_code == 200, response.text
