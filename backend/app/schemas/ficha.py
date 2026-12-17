import math
from typing import Annotated, Any

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field


def _require_number(value: object) -> object:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError("Debe ser un número.")
    if isinstance(value, float) and not math.isfinite(value):
        raise ValueError("Debe ser un número finito.")
    return value


NonNegativeNumber = Annotated[float, BeforeValidator(_require_number), Field(ge=0)]


class MacronutrientsIn(BaseModel):
    model_config = ConfigDict(extra="allow")

    proteinas: NonNegativeNumber
    carbohidratos: NonNegativeNumber
    grasas: NonNegativeNumber


class NutritionInformationIn(BaseModel):
    model_config = ConfigDict(extra="allow")

    calorias_totales: NonNegativeNumber
    macronutrientes: MacronutrientsIn


class SheetIn(BaseModel):
    informacion_nutricional: NutritionInformationIn


class SheetOut(BaseModel):
    id_alimento: int
    informacion_nutricional: dict[str, Any]