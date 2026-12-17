from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel

from app.schemas.menu import EstadoMenu, MenuFoodOut, OrigenMenu
from app.schemas.catalogo import UserSummary

ResultadoConsumo = Literal["aceptado", "rechazado"]


class AssignmentIn(BaseModel):
    id_menu: int
    id_paciente: int
    fecha_asignacion: date | None = None 


class AssignmentOut(BaseModel):
    id_menu_asignado: int
    id_menu: int
    id_paciente: int
    id_nutricionista: int
    fecha_asignacion: date


class AssignedMenuOut(BaseModel):
    id_menu: int
    nombre_menu: str
    estado: EstadoMenu
    origen: OrigenMenu


class AssignedDietOut(BaseModel):
    id_dieta: int
    nombre_dieta: str
    programa: str


class AssignmentItemOut(AssignmentOut):
    nutricionista: UserSummary
    menu: AssignedMenuOut
    dieta: AssignedDietOut


class ConsumptionIn(BaseModel):
    id_alimento: int
    resultado: ResultadoConsumo
    fecha_hora: datetime | None = None 


class ConsumptionOut(BaseModel):
    id_consumo: int
    id_menu_asignado: int
    id_alimento: int
    fecha_hora: datetime
    resultado: ResultadoConsumo


class AssignmentDetailOut(AssignmentItemOut):
    alimentos: list[MenuFoodOut]
    consumos: list[ConsumptionOut]


class ConsumedFoodOut(BaseModel):
    id_alimento: int
    nombre_alimento: str
    nivel_calorico: str


class ConsumedMenuOut(BaseModel):
    id_menu: int
    nombre_menu: str


class PatientConsumptionOut(BaseModel):
    id_consumo: int
    id_menu_asignado: int
    fecha_hora: datetime
    resultado: ResultadoConsumo
    alimento: ConsumedFoodOut
    menu: ConsumedMenuOut
