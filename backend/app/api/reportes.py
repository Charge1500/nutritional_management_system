from fastapi import APIRouter, Depends, Query
from pymongo.database import Database
from sqlalchemy.engine import Connection

from app.core.deps import require_role
from app.core.errors import AppError
from app.core.mongo import get_mongo_db
from app.core.postgres import get_db
from app.schemas.reporte import (
    AutomaticMenuReportOut,
    CaloricCorrelationOut,
    DietComparisonOut,
    MenuPerformanceOut,
    MostUsedFoodOut,
    NivelCalorico,
    ValidatedMenuOut,
)
from app.services import reporte_service

router = APIRouter(prefix="/reportes", tags=["Reportes"])

# Los reportes son de consulta: los ven nutricionistas, el jefe y el administrador.
_viewer = require_role("nutricionista", "admin")


def _parse_diet_ids(raw: str) -> list[int]:
    """Convierte ``"1,2,3"`` en ``[1, 2, 3]`` (sin repetidos y en el orden pedido)."""
    try:
        ids = [int(part) for part in raw.split(",") if part.strip()]
    except ValueError:
        ids = []
    if not ids or any(diet_id <= 0 for diet_id in ids):
        raise AppError(
            422, "DATOS_INVALIDOS", "Revise los campos marcados.",
            {"ids_dieta": "Indique ids de dieta enteros separados por comas, por ejemplo 1,2,3."},
        )
    return list(dict.fromkeys(ids))


@router.get("/menus-automaticos", response_model=list[AutomaticMenuReportOut])
def automatic_menus(
    id_dieta: int = Query(),
    db: Connection = Depends(get_db),
    user: dict = Depends(_viewer),
):
    """Reporte 1: menús generados automáticamente para una dieta."""
    return reporte_service.automatic_menus(db, id_dieta)


@router.get("/alimentos-mas-utilizados", response_model=list[MostUsedFoodOut])
def most_used_foods(
    id_dieta: int = Query(),
    limite: int = Query(default=10, ge=1, le=100),
    nivel_calorico: NivelCalorico | None = Query(default=None),
    id_grupo: int | None = Query(default=None),
    db: Connection = Depends(get_db),
    user: dict = Depends(_viewer),
):
    """Reporte 2: alimentos más utilizados en los menús finales de una dieta."""
    return reporte_service.most_used_foods(db, id_dieta, limite, nivel_calorico, id_grupo)


@router.get("/menus-validados", response_model=list[ValidatedMenuOut])
def validated_menus(
    id_revisor: int = Query(),
    db: Connection = Depends(get_db),
    user: dict = Depends(_viewer),
):
    """Reporte 3: menús validados por un revisor."""
    return reporte_service.validated_menus(db, id_revisor)


@router.get("/desempeno-menu", response_model=MenuPerformanceOut)
def menu_performance(
    id_menu: int = Query(),
    id_paciente: int | None = Query(default=None),
    db: Connection = Depends(get_db),
    mongo_db: Database = Depends(get_mongo_db),
    user: dict = Depends(_viewer),
):
    """Reporte 4: desempeño nutricional de los pacientes ante un menú."""
    return reporte_service.menu_performance(db, mongo_db, id_menu, id_paciente)


@router.get("/comparacion-dietas", response_model=list[DietComparisonOut])
def compare_diets(
    ids_dieta: str = Query(),
    tolerancia: float = Query(default=5, ge=0, le=100),
    db: Connection = Depends(get_db),
    mongo_db: Database = Depends(get_mongo_db),
    user: dict = Depends(_viewer),
):
    """Reporte 5: comparación de los menús finales de varias dietas."""
    return reporte_service.compare_diets(db, mongo_db, _parse_diet_ids(ids_dieta), tolerancia)


@router.get("/correlacion-calorica", response_model=CaloricCorrelationOut)
def caloric_correlation(
    id_dieta: int | None = Query(default=None),
    min_consumos: int = Query(default=1, ge=1),
    db: Connection = Depends(get_db),
    user: dict = Depends(_viewer),
):
    """Reporte 6: correlación calórica, alimentos más rechazados y revalorizaciones frente a la sala."""
    return reporte_service.caloric_correlation(db, id_dieta, min_consumos)
