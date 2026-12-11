from datetime import datetime
from typing import Literal

from pydantic import BaseModel

from app.schemas.catalogo import UserSummary
from app.schemas.menu import MenuGroupOut, MenuProportionOut, ResultadoRevision

NivelCalorico = Literal["bajo", "medio", "alto"]


class DietRef(BaseModel):
    id_dieta: int
    nombre_dieta: str


# ---- Reporte 1: menús automáticos de una dieta
class GenerationParamsOut(BaseModel):
    cantidad_total_alimentos: int | None = None
    proporciones: list[MenuProportionOut]
    grupos_requeridos: list[MenuGroupOut]


class AutomaticMenuReportOut(BaseModel):
    id_menu: int
    nombre_menu: str
    estado: str
    creador: UserSummary
    fecha_creacion: datetime
    parametros: GenerationParamsOut


# ---- Reporte 2: alimentos más utilizados
class MostUsedFoodOut(BaseModel):
    id_alimento: int
    nombre_alimento: str
    nivel_calorico: NivelCalorico
    grupo: MenuGroupOut
    veces_en_menus: int


# ---- Reporte 3: menús validados por un revisor
class ValidatedMenuOut(BaseModel):
    id_menu: int
    nombre_menu: str
    dieta: DietRef
    num_revision: int
    fecha_revision: datetime
    resultado: ResultadoRevision
    observaciones: str | None = None


# ---- Reporte 4: desempeño ante un menú
class LevelPerformanceOut(BaseModel):
    nivel_calorico: NivelCalorico
    consumos: int
    aceptados: int
    rechazados: int
    tasa_aceptacion: float | None = None


class FoodPerformanceOut(BaseModel):
    id_alimento: int
    nombre_alimento: str
    nivel_calorico: NivelCalorico
    calorias_totales: float | None = None
    consumos: int
    aceptados: int
    tasa_aceptacion: float | None = None


class MenuPerformanceOut(BaseModel):
    id_menu: int
    nombre_menu: str
    id_paciente: int | None = None
    consumos: int
    tasa_aceptacion: float | None = None
    por_nivel_calorico: list[LevelPerformanceOut]
    por_alimento: list[FoodPerformanceOut]


# ---- Reporte 5: comparación entre dietas
class GroupDistributionOut(BaseModel):
    grupo: str
    alimentos: int


class LevelDistributionOut(BaseModel):
    nivel_calorico: NivelCalorico
    alimentos: int


class MacroPercentagesOut(BaseModel):
    proteinas: float
    carbohidratos: float
    grasas: float


class DietComparisonOut(BaseModel):
    id_dieta: int
    nombre_dieta: str
    menus_analizados: int
    distribucion_por_grupo: list[GroupDistributionOut]
    distribucion_por_nivel: list[LevelDistributionOut]
    kcal_promedio_por_menu: float | None = None
    macronutrientes_pct: MacroPercentagesOut | None = None
    ide: float | None = None
    cumple_equilibrio: bool | None = None


# ---- Reporte 6: correlación calórica, rechazos y revalorizaciones
class CorrelationPointOut(BaseModel):
    id_menu: int
    nivel_calorico_medio: float
    puntuacion_promedio: float
    valoraciones: int


class LevelScoreOut(BaseModel):
    nivel_calorico: NivelCalorico
    menus: int
    valoraciones: int
    valoracion_promedio: float | None = None


class DietCorrelationOut(BaseModel):
    id_dieta: int
    nombre_dieta: str
    menus: int
    valoraciones: int
    coeficiente: float | None = None
    puntos: list[CorrelationPointOut]
    por_nivel_calorico: list[LevelScoreOut]


class RejectedFoodOut(BaseModel):
    id_alimento: int
    nombre_alimento: str
    nivel_calorico: NivelCalorico
    creador: UserSummary
    dieta: DietRef
    consumos: int
    rechazos: int
    tasa_rechazo: float


class PatientVsRoomOut(BaseModel):
    """Una medida del paciente frente a la media del resto de su sala."""

    paciente: float | None = None
    sala: float | None = None
    diferencia: float | None = None
    pacientes_sala: int = 0


class RevaluationVsRoomOut(BaseModel):
    id_paciente: int
    nombre: str
    sala: str
    dietas: list[DietRef]
    aceptacion: PatientVsRoomOut
    valoracion: PatientVsRoomOut


class CaloricCorrelationOut(BaseModel):
    id_dieta: int | None = None
    por_dieta: list[DietCorrelationOut]
    top_rechazados: list[RejectedFoodOut]
    revalorizaciones: list[RevaluationVsRoomOut]
