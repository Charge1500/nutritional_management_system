import math
from collections.abc import Mapping, Sequence
from dataclasses import dataclass

PREPARATION_TYPES = ("entrante", "plato_fuerte", "postre", "bebida")
LEVEL_CODE = {"bajo": 1, "medio": 2, "alto": 3}
LEVEL_BY_CODE = {code: level for level, code in LEVEL_CODE.items()}
KCAL_PER_GRAM = {"proteinas": 4, "carbohidratos": 4, "grasas": 9}


@dataclass(frozen=True)
class Nutrition:
    """Datos nutricionales de un alimento tomados de su ficha."""

    kcal: float | None = None
    proteinas: float | None = None
    carbohidratos: float | None = None
    grasas: float | None = None

    @property
    def has_macros(self) -> bool:
        return None not in (self.proteinas, self.carbohidratos, self.grasas)


def _number(value) -> float | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return float(value)


def nutrition_from_sheet(info: Mapping | None) -> Nutrition | None:
    """Extrae calorías y macronutrientes de ``informacion_nutricional``.

    Entiende el formato definitivo (``calorias_totales`` y ``macronutrientes``) y
    el formato plano anterior (``calorias``, ``proteinas``, ``carbohidratos``, ``grasas``).
    """
    if not info:
        return None
    kcal = _number(info.get("calorias_totales", info.get("calorias")))
    macros = info.get("macronutrientes")
    source = macros if isinstance(macros, Mapping) else info
    return Nutrition(
        kcal=kcal,
        proteinas=_number(source.get("proteinas")),
        carbohidratos=_number(source.get("carbohidratos")),
        grasas=_number(source.get("grasas")),
    )


def rounded(value: float | None, digits: int = 1) -> float | None:
    return None if value is None else round(float(value), digits)


def acceptance_rate(accepted: int, total: int) -> float | None:
    """Tasa de aceptación = aceptados / total × 100 (None si no hubo consumos)."""
    return rounded(100 * accepted / total) if total else None


def rejection_rate(accepted: int, total: int) -> float | None:
    """Tasa de rechazo = 100 − tasa de aceptación."""
    return rounded(100 - 100 * accepted / total) if total else None


def mean(values: Sequence[float]) -> float | None:
    return sum(values) / len(values) if values else None


def mean_level(levels: Sequence[str]) -> float | None:
    """Nivel calórico medio de un conjunto de alimentos (bajo=1, medio=2, alto=3)."""
    return mean([LEVEL_CODE[level] for level in levels])


def level_band(level_mean: float) -> str:
    """Nivel calórico (bajo, medio o alto) al que equivale un nivel medio."""
    return LEVEL_BY_CODE[min(3, max(1, int(level_mean + 0.5)))]


def pearson(xs: Sequence[float], ys: Sequence[float]) -> float | None:
    """Coeficiente de correlación de Pearson; None si hay menos de 2 puntos o no hay variación."""
    n = len(xs)
    if n < 2 or n != len(ys):
        return None
    mean_x, mean_y = sum(xs) / n, sum(ys) / n
    sxx = sum((x - mean_x) ** 2 for x in xs)
    syy = sum((y - mean_y) ** 2 for y in ys)
    if sxx < 1e-12 or syy < 1e-12:
        return None
    sxy = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, ys))
    return max(-1.0, min(1.0, sxy / math.sqrt(sxx * syy)))


def macro_percentages(proteins: float, carbs: float, fats: float) -> dict[str, float] | None:
    """Reparto porcentual real de las calorías entre macronutrientes (4, 4 y 9 kcal por gramo)."""
    kcal = {
        "proteinas": proteins * KCAL_PER_GRAM["proteinas"],
        "carbohidratos": carbs * KCAL_PER_GRAM["carbohidratos"],
        "grasas": fats * KCAL_PER_GRAM["grasas"],
    }
    total = sum(kcal.values())
    if total <= 0:
        return None
    return {name: rounded(100 * value / total) for name, value in kcal.items()}


def balance_deviation(counts: Mapping[str, int], proportions: Mapping[str, float]) -> float | None:
    """Índice de Desviación de Equilibrio (IDE) de un menú.

    Media de las diferencias absolutas, en puntos porcentuales, entre la proporción
    real de cada tipo de preparación y la que indican los parámetros del menú.
    """
    total = sum(counts.values())
    if total == 0:
        return None
    differences = [
        abs(100 * counts.get(kind, 0) / total - float(proportions.get(kind, 0)))
        for kind in PREPARATION_TYPES
    ]
    return sum(differences) / len(differences)
