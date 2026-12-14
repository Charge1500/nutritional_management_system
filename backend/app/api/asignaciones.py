from fastapi import APIRouter, Depends, Query
from sqlalchemy.engine import Connection

from app.core.deps import get_current_user, require_role
from app.core.postgres import get_db
from app.schemas.asignacion import (
    AssignmentDetailOut,
    AssignmentIn,
    AssignmentItemOut,
    AssignmentOut,
    ConsumptionIn,
    ConsumptionOut,
    PatientConsumptionOut,
)
from app.services import asignacion_service

router = APIRouter(tags=["Asignaciones y consumos"])


@router.post("/asignaciones", response_model=AssignmentOut, status_code=201)
def assign_menu(
    data: AssignmentIn,
    db: Connection = Depends(get_db),
    user: dict = Depends(require_role("nutricionista")),
):
    """Asigna un menú aprobado a un paciente activo inscrito en su dieta."""
    return asignacion_service.assign_menu(db, user, data.id_menu, data.id_paciente, data.fecha_asignacion)


@router.get("/asignaciones/{assignment_id}", response_model=AssignmentDetailOut)
def get_assignment(
    assignment_id: int,
    db: Connection = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    """Detalle de una asignación: menú, alimentos y consumos."""
    return asignacion_service.get_assignment(db, user, assignment_id)


@router.post("/asignaciones/{assignment_id}/consumos", response_model=ConsumptionOut, status_code=201)
def register_consumption(
    assignment_id: int,
    data: ConsumptionIn,
    db: Connection = Depends(get_db),
    user: dict = Depends(require_role("paciente")),
):
    """El paciente registra el consumo de un alimento de su menú asignado."""
    return asignacion_service.register_consumption(
        db, user, assignment_id, data.id_alimento, data.resultado, data.fecha_hora
    )


@router.get("/pacientes/{patient_id}/asignaciones", response_model=list[AssignmentItemOut])
def list_patient_assignments(
    patient_id: int,
    diet_id: int | None = Query(default=None, alias="id_dieta"),
    db: Connection = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    """Menús asignados a un paciente, del más reciente al más antiguo."""
    return asignacion_service.list_patient_assignments(db, user, patient_id, diet_id)


@router.get("/pacientes/{patient_id}/consumos", response_model=list[PatientConsumptionOut])
def list_patient_consumptions(
    patient_id: int,
    db: Connection = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    """Historial de consumos de un paciente."""
    return asignacion_service.list_patient_consumptions(db, user, patient_id)
