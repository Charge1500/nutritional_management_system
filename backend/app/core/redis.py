from functools import lru_cache

import redis
from redis.backoff import NoBackoff
from redis.retry import Retry

from app.core.config import settings

# La caché es opcional; limita la espera si Redis no responde.
SOCKET_TIMEOUT_SECONDS = 0.5


@lru_cache
def get_redis() -> redis.Redis:
    """Crea el cliente compartido de Redis."""
    return redis.Redis(
        host=settings.redis_host,
        port=settings.redis_port,
        decode_responses=True,
        socket_connect_timeout=SOCKET_TIMEOUT_SECONDS,
        socket_timeout=SOCKET_TIMEOUT_SECONDS,
        health_check_interval=30,
        # Desactiva los reintentos predeterminados de redis-py.
        retry=Retry(NoBackoff(), 0),
    )
