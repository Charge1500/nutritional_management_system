from sqlalchemy import text
from sqlalchemy.engine import Connection
from sqlalchemy.exc import IntegrityError

from app.core.errors import AppError, sin_permiso
from app.core.security import hash_password
from app.services import usuario_service

_USERS = f"SELECT * FROM ({usuario_service._SELECT_USUARIO}) AS u"
_USER_FOR_UPDATE = usuario_service._SELECT_USUARIO + " WHERE u.id_usuario = :id FOR UPDATE OF u"


def _public(row) -> dict:
    user = dict(row)
    user.pop("contrasena", None)
    return user


def list_users(db: Connection, role: str | None = None, account_state: str | None = None) -> list[dict]:
    sql = f"""{_USERS}
    WHERE (CAST(:role AS TEXT) IS NULL OR u.rol = CAST(:role AS TEXT))
      AND (CAST(:account_state AS estado_cuenta) IS NULL OR u.estado_cuenta = CAST(:account_state AS estado_cuenta))
    ORDER BY u.id_usuario"""
    rows = db.execute(text(sql), {"role": role, "account_state": account_state}).mappings().all()
    return [_public(row) for row in rows]


def list_nutritionists(db: Connection) -> list[dict]:
    sql = f"{_USERS} WHERE u.rol IN ('nutricionista', 'jefe') ORDER BY u.nombre"
    return [_public(row) for row in db.execute(text(sql)).mappings().all()]


def list_reviewers(db: Connection) -> list[dict]:
    sql = """
        SELECT u.id_usuario, u.nombre, n.especialidad
        FROM jefe j
        JOIN nutricionista n ON n.id_usuario = j.id_usuario
        JOIN usuario u ON u.id_usuario = j.id_usuario
        ORDER BY u.nombre, u.id_usuario
    """
    return [dict(row) for row in db.execute(text(sql)).mappings().all()]


def _next_user_id(db: Connection) -> int:
    return db.execute(text("SELECT nextval(pg_get_serial_sequence('usuario', 'id_usuario'))")).scalar_one()


def _raise_if_duplicate_email(error: IntegrityError) -> None:
    if getattr(getattr(error.orig, "diag", None), "constraint_name", None) == "usuario_email_key":
        raise AppError(409, "EMAIL_EN_USO", "Ya existe un usuario con ese correo.")


def register_patient(db: Connection, registrar: dict, name: str, age: int, room: str, email: str | None) -> dict:
    registered_by = registrar["id_usuario"] if registrar["rol"] in ("nutricionista", "jefe") else None
    try:
        user_id = _next_user_id(db)
        final_email = (email or f"paciente{user_id}@menus.local").strip().lower()
        db.execute(
            text("INSERT INTO usuario (id_usuario, nombre, email) VALUES (:id, :name, :email)"),
            {"id": user_id, "name": name.strip(), "email": final_email},
        )
        db.execute(
            text(
                "INSERT INTO paciente (id_usuario, edad, sala, estado_cuenta, id_nutri_registra, fecha_registro) "
                "VALUES (:id, :age, :room, 'pendiente', CAST(:by AS INTEGER), "
                "CASE WHEN CAST(:by AS INTEGER) IS NULL THEN NULL ELSE NOW() END)"
            ),
            {"id": user_id, "age": age, "room": room.strip(), "by": registered_by},
        )
        db.commit()
    except IntegrityError as error:
        db.rollback()
        _raise_if_duplicate_email(error)
        raise
    except Exception:
        db.rollback()
        raise
    return _public(usuario_service.get_usuario_por_id(db, user_id))


def create_staff_user(
    db: Connection, name: str, email: str | None, role: str, specialty: str | None, password: str
) -> dict:
    try:
        user_id = _next_user_id(db)
        final_email = (email or f"{role}{user_id}@menus.local").strip().lower()
        db.execute(
            text("INSERT INTO usuario (id_usuario, nombre, email, contrasena) VALUES (:id, :name, :email, :password)"),
            {"id": user_id, "name": name.strip(), "email": final_email, "password": hash_password(password)},
        )
        if role == "nutricionista":
            db.execute(
                text("INSERT INTO nutricionista (id_usuario, especialidad) VALUES (:id, :specialty)"),
                {"id": user_id, "specialty": specialty},
            )
        else:  # admin
            db.execute(text("INSERT INTO administrador (id_usuario) VALUES (:id)"), {"id": user_id})
        db.commit()
    except IntegrityError as error:
        db.rollback()
        _raise_if_duplicate_email(error)
        raise
    except Exception:
        db.rollback()
        raise
    return _public(usuario_service.get_usuario_por_id(db, user_id))


def update_user(db: Connection, user_id: int, changes: dict) -> dict | None:
    try:
        row = db.execute(
            text(_USER_FOR_UPDATE),
            {"id": user_id},
        ).mappings().first()
        if row is None:
            db.rollback()
            return None

        role = row["rol"]
        if "especialidad" in changes and role not in ("nutricionista", "jefe"):
            raise AppError(
                422, "DATOS_INVALIDOS", "Revise los campos marcados.",
                {"especialidad": "Solo se puede actualizar para un nutricionista."},
            )
        patient_fields = {key: value for key, value in changes.items() if key in ("edad", "sala")}
        if patient_fields and role != "paciente":
            raise AppError(
                422, "DATOS_INVALIDOS", "Revise los campos marcados.",
                {key: "Este campo solo corresponde a un paciente." for key in patient_fields},
            )

        user_changes = {key: value for key, value in changes.items() if key in ("nombre", "email")}
        if user_changes:
            assignments = ", ".join(f"{key} = :{key}" for key in user_changes)
            if "nombre" in user_changes:
                user_changes["nombre"] = user_changes["nombre"].strip()
            if "email" in user_changes:
                user_changes["email"] = user_changes["email"].strip().lower()
            db.execute(
                text(f"UPDATE usuario SET {assignments} WHERE id_usuario = :id"),
                {**user_changes, "id": user_id},
            )

        if "especialidad" in changes:
            db.execute(
                text("UPDATE nutricionista SET especialidad = :especialidad WHERE id_usuario = :id"),
                {"especialidad": changes["especialidad"].strip(), "id": user_id},
            )
        patient_changes = {key: value for key, value in changes.items() if key in ("edad", "sala")}
        if patient_changes:
            assignments = ", ".join(f"{key} = :{key}" for key in patient_changes)
            if "sala" in patient_changes:
                patient_changes["sala"] = patient_changes["sala"].strip()
            db.execute(
                text(f"UPDATE paciente SET {assignments} WHERE id_usuario = :id"),
                {**patient_changes, "id": user_id},
            )
        db.commit()
    except IntegrityError as error:
        db.rollback()
        _raise_if_duplicate_email(error)
        raise
    except Exception:
        db.rollback()
        raise
    return _public(usuario_service.get_usuario_por_id(db, user_id))


def delete_user(db: Connection, user_id: int) -> bool:
    try:
        row = db.execute(
            text(_USER_FOR_UPDATE),
            {"id": user_id},
        ).mappings().first()
        if row is None:
            db.rollback()
            return False
        if row["rol"] == "jefe":
            raise AppError(409, "USUARIO_EN_USO", "No se puede eliminar al jefe.")

        in_use = db.execute(
            text(
                """
                SELECT
                    EXISTS (SELECT 1 FROM alimento WHERE id_creador = :id)
                    OR EXISTS (SELECT 1 FROM menu WHERE id_creador = :id OR id_jefe_indica = :id)
                    OR EXISTS (SELECT 1 FROM menu_asignado WHERE id_paciente = :id OR id_nutricionista = :id)
                    OR EXISTS (SELECT 1 FROM valoracion_nutricional WHERE id_nutricionista = :id)
                    OR EXISTS (SELECT 1 FROM solicitud WHERE id_remitente = :id OR id_destinatario = :id)
                    OR EXISTS (SELECT 1 FROM nutricionista_dieta WHERE id_nutricionista = :id)
                    OR EXISTS (SELECT 1 FROM paciente WHERE id_nutri_registra = :id)
                """
            ),
            {"id": user_id},
        ).scalar_one()
        if in_use:
            raise AppError(
                409, "USUARIO_EN_USO",
                "El usuario tiene datos asociados y no se puede eliminar.",
            )
        db.execute(text("DELETE FROM usuario WHERE id_usuario = :id"), {"id": user_id})
        db.commit()
    except IntegrityError as error:
        db.rollback()
        if getattr(error.orig, "sqlstate", None) == "23503":
            raise AppError(409, "USUARIO_EN_USO", "El usuario tiene datos asociados y no se puede eliminar.")
        raise
    except Exception:
        db.rollback()
        raise
    return True
