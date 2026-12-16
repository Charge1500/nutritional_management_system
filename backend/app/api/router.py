from fastapi import APIRouter
from app.api import (
    alimentos,
    asignaciones,
    auth,
    dietas,
    disponibilidad,
    fichas,
    grupos,
    menus,
    pacientes,
    reportes,
    solicitudes,
    usuarios,
    valoraciones,
)

api_router = APIRouter()
api_router.include_router(grupos.router)
api_router.include_router(auth.router)
api_router.include_router(dietas.router)
api_router.include_router(disponibilidad.router)
api_router.include_router(menus.router)
api_router.include_router(reportes.router)
api_router.include_router(alimentos.router)
api_router.include_router(fichas.router)
api_router.include_router(pacientes.router)
api_router.include_router(usuarios.router)
api_router.include_router(asignaciones.router)
api_router.include_router(solicitudes.router)
api_router.include_router(valoraciones.router)
