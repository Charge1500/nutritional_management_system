"""Crea el primer administrador en una base vacía (producción).

Uso (dentro del contenedor de la API):
    docker compose -f docker-compose.prod.yml run --rm -e ADMIN_EMAIL=correo@dominio.com \
        -e ADMIN_NAME="Nombre Apellido" api python database/create_admin.py

La contraseña se pide por teclado (no se guarda en el repositorio ni en el historial).
"""
import getpass
import os
import sys

from sqlalchemy import text

from app.core.postgres import engine
from app.core.security import hash_password


def main() -> int:
    email = os.getenv("ADMIN_EMAIL")
    name = os.getenv("ADMIN_NAME", "Administrador")
    if not email:
        print("Falta ADMIN_EMAIL.")
        return 1
    password = os.getenv("ADMIN_PASSWORD") or getpass.getpass("Contraseña del administrador: ")
    if len(password) < 10:
        print("La contraseña debe tener al menos 10 caracteres.")
        return 1
    with engine.connect() as conn:
        if conn.execute(text("SELECT 1 FROM administrador LIMIT 1")).first():
            print("Ya existe un administrador; no se crea otro.")
            return 1
        id_usuario = conn.execute(
            text(
                "INSERT INTO usuario (nombre, email, contrasena) "
                "VALUES (:nombre, :email, :contrasena) RETURNING id_usuario"
            ),
            {"nombre": name, "email": email, "contrasena": hash_password(password)},
        ).scalar_one()
        conn.execute(text("INSERT INTO administrador (id_usuario) VALUES (:id)"), {"id": id_usuario})
        conn.commit()
    print(f"Administrador creado con id {id_usuario}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
