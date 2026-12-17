import hashlib
import logging

from redis.exceptions import RedisError

from app.core.errors import AppError
from app.core.redis import get_redis

logger = logging.getLogger(__name__)

MAX_FAILED_ATTEMPTS = 5
WINDOW_SECONDS = 15 * 60


def _unavailable() -> AppError:
    return AppError(503, "LIMITADOR_NO_DISPONIBLE", "El inicio de sesión no está disponible temporalmente.")


def _key(identifier: str, client_ip: str | None) -> str:
    identity = f"{(client_ip or 'unknown').strip()}\0{identifier.strip().casefold()}"
    digest = hashlib.sha256(identity.encode("utf-8")).hexdigest()
    return f"auth:login:failures:{digest}"


def register_login_attempt(identifier: str, client_ip: str | None) -> None:
    key = _key(identifier, client_ip)
    try:
        redis = get_redis()
        pipeline = redis.pipeline(transaction=True)
        pipeline.incr(key)
        pipeline.expire(key, WINDOW_SECONDS)
        attempts, _ = pipeline.execute()
    except RedisError:
        logger.warning("Redis no responde al registrar un intento de inicio de sesión", exc_info=True)
        raise _unavailable()
    if attempts > MAX_FAILED_ATTEMPTS:
        raise AppError(429, "LIMITE_LOGIN", "Demasiados intentos fallidos. Inténtelo más tarde.")


def clear_login_failures(identifier: str, client_ip: str | None) -> None:
    try:
        get_redis().delete(_key(identifier, client_ip))
    except RedisError:
        logger.warning("Redis no responde al limpiar intentos de inicio de sesión", exc_info=True)
