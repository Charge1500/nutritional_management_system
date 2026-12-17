from fastapi import APIRouter, Depends, Request
from sqlalchemy.engine import Connection

from app.core.deps import get_current_user
from app.core.login_rate_limit import (
    clear_login_failures,
    register_login_attempt,
)
from app.core.postgres import get_db
from app.schemas.auth import LoginIn, TokenOut, UsuarioOut
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Autenticación"])


@router.post("/login", response_model=TokenOut)
def login(request: Request, datos: LoginIn, db: Connection = Depends(get_db)):
    client_ip = request.client.host if request.client else None
    register_login_attempt(datos.identificador, client_ip)
    token, usuario = auth_service.login(db, datos.identificador, datos.contrasena)
    clear_login_failures(datos.identificador, client_ip)
    # response_model=TokenOut filtra el diccionario: la contraseña NO sale.
    return {"access_token": token, "usuario": usuario}


@router.get("/me", response_model=UsuarioOut)
def me(usuario: dict = Depends(get_current_user)):
    return usuario
