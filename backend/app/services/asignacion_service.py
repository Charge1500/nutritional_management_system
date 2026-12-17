from datetime import datetime

from sqlalchemy import text
from sqlalchemy.engine import Connection
from sqlalchemy.exc import IntegrityError

from app.core.access import ensure_patient_access, ensure_patient_exists
from app.core.errors import AppError, sin_permiso
from app.services import dieta_service

_SELECT_ASSIGNMENT = """
SELECT ma.id_menu_asignado, ma.id_menu, ma.id_paciente, ma.id_nutricionista, ma.fecha_asignacion,
       m.nombre_menu, m.estado AS estado_menu, m.origen, d.id_dieta, d.nombre_dieta, d.programa,
       un.nombre AS nombre_nutricionista
FROM menu_asignado ma
JOIN menu m ON m.id_menu = ma.id_menu
JOIN dieta d ON d.id_dieta = m.id_dieta
JOIN usuario un ON un.id_usuario = ma.id_nutricionista
"""


def _assignment_item(row) -> dict:
    """Asignación con el resumen de su menú y de su dieta."""
    return {
        "id_menu_asignado": row["id_menu_asignado"],
        "id_menu": row["id_menu"],
        "id_paciente": row["id_paciente"],
        "id_nutricionista": row["id_nutricionista"],
        "fecha_asignacion": row["fecha_asignacion"],
        "nutricionista": {"id_usuario": row["id_nutricionista"], "nombre": row["nombre_nutricionista"]},
        "menu": {
            "id_menu": row["id_menu"],
            "nombre_menu": row["nombre_menu"],
            "estado": row["estado_menu"],
            "origen": row["origen"],
        },
        "dieta": {
            "id_dieta": row["id_dieta"],
            "nombre_dieta": row["nombre_dieta"],
            "programa": row["programa"],
        },
    }


def assign_menu(db: Connection, user: dict, id_menu: int, id_paciente: int, fecha_asignacion) -> dict:
    """Asigna un menú aprobado a un paciente activo inscrito en su dieta."""
    menu = db.execute(
        text("SELECT id_menu, id_dieta, estado FROM menu WHERE id_menu = :id_menu"), {"id_menu": id_menu}
    ).mappings().first()
    if menu is None:
        raise AppError(404, "NO_ENCONTRADO", "El menú no existe.")
    if not dieta_service.nutritionist_attends_diet(db, user["id_usuario"], menu["id_dieta"]):
        raise AppError(403, "NUTRICIONISTA_NO_AUTORIZADO", "No atiende la dieta de este menú.")
    if menu["estado"] != "aprobado":
        raise AppError(409, "MENU_NO_APROBADO", "Solo se pueden asignar menús aprobados.")

    # FOR SHARE: mientras se asigna, nadie cambia ni elimina al paciente.
    paciente = db.execute(
        text("SELECT estado_cuenta FROM paciente WHERE id_usuario = :id_paciente FOR SHARE"),
        {"id_paciente": id_paciente},
    ).mappings().first()
    if paciente is None:
        raise AppError(404, "NO_ENCONTRADO", "El paciente no existe.")
    if paciente["estado_cuenta"] != "activa":
        raise AppError(409, "PACIENTE_PENDIENTE", "Un paciente pendiente no puede recibir menús.")
    inscrito = db.execute(
        text("SELECT 1 FROM inscripcion_dieta WHERE id_paciente = :id_paciente AND id_dieta = :id_dieta"),
        {"id_paciente": id_paciente, "id_dieta": menu["id_dieta"]},
    ).first()
    if inscrito is None:
        raise AppError(409, "PACIENTE_NO_INSCRITO", "El paciente no está inscrito en la dieta de este menú.")

    try:
        fila = db.execute(
            text(
                """
                INSERT INTO menu_asignado (id_menu, id_paciente, id_nutricionista, fecha_asignacion)
                VALUES (:id_menu, :id_paciente, :id_nutricionista, COALESCE(CAST(:fecha AS DATE), CURRENT_DATE))
                RETURNING id_menu_asignado, id_menu, id_paciente, id_nutricionista, fecha_asignacion
                """
            ),
            {
                "id_menu": id_menu,
                "id_paciente": id_paciente,
                "id_nutricionista": user["id_usuario"],
                "fecha": fecha_asignacion,
            },
        ).mappings().first()
        db.commit()
    except IntegrityError as error:
        db.rollback()
        if getattr(error.orig, "sqlstate", None) == "23505":
            raise AppError(409, "ASIGNACION_DUPLICADA", "Ese menú ya está asignado al paciente en esa fecha.")
        raise
    except Exception:
        db.rollback()
        raise
    return dict(fila)


def list_patient_assignments(db: Connection, user: dict, id_paciente: int, id_dieta: int | None) -> list[dict]:
    """Asignaciones de un paciente, de la más reciente a la más antigua."""
    ensure_patient_access(user, id_paciente)
    ensure_patient_exists(db, id_paciente)
    filtro = "AND m.id_dieta = :id_dieta" if id_dieta is not None else ""
    params = {"id_paciente": id_paciente}
    if id_dieta is not None:
        params["id_dieta"] = id_dieta
    filas = db.execute(
        text(
            _SELECT_ASSIGNMENT
            + f" WHERE ma.id_paciente = :id_paciente {filtro}"
            + " ORDER BY ma.fecha_asignacion DESC, ma.id_menu_asignado DESC"
        ),
        params,
    ).mappings().all()
    return [_assignment_item(fila) for fila in filas]


def get_assignment(db: Connection, user: dict, id_asignacion: int) -> dict:
    """Una asignación con los alimentos de su menú y los consumos ya registrados."""
    fila = db.execute(
        text(_SELECT_ASSIGNMENT + " WHERE ma.id_menu_asignado = :id"), {"id": id_asignacion}
    ).mappings().first()
    if fila is None:
        raise AppError(404, "NO_ENCONTRADO", "La asignación no existe.")
    ensure_patient_access(user, fila["id_paciente"])

    alimentos = db.execute(
        text(
            """
            SELECT a.id_alimento, a.nombre_alimento, a.tipo_preparacion, a.nivel_calorico
            FROM menu_alimento mal
            JOIN alimento a ON a.id_alimento = mal.id_alimento
            WHERE mal.id_menu = :id_menu
            ORDER BY a.id_alimento
            """
        ),
        {"id_menu": fila["id_menu"]},
    ).mappings().all()
    consumos = db.execute(
        text(
            """
            SELECT id_consumo, id_menu_asignado, id_alimento, fecha_hora, resultado
            FROM consumo
            WHERE id_menu_asignado = :id
            ORDER BY fecha_hora, id_consumo
            """
        ),
        {"id": id_asignacion},
    ).mappings().all()
    detalle = _assignment_item(fila)
    detalle["alimentos"] = [dict(a) for a in alimentos]
    detalle["consumos"] = [dict(c) for c in consumos]
    return detalle


def register_consumption(
    db: Connection, user: dict, id_asignacion: int, id_alimento: int, resultado: str, fecha_hora: datetime | None
) -> dict:
    """Registra el consumo de un alimento servido en una asignación del propio paciente."""
    try:
        asignacion = db.execute(
            text(
                """
                SELECT id_menu_asignado, id_menu, id_paciente, fecha_asignacion
                FROM menu_asignado WHERE id_menu_asignado = :id FOR SHARE
                """
            ),
            {"id": id_asignacion},
        ).mappings().first()
        if asignacion is None:
            raise AppError(404, "NO_ENCONTRADO", "La asignación no existe.")
        if asignacion["id_paciente"] != user["id_usuario"]:
            raise sin_permiso()

        en_menu = db.execute(
            text("SELECT 1 FROM menu_alimento WHERE id_menu = :id_menu AND id_alimento = :id_alimento"),
            {"id_menu": asignacion["id_menu"], "id_alimento": id_alimento},
        ).first()
        if en_menu is None:
            raise AppError(409, "ALIMENTO_NO_EN_MENU", "El alimento no pertenece al menú asignado.")

        if fecha_hora is None:
            fecha_hora = db.execute(text("SELECT LOCALTIMESTAMP")).scalar_one()
        elif fecha_hora.tzinfo is not None:
            fecha_hora = fecha_hora.replace(tzinfo=None)  # las fechas del sistema van sin zona horaria
        if fecha_hora.date() < asignacion["fecha_asignacion"]:
            raise AppError(
                422, "DATOS_INVALIDOS", "Revise los campos marcados.",
                {"fecha_hora": "No puede ser anterior a la fecha de asignación."},
            )

        fila = db.execute(
            text(
                """
                INSERT INTO consumo (id_menu_asignado, id_alimento, fecha_hora, resultado)
                VALUES (:id_asignacion, :id_alimento, :fecha_hora, CAST(:resultado AS resultado_consumo))
                RETURNING id_consumo, id_menu_asignado, id_alimento, fecha_hora, resultado
                """
            ),
            {
                "id_asignacion": id_asignacion,
                "id_alimento": id_alimento,
                "fecha_hora": fecha_hora,
                "resultado": resultado,
            },
        ).mappings().first()
        db.commit()
    except IntegrityError as error:
        db.rollback()
        if getattr(error.orig, "sqlstate", None) == "23505":
            raise AppError(409, "CONSUMO_DUPLICADO", "Ya hay un consumo de ese alimento en esa fecha y hora.")
        raise
    except Exception:
        db.rollback()
        raise
    return dict(fila)


def list_patient_consumptions(db: Connection, user: dict, id_paciente: int) -> list[dict]:
    """Consumos de un paciente, del más reciente al más antiguo."""
    ensure_patient_access(user, id_paciente)
    ensure_patient_exists(db, id_paciente)
    filas = db.execute(
        text(
            """
            SELECT c.id_consumo, c.id_menu_asignado, c.fecha_hora, c.resultado,
                   a.id_alimento, a.nombre_alimento, a.nivel_calorico,
                   m.id_menu, m.nombre_menu
            FROM consumo c
            JOIN menu_asignado ma ON ma.id_menu_asignado = c.id_menu_asignado
            JOIN alimento a ON a.id_alimento = c.id_alimento
            JOIN menu m ON m.id_menu = ma.id_menu
            WHERE ma.id_paciente = :id_paciente
            ORDER BY c.fecha_hora DESC, c.id_consumo DESC
            """
        ),
        {"id_paciente": id_paciente},
    ).mappings().all()
    return [
        {
            "id_consumo": f["id_consumo"],
            "id_menu_asignado": f["id_menu_asignado"],
            "fecha_hora": f["fecha_hora"],
            "resultado": f["resultado"],
            "alimento": {
                "id_alimento": f["id_alimento"],
                "nombre_alimento": f["nombre_alimento"],
                "nivel_calorico": f["nivel_calorico"],
            },
            "menu": {"id_menu": f["id_menu"], "nombre_menu": f["nombre_menu"]},
        }
        for f in filas
    ]
