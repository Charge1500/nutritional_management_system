from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.engine import Connection

from app.core.deps import get_current_user, require_role
from app.core.errors import AppError
from app.core.postgres import get_db
from app.schemas.auth import UsuarioOut
from app.schemas.menu import UsuarioResumen
from app.schemas.usuario import AccountState, StaffUserIn, UserRole, UserUpdateIn
from app.services import account_service

router = APIRouter(tags=["Usuarios"])


@router.get("/usuarios", response_model=list[UsuarioOut])
def list_users(
    role: UserRole | None = Query(default=None, alias="rol"),
    account_state: AccountState | None = Query(default=None, alias="estado_cuenta"),
    db: Connection = Depends(get_db),
    user: dict = Depends(require_role("admin")),
):
    return account_service.list_users(db, role, account_state)


@router.get("/nutricionistas", response_model=list[UsuarioOut])
def list_nutritionists(db: Connection = Depends(get_db), user: dict = Depends(get_current_user)):
    return account_service.list_nutritionists(db)


@router.get("/revisores", response_model=list[UsuarioResumen])
def list_reviewers(
    db: Connection = Depends(get_db),
    user: dict = Depends(require_role("nutricionista", "admin")),
):
    return account_service.list_reviewers(db)


@router.post("/usuarios", response_model=UsuarioOut, status_code=201)
def create_user(data: StaffUserIn, db: Connection = Depends(get_db), user: dict = Depends(require_role("admin"))):
    return account_service.create_staff_user(db, data.nombre, data.email, data.rol, data.especialidad, data.contrasena)


@router.put("/usuarios/{user_id}", response_model=UsuarioOut)
def update_user(
    user_id: int,
    data: UserUpdateIn,
    db: Connection = Depends(get_db),
    user: dict = Depends(require_role("admin")),
):
    updated = account_service.update_user(db, user_id, data.model_dump(exclude_unset=True, exclude_none=True))
    if updated is None:
        raise AppError(404, "NO_ENCONTRADO", "El usuario no existe.")
    return updated


@router.delete("/usuarios/{user_id}", status_code=204)
def delete_user(
    user_id: int,
    db: Connection = Depends(get_db),
    user: dict = Depends(require_role("admin")),
):
    if not account_service.delete_user(db, user_id):
        raise AppError(404, "NO_ENCONTRADO", "El usuario no existe.")
    return Response(status_code=204)
