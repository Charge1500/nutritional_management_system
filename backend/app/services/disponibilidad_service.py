"""Disponibilidad calórica de los menús aprobados de una dieta."""
import logging
from collections import Counter
from statistics import fmean

from pymongo.database import Database
from pymongo.errors import PyMongoError
from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.core.cache import cached
from app.core.errors import AppError
from app.services import reporte_metrics as metrics
from app.services.cache_invalidation import availability_key
from app.services.ficha_service import COLLECTION

logger = logging.getLogger(__name__)

AVAILABILITY_TTL_SECONDS = 15 * 60
LEVELS = ("bajo", "medio", "alto")


def get_availability(db: Connection, mongo_db: Database, diet_id: int) -> dict:
    """Devuelve la disponibilidad calórica y si se obtuvo de caché."""
    _ensure_diet_exists(db, diet_id)
    data, from_cache = cached(
        availability_key(diet_id),
        AVAILABILITY_TTL_SECONDS,
        lambda: _compute(db, mongo_db, diet_id),
        single_flight=True,
    )
    return {**data, "desde_cache": from_cache}


def _ensure_diet_exists(db: Connection, diet_id: int) -> None:
    found = db.execute(text("SELECT 1 FROM dieta WHERE id_dieta = :diet_id"), {"diet_id": diet_id}).first()
    if found is None:
        raise AppError(404, "NO_ENCONTRADO", "La dieta no existe.")


def _compute(db: Connection, mongo_db: Database, diet_id: int) -> dict:
    """Calcula la disponibilidad a partir de menús aprobados y fichas nutricionales."""
    rows = db.execute(
        text(
            """
            SELECT m.id_menu, ma.id_alimento, a.nivel_calorico
            FROM menu m
            LEFT JOIN menu_alimento ma ON ma.id_menu = m.id_menu
            LEFT JOIN alimento a ON a.id_alimento = ma.id_alimento
            WHERE m.id_dieta = :diet_id AND m.estado = 'aprobado'
            ORDER BY m.id_menu, ma.id_alimento
            """
        ),
        {"diet_id": diet_id},
    ).mappings().all()

    foods_by_menu: dict[int, list[int]] = {}
    level_by_food: dict[int, str] = {}
    for row in rows:
        foods = foods_by_menu.setdefault(row["id_menu"], [])
        if row["id_alimento"] is not None:
            foods.append(row["id_alimento"])
            level_by_food[row["id_alimento"]] = row["nivel_calorico"]

    kcal_by_food = _load_kcal(mongo_db, level_by_food)
    menu_kcal = []
    for foods in foods_by_menu.values():
        known = [kcal_by_food[food] for food in foods if food in kcal_by_food]
        if known:
            menu_kcal.append(sum(known))

    levels = Counter(level_by_food.values())
    return {
        "id_dieta": diet_id,
        "menus_aprobados": len(foods_by_menu),
        "kcal_promedio_por_menu": metrics.rounded(fmean(menu_kcal)) if menu_kcal else None,
        "kcal_minimo": metrics.rounded(min(menu_kcal)) if menu_kcal else None,
        "kcal_maximo": metrics.rounded(max(menu_kcal)) if menu_kcal else None,
        "alimentos_sin_ficha": sum(1 for food in level_by_food if food not in kcal_by_food),
        "alimentos_por_nivel": [{"nivel_calorico": level, "alimentos": levels.get(level, 0)} for level in LEVELS],
        "calculado_en": db.execute(text("SELECT date_trunc('second', LOCALTIMESTAMP)")).scalar_one().isoformat(),
    }


def _load_kcal(mongo_db: Database, food_ids) -> dict[int, float]:
    """Devuelve las calorías disponibles para los alimentos indicados."""
    ids = sorted(food_ids)
    if not ids:
        return {}
    try:
        documents = list(mongo_db[COLLECTION].find({"id_alimento": {"$in": ids}}, {"_id": 0}))
    except PyMongoError as error:
        logger.warning("No se pudieron leer las fichas para la disponibilidad calórica", exc_info=True)
        raise AppError(
            503, "FICHAS_NO_DISPONIBLES", "No se pudieron leer las fichas nutricionales. Inténtelo de nuevo en unos segundos."
        ) from error
    kcal = {}
    for document in documents:
        data = metrics.nutrition_from_sheet(document.get("informacion_nutricional"))
        if data is not None and data.kcal is not None:
            kcal[document["id_alimento"]] = data.kcal
    return kcal
