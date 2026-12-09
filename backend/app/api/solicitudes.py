from fastapi import APIRouter, Depends, Query
from sqlalchemy.engine import Connection

from app.core.deps import get_current_user, require_role
from app.core.postgres import get_db
from app.schemas.solicitud import (
    AttendRequestIn,
    AttendRequestOut,
    NutritionistRequestIn,
    RequestOut,
    RequestState,
    RequestType,
    RevaluationRequestIn,
)
from app.services import solicitud_service

router = APIRouter(prefix="/solicitudes", tags=["Solicitudes"])


@router.post("/revalorizacion", response_model=RequestOut, status_code=201)
def create_revaluation_request(
    data: RevaluationRequestIn,
    db: Connection = Depends(get_db),
    user: dict = Depends(require_role("paciente")),
):
    """El paciente solicita una revalorización al nutricionista que elija."""
    return solicitud_service.create_revaluation_request(db, user, data.id_destinatario, data.descripcion)


@router.post("/nutricionista", response_model=RequestOut, status_code=201)
def create_nutritionist_request(
    data: NutritionistRequestIn,
    db: Connection = Depends(get_db),
    user: dict = Depends(require_role("nutricionista")),
):
    """Un nutricionista pide a otro (o al jefe) que cree un menú o un alimento."""
    return solicitud_service.create_nutritionist_request(db, user, data.id_destinatario, data.tipo, data.descripcion)


@router.get("", response_model=list[RequestOut])
def list_requests(
    kind: RequestType | None = Query(default=None, alias="tipo"),
    state: RequestState | None = Query(default=None, alias="estado"),
    received_only: bool = Query(default=False, alias="recibidas"),
    db: Connection = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    """Solicitudes enviadas y recibidas por el usuario actual."""
    return solicitud_service.list_requests(db, user, kind, state, received_only)


@router.post("/{request_id}/atender", response_model=AttendRequestOut)
def attend_request(
    request_id: int,
    data: AttendRequestIn | None = None,
    db: Connection = Depends(get_db),
    user: dict = Depends(require_role("nutricionista")),
):
    """Atiende una solicitud recibida; la revalorización crea además su valoración."""
    data = data or AttendRequestIn()
    return solicitud_service.attend_request(
        db, user, request_id, data.id_menu_asignado, data.puntuacion, data.observaciones
    )
