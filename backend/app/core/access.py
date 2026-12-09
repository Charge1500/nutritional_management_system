"""Comprobaciones de acceso compartidas por los módulos que cuelgan de un paciente."""
from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.core.errors import AppError, sin_permiso


def ensure_patient_access(user: dict, patient_id: int) -> None:
    """El paciente solo accede a lo suyo; los nutricionistas (y el jefe), a lo de cualquiera.

    El administrador no accede a datos clínicos.
    """
    if user["rol"] == "paciente":
        if user["id_usuario"] != patient_id:
            raise sin_permiso()
    elif user["rol"] not in ("nutricionista", "jefe"):
        raise sin_permiso()


def ensure_patient_exists(db: Connection, patient_id: int) -> None:
    """Lanza 404 si el id no corresponde a un paciente."""
    existe = db.execute(
        text("SELECT 1 FROM paciente WHERE id_usuario = :patient_id"), {"patient_id": patient_id}
    ).first()
    if existe is None:
        raise AppError(404, "NO_ENCONTRADO", "El paciente no existe.")
