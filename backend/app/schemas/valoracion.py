from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.schemas.catalogo import UserSummary

TipoValoracion = Literal["ordinaria", "revalorizacion"]


def clean_optional_text(value: str | None) -> str | None:
    """Quita espacios sobrantes; un texto vacío equivale a no enviar nada."""
    if value is None:
        return None
    value = value.strip()
    return value or None


class ValuationIn(BaseModel):
    id_menu_asignado: int
    puntuacion: int = Field(ge=1, le=100)
    observaciones: str | None = None

    _clean_observations = field_validator("observaciones")(clean_optional_text)


class ValuationBasicOut(BaseModel):
    id_valoracion: int
    id_menu_asignado: int
    id_nutricionista: int
    fecha: datetime
    puntuacion: int
    observaciones: str | None = None
    tipo: TipoValoracion


class ValuationMenuOut(BaseModel):
    id_menu: int
    nombre_menu: str


class ValuationDietOut(BaseModel):
    id_dieta: int
    nombre_dieta: str


class ValuationOut(ValuationBasicOut):
    paciente: UserSummary
    nutricionista: UserSummary
    menu: ValuationMenuOut
    dieta: ValuationDietOut
