from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.core.cache import cache_delete
from app.core.errors import AppError, sin_permiso
from app.services import dieta_service
from app.services.valoracion_service import recent_valuations_key

_SELECT_REQUEST = """
SELECT s.id_solicitud, s.id_remitente, ur.nombre AS nombre_remitente,
       s.id_destinatario, ud.nombre AS nombre_destinatario,
       s.fecha_solicitud, s.estado, s.descripcion,
       CASE WHEN sr.id_solicitud IS NOT NULL THEN 'revalorizacion' ELSE 'nutricionista' END AS tipo,
       sn.tipo AS subtipo, o.id_valoracion
FROM solicitud s
JOIN usuario ur ON ur.id_usuario = s.id_remitente
JOIN usuario ud ON ud.id_usuario = s.id_destinatario
LEFT JOIN solicitud_revalorizacion sr ON sr.id_solicitud = s.id_solicitud
LEFT JOIN solicitud_nutricionista sn ON sn.id_solicitud = s.id_solicitud
LEFT JOIN origina o ON o.id_solicitud = s.id_solicitud
"""


def _request_item(row) -> dict:
    return {
        "id_solicitud": row["id_solicitud"],
        "tipo": row["tipo"],
        "subtipo": row["subtipo"],
        "remitente": {"id_usuario": row["id_remitente"], "nombre": row["nombre_remitente"]},
        "destinatario": {"id_usuario": row["id_destinatario"], "nombre": row["nombre_destinatario"]},
        "fecha_solicitud": row["fecha_solicitud"],
        "estado": row["estado"],
        "descripcion": row["descripcion"],
        "id_valoracion": row["id_valoracion"],
    }


def _get_request(db: Connection, request_id: int) -> dict:
    row = db.execute(text(_SELECT_REQUEST + " WHERE s.id_solicitud = :id"), {"id": request_id}).mappings().first()
    return _request_item(row)


def _ensure_nutritionist(db: Connection, user_id: int) -> None:
    """El destinatario debe ser un nutricionista (el jefe también lo es)."""
    found = db.execute(text("SELECT 1 FROM nutricionista WHERE id_usuario = :id"), {"id": user_id}).first()
    if found is None:
        raise AppError(
            422, "DATOS_INVALIDOS", "Revise los campos marcados.", {"id_destinatario": "No es un nutricionista."}
        )


def create_revaluation_request(db: Connection, user: dict, recipient_id: int, description: str) -> dict:
    """El paciente pide una revalorización al nutricionista que elija (máximo una pendiente por nutricionista)."""
    _ensure_nutritionist(db, recipient_id)
    try:
        # Bloquea al paciente: dos envíos simultáneos se ejecutan uno detrás del otro.
        db.execute(text("SELECT 1 FROM paciente WHERE id_usuario = :id FOR UPDATE"), {"id": user["id_usuario"]})
        pending = db.execute(
            text(
                """
                SELECT 1
                FROM solicitud s
                JOIN solicitud_revalorizacion sr ON sr.id_solicitud = s.id_solicitud
                WHERE s.id_remitente = :sender AND s.id_destinatario = :recipient AND s.estado = 'pendiente'
                """
            ),
            {"sender": user["id_usuario"], "recipient": recipient_id},
        ).first()
        if pending is not None:
            raise AppError(
                409, "REVALORIZACION_DUPLICADA",
                "Ya tiene una solicitud de revalorización pendiente con ese nutricionista.",
            )
        request_id = db.execute(
            text(
                """
                INSERT INTO solicitud (id_remitente, id_destinatario, descripcion)
                VALUES (:sender, :recipient, :description) RETURNING id_solicitud
                """
            ),
            {"sender": user["id_usuario"], "recipient": recipient_id, "description": description},
        ).scalar_one()
        db.execute(text("INSERT INTO solicitud_revalorizacion (id_solicitud) VALUES (:id)"), {"id": request_id})
        db.commit()
    except Exception:
        db.rollback()
        raise
    return _get_request(db, request_id)


def create_nutritionist_request(
    db: Connection, user: dict, recipient_id: int, subtype: str, description: str
) -> dict:
    """Un nutricionista pide a otro (o al jefe) que cree un menú o un alimento."""
    if recipient_id == user["id_usuario"]:
        raise AppError(
            422, "DATOS_INVALIDOS", "Revise los campos marcados.",
            {"id_destinatario": "No puede enviarse una solicitud a sí mismo."},
        )
    _ensure_nutritionist(db, recipient_id)
    try:
        request_id = db.execute(
            text(
                """
                INSERT INTO solicitud (id_remitente, id_destinatario, descripcion)
                VALUES (:sender, :recipient, :description) RETURNING id_solicitud
                """
            ),
            {"sender": user["id_usuario"], "recipient": recipient_id, "description": description},
        ).scalar_one()
        db.execute(
            text(
                "INSERT INTO solicitud_nutricionista (id_solicitud, tipo) "
                "VALUES (:id, CAST(:subtype AS tipo_solicitud_nutricionista))"
            ),
            {"id": request_id, "subtype": subtype},
        )
        db.commit()
    except Exception:
        db.rollback()
        raise
    return _get_request(db, request_id)


def list_requests(
    db: Connection, user: dict, kind: str | None, state: str | None, received_only: bool
) -> list[dict]:
    """Lista solicitudes del usuario; el administrador puede auditar todas."""
    if user["rol"] == "admin" and not received_only:
        filters = []
    else:
        if received_only:
            filters = ["s.id_destinatario = :user_id"]
        else:
            filters = ["(s.id_remitente = :user_id OR s.id_destinatario = :user_id)"]
    params: dict = {}
    if filters:
        params["user_id"] = user["id_usuario"]
    if kind == "revalorizacion":
        filters.append("sr.id_solicitud IS NOT NULL")
    elif kind == "nutricionista":
        filters.append("sn.id_solicitud IS NOT NULL")
    if state is not None:
        filters.append("s.estado = CAST(:state AS estado_solicitud)")
        params["state"] = state
    rows = db.execute(
        text(
            _SELECT_REQUEST
            + (" WHERE " + " AND ".join(filters) if filters else "")
            + " ORDER BY s.fecha_solicitud DESC, s.id_solicitud DESC"
        ),
        params,
    ).mappings().all()
    return [_request_item(row) for row in rows]


def attend_request(
    db: Connection,
    user: dict,
    request_id: int,
    assignment_id: int | None,
    score: int | None,
    observations: str | None,
) -> dict:
    """Atiende una solicitud recibida.

    Una de nutricionista solo pasa a «atendida». Una de revalorización exige crear
    la valoración (de tipo revalorización) sobre una asignación del paciente que la pidió.
    """
    valuation = None
    try:
        row = db.execute(
            text(
                """
                SELECT s.id_remitente, s.id_destinatario, s.estado,
                       (sr.id_solicitud IS NOT NULL) AS es_revalorizacion
                FROM solicitud s
                LEFT JOIN solicitud_revalorizacion sr ON sr.id_solicitud = s.id_solicitud
                WHERE s.id_solicitud = :id
                FOR UPDATE OF s
                """
            ),
            {"id": request_id},
        ).mappings().first()
        if row is None:
            raise AppError(404, "NO_ENCONTRADO", "La solicitud no existe.")
        if row["id_destinatario"] != user["id_usuario"]:
            raise sin_permiso()
        if row["estado"] != "pendiente":
            raise AppError(409, "SOLICITUD_YA_ATENDIDA", "La solicitud ya fue atendida.")

        if row["es_revalorizacion"]:
            valuation = _get_linked_revaluation(db, request_id, row["id_remitente"], user["id_usuario"])
            if valuation is None:
                valuation = _create_revaluation(
                    db, user, request_id, row["id_remitente"], assignment_id, score, observations
                )
        db.execute(text("UPDATE solicitud SET estado = 'atendida' WHERE id_solicitud = :id"), {"id": request_id})
        db.commit()
    except Exception:
        db.rollback()
        raise
    if valuation is not None:
        cache_delete(recent_valuations_key(row["id_remitente"]))
    return {"solicitud": _get_request(db, request_id), "valoracion": valuation}


def _get_linked_revaluation(
    db: Connection, request_id: int, patient_id: int, nutritionist_id: int
) -> dict | None:
    """Recupera una revalorización ya enlazada y comprueba que corresponde a la solicitud."""
    row = db.execute(
        text(
            """
            SELECT v.id_valoracion, v.id_menu_asignado, v.id_nutricionista,
                   v.fecha, v.puntuacion, v.observaciones, v.tipo, ma.id_paciente
            FROM origina o
            JOIN valoracion_nutricional v ON v.id_valoracion = o.id_valoracion
            JOIN menu_asignado ma ON ma.id_menu_asignado = v.id_menu_asignado
            WHERE o.id_solicitud = :request_id
            """
        ),
        {"request_id": request_id},
    ).mappings().first()
    if row is None:
        return None
    if (
        row["tipo"] != "revalorizacion"
        or row["id_paciente"] != patient_id
        or row["id_nutricionista"] != nutritionist_id
    ):
        raise AppError(409, "SOLICITUD_YA_ATENDIDA", "La solicitud ya tiene una valoración asociada.")
    return {
        key: row[key]
        for key in (
            "id_valoracion",
            "id_menu_asignado",
            "id_nutricionista",
            "fecha",
            "puntuacion",
            "observaciones",
            "tipo",
        )
    }


def _create_revaluation(
    db: Connection,
    user: dict,
    request_id: int,
    patient_id: int,
    assignment_id: int | None,
    score: int | None,
    observations: str | None,
) -> dict:
    """Crea la valoración de revalorización y la enlaza con su solicitud (Origina)."""
    if db.execute(text("SELECT 1 FROM origina WHERE id_solicitud = :id"), {"id": request_id}).first():
        raise AppError(409, "SOLICITUD_YA_ATENDIDA", "La solicitud ya tiene una valoración asociada.")
    missing = {}
    if assignment_id is None:
        missing["id_menu_asignado"] = "Obligatorio al atender una revalorización."
    if score is None:
        missing["puntuacion"] = "Obligatoria al atender una revalorización."
    if missing:
        raise AppError(422, "DATOS_INVALIDOS", "Revise los campos marcados.", missing)

    assignment = db.execute(
        text(
            """
            SELECT ma.id_paciente, m.id_dieta
            FROM menu_asignado ma JOIN menu m ON m.id_menu = ma.id_menu
            WHERE ma.id_menu_asignado = :id
            """
        ),
        {"id": assignment_id},
    ).mappings().first()
    if assignment is None or assignment["id_paciente"] != patient_id:
        raise AppError(
            422, "DATOS_INVALIDOS", "Revise los campos marcados.",
            {"id_menu_asignado": "La asignación no existe o no es del paciente que pidió la revalorización."},
        )
    if not dieta_service.nutritionist_attends_diet(db, user["id_usuario"], assignment["id_dieta"]):
        raise AppError(403, "NUTRICIONISTA_NO_AUTORIZADO", "No atiende la dieta de este menú.")
    valuation = db.execute(
        text(
            """
            INSERT INTO valoracion_nutricional
                (id_menu_asignado, id_nutricionista, fecha, puntuacion, observaciones, tipo)
            VALUES (:assignment_id, :user_id, LOCALTIMESTAMP, :score, :observations, 'revalorizacion')
            RETURNING id_valoracion, id_menu_asignado, id_nutricionista, fecha, puntuacion, observaciones, tipo
            """
        ),
        {"assignment_id": assignment_id, "user_id": user["id_usuario"], "score": score, "observations": observations},
    ).mappings().first()
    db.execute(
        text("INSERT INTO origina (id_solicitud, id_valoracion) VALUES (:request_id, :valuation_id)"),
        {"request_id": request_id, "valuation_id": valuation["id_valoracion"]},
    )
    return dict(valuation)
