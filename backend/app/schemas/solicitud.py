from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.schemas.catalogo import UserSummary
from app.schemas.valoracion import ValuationBasicOut, clean_optional_text

RequestType = Literal["revalorizacion", "nutricionista"]
RequestSubtype = Literal["menu", "alimento"]
RequestState = Literal["pendiente", "atendida"]


def _require_text(value: str) -> str:
    value = value.strip()
    if not value:
        raise ValueError("Debe escribir la descripción.")
    return value


class RevaluationRequestIn(BaseModel):
    id_destinatario: int
    descripcion: str = Field(max_length=2000)

    _clean_description = field_validator("descripcion")(_require_text)


class NutritionistRequestIn(BaseModel):
    id_destinatario: int
    tipo: RequestSubtype
    descripcion: str = Field(max_length=2000)

    _clean_description = field_validator("descripcion")(_require_text)


class AttendRequestIn(BaseModel):
    """Datos para atender una solicitud. Solo la revalorización los necesita."""

    id_menu_asignado: int | None = None
    puntuacion: int | None = Field(default=None, ge=1, le=100)
    observaciones: str | None = None

    _clean_observations = field_validator("observaciones")(clean_optional_text)


class RequestOut(BaseModel):
    id_solicitud: int
    tipo: RequestType
    subtipo: RequestSubtype | None = None
    remitente: UserSummary
    destinatario: UserSummary
    fecha_solicitud: datetime
    estado: RequestState
    descripcion: str | None = None
    id_valoracion: int | None = None


class AttendRequestOut(BaseModel):
    solicitud: RequestOut
    valoracion: ValuationBasicOut | None = None
