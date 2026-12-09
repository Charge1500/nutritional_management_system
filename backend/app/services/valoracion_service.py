from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.core.access import ensure_patient_access, ensure_patient_exists
from app.core.cache import cache_delete, cached
from app.core.errors import AppError
from app.services import dieta_service

RECENT_LIMIT = 10
RECENT_TTL_SECONDS = 5 * 60

_SELECT_VALUATION = """
SELECT v.id_valoracion, v.id_menu_asignado, v.id_nutricionista, v.fecha, v.puntuacion,
       v.observaciones, v.tipo,
       ma.id_paciente, up.nombre AS nombre_paciente, un.nombre AS nombre_nutricionista,
       m.id_menu, m.nombre_menu, d.id_dieta, d.nombre_dieta
FROM valoracion_nutricional v
JOIN menu_asignado ma ON ma.id_menu_asignado = v.id_menu_asignado
JOIN usuario up ON up.id_usuario = ma.id_paciente
JOIN usuario un ON un.id_usuario = v.id_nutricionista
JOIN menu m ON m.id_menu = ma.id_menu
JOIN dieta d ON d.id_dieta = m.id_dieta
"""
_ORDER = " ORDER BY v.fecha DESC, v.id_valoracion DESC"


def recent_valuations_key(patient_id: int) -> str:
    """Clave de Redis con las valoraciones recientes de un paciente."""
    return f"paciente:{patient_id}:valoraciones_recientes"


def _valuation_item(row) -> dict:
    return {
        "id_valoracion": row["id_valoracion"],
        "id_menu_asignado": row["id_menu_asignado"],
        "id_nutricionista": row["id_nutricionista"],
        "fecha": row["fecha"],
        "puntuacion": row["puntuacion"],
        "observaciones": row["observaciones"],
        "tipo": row["tipo"],
        "paciente": {"id_usuario": row["id_paciente"], "nombre": row["nombre_paciente"]},
        "nutricionista": {"id_usuario": row["id_nutricionista"], "nombre": row["nombre_nutricionista"]},
        "menu": {"id_menu": row["id_menu"], "nombre_menu": row["nombre_menu"]},
        "dieta": {"id_dieta": row["id_dieta"], "nombre_dieta": row["nombre_dieta"]},
    }


def _query(db: Connection, filters: list[str], params: dict, limit: int | None = None) -> list[dict]:
    where = f" WHERE {' AND '.join(filters)}" if filters else ""
    suffix = f" LIMIT {int(limit)}" if limit else ""
    rows = db.execute(text(_SELECT_VALUATION + where + _ORDER + suffix), params).mappings().all()
    return [_valuation_item(row) for row in rows]


def list_patient_valuations(
    db: Connection, user: dict, patient_id: int, diet_id: int | None, recent: bool
) -> list[dict]:
    """Valoraciones de un paciente, de la más reciente a la más antigua.

    Con ``recent`` devuelve solo las últimas; esa consulta (sin filtro de dieta)
    se sirve desde Redis porque es la que más se repite.
    """
    ensure_patient_access(user, patient_id)
    ensure_patient_exists(db, patient_id)

    filters = ["ma.id_paciente = :patient_id"]
    params: dict = {"patient_id": patient_id}
    if diet_id is not None:
        filters.append("m.id_dieta = :diet_id")
        params["diet_id"] = diet_id
    limit = RECENT_LIMIT if recent else None

    if recent and diet_id is None:
        valuations, _ = cached(
            recent_valuations_key(patient_id),
            RECENT_TTL_SECONDS,
            lambda: _query(db, filters, params, limit),
        )
        return valuations
    return _query(db, filters, params, limit)


def list_valuations(db: Connection, user: dict, patient_id: int | None, diet_id: int | None) -> list[dict]:
    """Valoraciones de los pacientes de las dietas que atiende el nutricionista (el jefe ve todas)."""
    filters: list[str] = []
    params: dict = {}
    if diet_id is not None:
        exists = db.execute(text("SELECT 1 FROM dieta WHERE id_dieta = :diet_id"), {"diet_id": diet_id}).first()
        if exists is None:
            raise AppError(404, "NO_ENCONTRADO", "La dieta no existe.")
        if not dieta_service.nutritionist_attends_diet(db, user["id_usuario"], diet_id):
            raise AppError(403, "NUTRICIONISTA_NO_AUTORIZADO", "No atiende esta dieta.")
        filters.append("m.id_dieta = :diet_id")
        params["diet_id"] = diet_id
    if patient_id is not None:
        filters.append("ma.id_paciente = :patient_id")
        params["patient_id"] = patient_id
    if user["rol"] != "jefe":
        filters.append(
            "EXISTS (SELECT 1 FROM nutricionista_dieta nd "
            "WHERE nd.id_nutricionista = :user_id AND nd.id_dieta = m.id_dieta)"
        )
        params["user_id"] = user["id_usuario"]
    return _query(db, filters, params)


def create_valuation(
    db: Connection, user: dict, assignment_id: int, score: int, observations: str | None
) -> dict:
    """Crea una valoración ordinaria sobre una asignación de una dieta que el nutricionista atiende."""
    assignment = db.execute(
        text(
            """
            SELECT ma.id_paciente, m.id_dieta
            FROM menu_asignado ma JOIN menu m ON m.id_menu = ma.id_menu
            WHERE ma.id_menu_asignado = :assignment_id
            """
        ),
        {"assignment_id": assignment_id},
    ).mappings().first()
    if assignment is None:
        raise AppError(404, "NO_ENCONTRADO", "La asignación no existe.")
    if not dieta_service.nutritionist_attends_diet(db, user["id_usuario"], assignment["id_dieta"]):
        raise AppError(403, "NUTRICIONISTA_NO_AUTORIZADO", "No atiende la dieta de este menú.")

    try:
        row = db.execute(
            text(
                """
                INSERT INTO valoracion_nutricional
                    (id_menu_asignado, id_nutricionista, fecha, puntuacion, observaciones, tipo)
                VALUES (:assignment_id, :user_id, LOCALTIMESTAMP, :score, :observations, 'ordinaria')
                RETURNING id_valoracion, id_menu_asignado, id_nutricionista, fecha, puntuacion,
                          observaciones, tipo
                """
            ),
            {"assignment_id": assignment_id, "user_id": user["id_usuario"], "score": score, "observations": observations},
        ).mappings().first()
        db.commit()
    except Exception:
        db.rollback()
        raise
    cache_delete(recent_valuations_key(assignment["id_paciente"]))
    return dict(row)
