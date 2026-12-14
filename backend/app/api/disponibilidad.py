"""Ruta de la disponibilidad calórica de una dieta."""
from fastapi import APIRouter, Depends
from pymongo.database import Database
from sqlalchemy.engine import Connection

from app.core.deps import get_current_user
from app.core.mongo import get_mongo_db
from app.core.postgres import get_db
from app.schemas.disponibilidad import DietAvailabilityOut
from app.services import disponibilidad_service

router = APIRouter(prefix="/dietas", tags=["Dietas"])


@router.get("/{diet_id}/disponibilidad-calorica", response_model=DietAvailabilityOut)
def diet_caloric_availability(
    diet_id: int,
    db: Connection = Depends(get_db),
    mongo_db: Database = Depends(get_mongo_db),
    user: dict = Depends(get_current_user),
):
    return disponibilidad_service.get_availability(db, mongo_db, diet_id)
