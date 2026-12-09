from sqlalchemy import text
from sqlalchemy.engine import Connection
from sqlalchemy.exc import IntegrityError

from app.core.errors import AppError


def list_groups(db: Connection, state: str | None = None) -> list[dict]:
    sql = """
    SELECT g.id_grupo_nutricional, g.nombre_grupo, g.descripcion, g.estado, g.fecha_creacion,
           count(a.id_alimento) AS cantidad_alimentos
    FROM grupo_nutricional g
    LEFT JOIN alimento a ON a.id_grupo_nutricional = g.id_grupo_nutricional
    WHERE (CAST(:state AS estado_catalogo) IS NULL OR g.estado = CAST(:state AS estado_catalogo))
    GROUP BY g.id_grupo_nutricional
    ORDER BY g.nombre_grupo
    """
    rows = db.execute(text(sql), {"state": state}).mappings().all()
    return [dict(row) for row in rows]


def get_group(db: Connection, group_id: int) -> dict | None:
    sql = """
    SELECT id_grupo_nutricional, nombre_grupo, descripcion, estado, fecha_creacion
    FROM grupo_nutricional WHERE id_grupo_nutricional = :group_id
    """
    row = db.execute(text(sql), {"group_id": group_id}).mappings().first()
    return dict(row) if row else None


def create_group(db: Connection, name: str, description: str | None, state: str) -> dict:
    sql = """
    INSERT INTO grupo_nutricional (nombre_grupo, descripcion, estado)
    VALUES (:name, :description, CAST(:state AS estado_catalogo))
    RETURNING id_grupo_nutricional, nombre_grupo, descripcion, estado, fecha_creacion
    """
    try:
        row = db.execute(
            text(sql), {"name": name.strip(), "description": description, "state": state}
        ).mappings().first()
        db.commit()
    except IntegrityError:  # nombre_grupo es UNIQUE
        db.rollback()
        raise AppError(409, "GRUPO_DUPLICADO", "Ya existe un grupo con ese nombre.")
    return dict(row)

def update_group(db: Connection, group_id: int, name: str, description: str | None, state: str) -> dict | None:
    try:
        found = db.execute(
            text("SELECT 1 FROM grupo_nutricional WHERE id_grupo_nutricional = :group_id FOR UPDATE"),
            {"group_id": group_id},
        ).first()
        if found is None:
            db.rollback()
            return None

        has_foods = db.execute(
            text("SELECT EXISTS (SELECT 1 FROM alimento WHERE id_grupo_nutricional = :group_id)"),
            {"group_id": group_id},
        ).scalar()
        if has_foods:
            raise AppError(
                409, "GRUPO_CON_ALIMENTOS",
                "No se puede editar un grupo que ya tiene alimentos asociados.",
            )

        row = db.execute(
            text(
                """
                UPDATE grupo_nutricional
                SET nombre_grupo = :name, descripcion = :description, estado = CAST(:state AS estado_catalogo)
                WHERE id_grupo_nutricional = :group_id
                RETURNING id_grupo_nutricional, nombre_grupo, descripcion, estado, fecha_creacion
                """
            ),
            {"group_id": group_id, "name": name.strip(), "description": description, "state": state},
        ).mappings().first()
        db.commit()
    except IntegrityError:
        db.rollback()
        raise AppError(409, "GRUPO_DUPLICADO", "Ya existe un grupo con ese nombre.")
    except Exception:
        db.rollback()
        raise
    return dict(row)

def delete_group(db: Connection, group_id: int) -> bool:
    try:
        found = db.execute(
            text("SELECT 1 FROM grupo_nutricional WHERE id_grupo_nutricional = :group_id FOR UPDATE"),
            {"group_id": group_id},
        ).first()
        if found is None:
            db.rollback()
            return False

        has_foods = db.execute(
            text("SELECT EXISTS (SELECT 1 FROM alimento WHERE id_grupo_nutricional = :group_id)"),
            {"group_id": group_id},
        ).scalar()
        if has_foods:
            raise AppError(
                409, "GRUPO_CON_ALIMENTOS",
                "No se puede eliminar un grupo que ya tiene alimentos asociados.",
            )

        db.execute(text("DELETE FROM grupo_nutricional WHERE id_grupo_nutricional = :group_id"), {"group_id": group_id})
        db.commit()
    except IntegrityError as error:
        db.rollback()
        if getattr(error.orig, "sqlstate", None) == "23503":
            raise AppError(409, "GRUPO_EN_USO", "El grupo lo usan dietas o menús y no se puede eliminar.")
        raise
    except Exception:
        db.rollback()
        raise
    return True