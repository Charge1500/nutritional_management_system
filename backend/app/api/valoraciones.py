from fastapi import APIRouter, Depends, Query
from sqlalchemy.engine import Connection

from app.core.deps import get_current_user, require_role
from app.core.postgres import get_db
from app.schemas.valoracion import ValuationBasicOut, ValuationIn, ValuationOut
from app.services import valoracion_service

router = APIRouter(tags=["Valoraciones"])


@router.get("/pacientes/{patient_id}/valoraciones", response_model=list[ValuationOut])
def list_patient_valuations(
    patient_id: int,
    diet_id: int | None = Query(default=None, alias="id_dieta"),
    recent: bool = Query(default=False, alias="recientes"),
    db: Connection = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    """Valoraciones de un paciente; con ``recientes=true``, las 10 últimas (desde Redis)."""
    return valoracion_service.list_patient_valuations(db, user, patient_id, diet_id, recent)


@router.get("/valoraciones", response_model=list[ValuationOut])
def list_valuations(
    patient_id: int | None = Query(default=None, alias="id_paciente"),
    diet_id: int | None = Query(default=None, alias="id_dieta"),
    db: Connection = Depends(get_db),
    user: dict = Depends(require_role("nutricionista")),
):
    """Valoraciones de los pacientes de las dietas que atiende el nutricionista."""
    return valoracion_service.list_valuations(db, user, patient_id, diet_id)


@router.post("/valoraciones", response_model=ValuationBasicOut, status_code=201)
def create_valuation(
    data: ValuationIn,
    db: Connection = Depends(get_db),
    user: dict = Depends(require_role("nutricionista")),
):
    """Crea una valoración ordinaria sobre una asignación."""
    return valoracion_service.create_valuation(
        db, user, data.id_menu_asignado, data.puntuacion, data.observaciones
    )
