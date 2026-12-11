"""Caché cache-aside sobre Redis."""
import json
import logging
from collections.abc import Callable
from datetime import date, datetime
from decimal import Decimal
from typing import Any

from redis.exceptions import RedisError

from app.core.redis import get_redis

logger = logging.getLogger(__name__)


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


def cached(key: str, ttl_seconds: int, loader: Callable[[], Any]) -> tuple[Any, bool]:
    """Patrón cache-aside. Devuelve ``(valor, desde_cache)``."""
    value = cache_get(key)
    if value is not None:
        return value, True
    value = loader()
    cache_set(key, value, ttl_seconds)
    return value, False
