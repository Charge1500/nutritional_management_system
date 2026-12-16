"""Caché cache-aside sobre Redis."""
import json
import logging
import time
import uuid
from collections.abc import Callable
from datetime import date, datetime
from decimal import Decimal
from typing import Any

from redis.exceptions import RedisError

from app.core.redis import get_redis

logger = logging.getLogger(__name__)

# Tiempos de espera para single-flight.
LOCK_SECONDS = 15
WAIT_SECONDS = 5.0
POLL_SECONDS = 0.05


def _json_default(value: Any) -> Any:
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, Decimal):
        return float(value)
    raise TypeError(f"No se puede guardar en caché un {type(value).__name__}.")


def cache_get(key: str) -> Any | None:
    """Devuelve el valor guardado o None si no existe o Redis no responde."""
    try:
        raw = get_redis().get(key)
    except RedisError:
        logger.warning("Redis no responde al leer %s", key, exc_info=True)
        return None
    if raw is None:
        return None
    try:
        return json.loads(raw)
    except ValueError:
        logger.warning("Valor ilegible en la caché para %s; se ignora", key)
        return None


def cache_set(key: str, value: Any, ttl_seconds: int) -> None:
    """Guarda el valor con caducidad; si Redis falla, no pasa nada."""
    try:
        get_redis().set(key, json.dumps(value, default=_json_default), ex=ttl_seconds)
    except RedisError:
        logger.warning("Redis no responde al guardar %s", key, exc_info=True)


def cache_delete(*keys: str) -> None:
    """Invalida una o varias claves; si Redis falla, no pasa nada."""
    try:
        get_redis().delete(*keys)
    except RedisError:
        logger.warning("Redis no responde al invalidar %s", keys, exc_info=True)


def cached(
    key: str, ttl_seconds: int, loader: Callable[[], Any], *, single_flight: bool = False
) -> tuple[Any, bool]:
    """Patrón cache-aside. Devuelve ``(valor, desde_cache)``.

    Con ``single_flight``, una sola petición calcula el valor cuando la clave no está en Redis.
    """
    value = cache_get(key)
    if value is not None:
        return value, True
    if single_flight:
        return _load_once(key, ttl_seconds, loader)
    return _load_and_store(key, ttl_seconds, loader), False


def _load_and_store(key: str, ttl_seconds: int, loader: Callable[[], Any]) -> Any:
    value = loader()
    cache_set(key, value, ttl_seconds)
    return value


def _load_once(key: str, ttl_seconds: int, loader: Callable[[], Any]) -> tuple[Any, bool]:
    """Calcula bajo un candado; si Redis falla, continúa sin él."""
    lock_key = f"lock:{key}"
    token = uuid.uuid4().hex
    deadline = time.monotonic() + WAIT_SECONDS
    while True:
        taken = _take_lock(lock_key, token)
        if taken is not False:
            break
        time.sleep(POLL_SECONDS)
        value = cache_get(key)
        if value is not None:
            return value, True
        if time.monotonic() >= deadline:
            taken = None
            break
    try:
        if taken:
            value = cache_get(key)
            if value is not None:
                return value, True
        return _load_and_store(key, ttl_seconds, loader), False
    finally:
        if taken:
            _release_lock(lock_key, token)


def _take_lock(lock_key: str, token: str) -> bool | None:
    """True si toma el candado, False si lo tiene otra petición, None si Redis no responde."""
    try:
        return bool(get_redis().set(lock_key, token, nx=True, ex=LOCK_SECONDS))
    except RedisError:
        logger.warning("Redis no responde al tomar el candado %s", lock_key, exc_info=True)
        return None


def _release_lock(lock_key: str, token: str) -> None:
    """Suelta el candado si todavía pertenece a esta petición."""
    try:
        client = get_redis()
        if client.get(lock_key) == token:
            client.delete(lock_key)
    except RedisError:
        logger.warning("Redis no responde al soltar el candado %s", lock_key, exc_info=True)
