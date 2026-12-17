"""Respuesta de la disponibilidad calórica de una dieta."""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class LevelCountOut(BaseModel):
    nivel_calorico: Literal["bajo", "medio", "alto"]
    alimentos: int


class DietAvailabilityOut(BaseModel):
    id_dieta: int
    menus_aprobados: int
    kcal_promedio_por_menu: float | None
    kcal_minimo: float | None
    kcal_maximo: float | None
    alimentos_sin_ficha: int
    alimentos_por_nivel: list[LevelCountOut]
    calculado_en: datetime
    desde_cache: bool
