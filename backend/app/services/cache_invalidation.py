"""Claves e invalidación de la caché de disponibilidad calórica."""
import logging

from sqlalchemy import text
from sqlalchemy.engine import Connection
from sqlalchemy.exc import SQLAlchemyError

from app.core.cache import cache_delete

logger = logging.getLogger(__name__)


def availability_key(diet_id: int) -> str:
    return f"dieta:{diet_id}:disponibilidad_calorica"


def invalidate_diet_availability(diet_id: int) -> None:
    cache_delete(availability_key(diet_id))


def invalidate_food_availability(db: Connection, food_id: int) -> None:
    """Invalida las dietas con menús aprobados que incluyen el alimento."""
    try:
        diet_ids = db.execute(
            text(
                """
                SELECT DISTINCT m.id_dieta
                FROM menu_alimento ma
                JOIN menu m ON m.id_menu = ma.id_menu
                WHERE ma.id_alimento = :food_id AND m.estado = 'aprobado'
                """
            ),
            {"food_id": food_id},
        ).scalars().all()
    except SQLAlchemyError:
        logger.warning("No se pudo saber qué dietas afecta la ficha del alimento %s", food_id, exc_info=True)
        db.rollback()
        return
    if diet_ids:
        cache_delete(*(availability_key(diet_id) for diet_id in diet_ids))
