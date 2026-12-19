"""Security utilities: API Key auth, WebSocket token auth, strict CORS, and rate limiting."""

import secrets

from fastapi import Depends, FastAPI, HTTPException, Request, Security, WebSocket, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.security import APIKeyHeader
from limits import parse as parse_rate_limit
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.responses import Response

from app.core.config import Settings, get_settings

api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)


def create_limiter(rate_limit_per_minute: int) -> Limiter:
    """Create a SlowAPI rate limiter configured with per-minute default limit."""
    return Limiter(
        key_func=get_remote_address,
        default_limits=[f"{rate_limit_per_minute}/minute"],
    )


def verify_api_key(
    api_key: str | None = Security(api_key_header),
    settings: Settings = Depends(get_settings),  # noqa: B008
) -> str:
    """Validate X-API-Key header using constant-time comparison."""
    if not api_key or not secrets.compare_digest(api_key, settings.api_key):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing API key.",
            headers={"WWW-Authenticate": "ApiKey"},
        )
    return api_key


def extract_ws_token(websocket: WebSocket) -> str | None:
    """Extract WebSocket auth token from query parameter or headers."""
    query_token = websocket.query_params.get("token")
    if query_token:
        return query_token

    header_token = websocket.headers.get("x-ws-token")
    if header_token:
        return header_token

    auth_header = websocket.headers.get("authorization")
    if auth_header and auth_header.lower().startswith("bearer "):
        return auth_header[7:].strip()

    return None


def verify_ws_token(websocket: WebSocket, settings: Settings) -> bool:
    """Validate WebSocket connection token using constant-time comparison."""
    token = extract_ws_token(websocket)
    if not token:
        return False
    return secrets.compare_digest(token, settings.ws_token)


def configure_cors(app: FastAPI, settings: Settings) -> None:
    """Attach strict CORS middleware allowing only explicitly configured origins."""
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["X-API-Key", "X-WS-Token", "Authorization", "Content-Type"],
    )


def rate_limit_exceeded_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    """Return structured JSON 429 response when rate limit is exceeded."""
    return JSONResponse(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        content={
            "detail": "Rate limit exceeded. Please slow down.",
            "limit": str(exc.detail),
        },
    )


class GlobalRateLimitMiddleware(BaseHTTPMiddleware):
    """Enforces per-client rate limiting across all HTTP routes including nested routers."""

    def __init__(self, app: FastAPI, limiter: Limiter, rate_limit_per_minute: int) -> None:
        super().__init__(app)
        self._limiter = limiter
        self._rate_limit_str = f"{rate_limit_per_minute}/minute"
        self._limit_item = parse_rate_limit(self._rate_limit_str)

    async def dispatch(
        self, request: Request, call_next: RequestResponseEndpoint
    ) -> Response:
        """Apply rate limiting to non-preflight HTTP requests."""
        if not self._limiter.enabled or request.method == "OPTIONS":
            return await call_next(request)

        client_key = self._limiter._key_func(request)
        allowed = self._limiter._limiter.hit(self._limit_item, client_key)
        if not allowed:
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={
                    "detail": "Rate limit exceeded. Please slow down.",
                    "limit": self._rate_limit_str,
                },
                headers={"Retry-After": "60"},
            )

        return await call_next(request)


def configure_rate_limiting(app: FastAPI, settings: Settings) -> Limiter:
    """Attach SlowAPI limiter state, exception handler, and global rate-limit middleware."""
    limiter = create_limiter(settings.rate_limit_per_minute)
    app.state.limiter = limiter
    app.add_exception_handler(RateLimitExceeded, rate_limit_exceeded_handler)  # type: ignore[arg-type]
    app.add_middleware(
        GlobalRateLimitMiddleware,
        limiter=limiter,
        rate_limit_per_minute=settings.rate_limit_per_minute,
    )
    return limiter
