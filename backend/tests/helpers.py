"""Utilidades compartidas por las pruebas de menús, asignaciones, valoraciones,
solicitudes y reportes.

Las pruebas usan la base de datos del seed. Para no ensuciarla, cada prueba toma una
«foto» de los últimos ids al empezar y, al terminar, borra todo lo que se creó después
(``snapshot`` y ``restore``). Así no hace falta recordar qué filas crea cada prueba.
"""
from datetime import date

import fakeredis
import pytest
from sqlalchemy import text

from app.core.postgres import engine

PASSWORD = "Menus2026!"  # contraseña de los usuarios del seed

# Usuarios del seed, por correo.
ADMIN = "marta.quesada@menus.local"  # id 1
JEFE = "alberto.cabrera@menus.local"  # id 2, atiende todas las dietas
ELENA = "elena.torres@menus.local"  # id 3, atiende las dietas 1 y 2
RAIMUNDO = "raimundo.pena@menus.local"  # id 4, atiende las dietas 2 y 3
SOFIA = "sofia.valdes@menus.local"  # id 5, atiende las dietas 1, 3 y 4
ANA = "ana.perez@menus.local"  # id 6, paciente de la dieta 1 (Sala A)
BRUNO = "bruno.diaz@menus.local"  # id 7, paciente de la dieta 1 (Sala A)
DANIEL = "daniel.ruiz@menus.local"  # id 9, paciente de la dieta 2 (Sala B)
KARINA = "karina.nunez@menus.local"  # id 16, paciente pendiente (sin contraseña)

# Fecha de asignación de las pruebas: muy lejana para no chocar con el seed.
FECHA_PRUEBA = date(2030, 6, 1)

# (tabla, clave primaria) de lo que pueden crear las pruebas.
_TABLAS = (
    ("menu", "id_menu"),
    ("menu_asignado", "id_menu_asignado"),
    ("consumo", "id_consumo"),
    ("valoracion_nutricional", "id_valoracion"),
    ("solicitud", "id_solicitud"),
)


def login(client, email: str) -> dict:
    """Inicia sesión con un usuario del seed y devuelve la cabecera ``Authorization``."""
    respuesta = client.post("/api/v1/auth/login", json={"identificador": email, "contrasena": PASSWORD})
    assert respuesta.status_code == 200, respuesta.text
    return {"Authorization": f"Bearer {respuesta.json()['access_token']}"}


def snapshot() -> dict[str, int]:
    """Último id de cada tabla que las pruebas pueden llenar."""
    with engine.connect() as conexion:
        return {
            tabla: conexion.execute(text(f"SELECT COALESCE(MAX({clave}), 0) FROM {tabla}")).scalar_one()
            for tabla, clave in _TABLAS
        }


def restore(foto: dict[str, int]) -> None:
    """Borra lo creado después de la foto, respetando el orden de las claves foráneas."""
    with engine.connect() as conexion:
        conexion.execute(
            text("DELETE FROM origina WHERE id_solicitud > :solicitud OR id_valoracion > :valoracion_nutricional"),
            foto,
        )
        conexion.execute(
            text("DELETE FROM valoracion_nutricional WHERE id_valoracion > :valoracion_nutricional"), foto
        )
        conexion.execute(text("DELETE FROM consumo WHERE id_consumo > :consumo"), foto)
        conexion.execute(text("DELETE FROM menu_asignado WHERE id_menu_asignado > :menu_asignado"), foto)
        conexion.execute(text("DELETE FROM solicitud WHERE id_solicitud > :solicitud"), foto)
        conexion.execute(text("DELETE FROM menu WHERE id_menu > :menu"), foto)
        conexion.commit()


def run(sql: str, **params) -> None:
    """Ejecuta una sentencia y confirma (para preparar datos de prueba)."""
    with engine.connect() as conexion:
        conexion.execute(text(sql), params)
        conexion.commit()


def scalar(sql: str, **params):
    """Primer valor de la primera fila de una consulta."""
    with engine.connect() as conexion:
        return conexion.execute(text(sql), params).scalar_one()


def rows(sql: str, **params) -> list[dict]:
    """Todas las filas de una consulta, como diccionarios."""
    with engine.connect() as conexion:
        return [dict(fila) for fila in conexion.execute(text(sql), params).mappings().all()]


# ---------------------------------------------------------------- operaciones frecuentes por la API


def asignar(client, headers, id_paciente=6, id_menu=1, fecha=FECHA_PRUEBA.isoformat()):
    """Asigna un menú a un paciente (por defecto, el menú 1 a Ana el 2030-06-01)."""
    cuerpo = {"id_menu": id_menu, "id_paciente": id_paciente}
    if fecha is not None:
        cuerpo["fecha_asignacion"] = fecha
    return client.post("/api/v1/asignaciones", json=cuerpo, headers=headers)


def valorar(client, headers, id_asignacion, puntuacion=78, observaciones="Buena adherencia."):
    """Crea una valoración ordinaria sobre una asignación."""
    cuerpo = {"id_menu_asignado": id_asignacion, "puntuacion": puntuacion}
    if observaciones is not None:
        cuerpo["observaciones"] = observaciones
    return client.post("/api/v1/valoraciones", json=cuerpo, headers=headers)


# ---------------------------------------------------------------- Redis de prueba


@pytest.fixture()
def redis_falso(monkeypatch):
    """Redis en memoria: las pruebas de caché no dependen de un servidor Redis real."""
    servidor = fakeredis.FakeRedis(decode_responses=True)
    monkeypatch.setattr("app.core.cache.get_redis", lambda: servidor)
    return servidor
