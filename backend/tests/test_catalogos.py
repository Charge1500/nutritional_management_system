def test_list_groups_requires_token(client):
    assert client.get("/api/v1/grupos").status_code == 401


def test_list_groups(client, paciente):
    r = client.get("/api/v1/grupos", headers=paciente)
    assert r.status_code == 200 and len(r.json()) > 0
    assert "cantidad_alimentos" in r.json()[0]


def test_list_groups_filters_by_state(client, paciente):
    r = client.get("/api/v1/grupos?estado=guardado", headers=paciente)
    assert r.status_code == 200
    assert all(group["estado"] == "guardado" for group in r.json())


def test_invalid_state_filter(client, paciente):
    r = client.get("/api/v1/grupos?estado=xx", headers=paciente)
    assert r.status_code == 422 and r.json()["codigo"] == "DATOS_INVALIDOS"


def test_get_missing_group(client, paciente):
    r = client.get("/api/v1/grupos/99999", headers=paciente)
    assert r.status_code == 404 and r.json()["codigo"] == "NO_ENCONTRADO"


def test_create_group_only_boss(client, paciente):
    r = client.post("/api/v1/grupos", json={"nombre_grupo": "TEST x"}, headers=paciente)
    assert r.status_code == 403 and r.json()["codigo"] == "SIN_PERMISO"


def test_create_group_and_duplicate(client, jefe, limpiar_grupos_de_prueba):
    r = client.post("/api/v1/grupos", json={"nombre_grupo": "TEST lácteos"}, headers=jefe)
    assert r.status_code == 201 and r.json()["estado"] == "borrador"
    r2 = client.post("/api/v1/grupos", json={"nombre_grupo": "TEST lácteos"}, headers=jefe)
    assert r2.status_code == 409 and r2.json()["codigo"] == "GRUPO_DUPLICADO"


def test_create_group_invalid_data(client, jefe):
    r = client.post("/api/v1/grupos", json={"nombre_grupo": ""}, headers=jefe)
    assert r.status_code == 422 and "nombre_grupo" in r.json()["campos"]


def _create(client, headers, name, state="borrador"):
    r = client.post("/api/v1/grupos", json={"nombre_grupo": name, "estado": state}, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()


def test_update_group(client, jefe, limpiar_grupos_de_prueba):
    group = _create(client, jefe, "TEST editar")
    body = {"nombre_grupo": "TEST editado", "descripcion": "Nueva descripción", "estado": "guardado"}
    r = client.put(f"/api/v1/grupos/{group['id_grupo_nutricional']}", json=body, headers=jefe)
    assert r.status_code == 200
    assert r.json()["nombre_grupo"] == "TEST editado"
    assert r.json()["estado"] == "guardado"
    # el cambio quedó guardado
    r2 = client.get(f"/api/v1/grupos/{group['id_grupo_nutricional']}", headers=jefe)
    assert r2.json()["descripcion"] == "Nueva descripción"


def test_update_group_keeps_own_name(client, jefe, limpiar_grupos_de_prueba):
    group = _create(client, jefe, "TEST mismo nombre")
    body = {"nombre_grupo": "TEST mismo nombre", "descripcion": "otra", "estado": "guardado"}
    r = client.put(f"/api/v1/grupos/{group['id_grupo_nutricional']}", json=body, headers=jefe)
    assert r.status_code == 200


def test_update_group_duplicate_name(client, jefe, limpiar_grupos_de_prueba):
    _create(client, jefe, "TEST uno")
    second = _create(client, jefe, "TEST dos")
    r = client.put(
        f"/api/v1/grupos/{second['id_grupo_nutricional']}", json={"nombre_grupo": "TEST uno"}, headers=jefe
    )
    assert r.status_code == 409 and r.json()["codigo"] == "GRUPO_DUPLICADO"


def test_update_missing_group(client, jefe):
    r = client.put("/api/v1/grupos/99999", json={"nombre_grupo": "TEST nada"}, headers=jefe)
    assert r.status_code == 404 and r.json()["codigo"] == "NO_ENCONTRADO"


def test_update_group_only_boss(client, paciente):
    r = client.put("/api/v1/grupos/1", json={"nombre_grupo": "TEST x"}, headers=paciente)
    assert r.status_code == 403 and r.json()["codigo"] == "SIN_PERMISO"


def test_update_group_invalid_data(client, jefe):
    r = client.put("/api/v1/grupos/1", json={"nombre_grupo": ""}, headers=jefe)
    assert r.status_code == 422 and "nombre_grupo" in r.json()["campos"]

def test_update_group_with_foods_is_rejected(client, jefe):
    """Un grupo con alimentos asociados no se puede editar (409 GRUPO_CON_ALIMENTOS)."""
    groups = client.get("/api/v1/grupos", headers=jefe).json()
    with_foods = next(g for g in groups if g["cantidad_alimentos"] > 0)
    body = {"nombre_grupo": "TEST no deberia guardarse", "estado": with_foods["estado"]}
    r = client.put(f"/api/v1/grupos/{with_foods['id_grupo_nutricional']}", json=body, headers=jefe)
    assert r.status_code == 409 and r.json()["codigo"] == "GRUPO_CON_ALIMENTOS"
    # El grupo no cambió
    same = client.get(f"/api/v1/grupos/{with_foods['id_grupo_nutricional']}", headers=jefe).json()
    assert same["nombre_grupo"] == with_foods["nombre_grupo"]

def test_delete_group_without_foods(client, jefe, limpiar_grupos_de_prueba):
    group = _create(client, jefe, "TEST borrar")
    url = f"/api/v1/grupos/{group['id_grupo_nutricional']}"
    assert client.delete(url, headers=jefe).status_code == 204
    assert client.get(url, headers=jefe).status_code == 404


def test_delete_group_with_foods_is_rejected(client, jefe):
    groups = client.get("/api/v1/grupos", headers=jefe).json()
    with_foods = next(g for g in groups if g["cantidad_alimentos"] > 0)
    r = client.delete(f"/api/v1/grupos/{with_foods['id_grupo_nutricional']}", headers=jefe)
    assert r.status_code == 409 and r.json()["codigo"] == "GRUPO_CON_ALIMENTOS"


def test_delete_missing_group(client, jefe):
    assert client.delete("/api/v1/grupos/99999", headers=jefe).status_code == 404


def test_delete_group_only_boss(client, paciente):
    assert client.delete("/api/v1/grupos/1", headers=paciente).status_code == 403