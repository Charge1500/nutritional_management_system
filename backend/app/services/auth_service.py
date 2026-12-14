from sqlalchemy import text
from sqlalchemy.engine import Connection
from sqlalchemy.exc import IntegrityError

from app.core.errors import AppError, credenciales_invalidas, cuenta_pendiente
from app.core.security import create_access_token, hash_password, verify_password
from app.services import usuario_service


def login(db: Connection, identificador: str, contrasena: str) -> tuple[str, dict]:
    usuario = usuario_service.get_usuario_por_identificador(db, identificador)
    if usuario is None:
        raise credenciales_invalidas()
    if usuario["rol"] == "paciente" and usuario["estado_cuenta"] == "pendiente":
        raise cuenta_pendiente()
    if not verify_password(contrasena, usuario["contrasena"]):
        raise credenciales_invalidas()
    return create_access_token(usuario["id_usuario"]), usuario


def activar_cuenta(db: Connection, id_usuario: int, email: str | None, contrasena: str) -> dict:
    """Activa una cuenta pendiente de paciente y guarda sus credenciales iniciales."""
    try:
        usuario = db.execute(
            text(usuario_service._SELECT_USUARIO + " WHERE u.id_usuario = :id FOR UPDATE OF u"),
            {"id": id_usuario},
        ).mappings().first()
        if usuario is None:
            raise AppError(404, "NO_ENCONTRADO", "El paciente no existe.")
        if usuario["rol"] != "paciente" or usuario["estado_cuenta"] != "pendiente":
            raise AppError(409, "CUENTA_NO_PENDIENTE", "La cuenta no está pendiente de activación.")
        db.execute(
            text("UPDATE usuario SET email = :email, contrasena = :clave WHERE id_usuario = :id"),
            {
                "email": (email or usuario["email"]).strip().lower(),
                "clave": hash_password(contrasena),
                "id": id_usuario,
            },
        )
        db.execute(text("UPDATE paciente SET estado_cuenta = 'activa' WHERE id_usuario = :id"), {"id": id_usuario})
        db.commit()
    except IntegrityError:  # usuario.email es UNIQUE
        db.rollback()
        raise AppError(409, "EMAIL_EN_USO", "Ya existe un usuario con ese correo.")
    except Exception:
        db.rollback()
        raise
    return usuario_service.get_usuario_por_id(db, id_usuario)
