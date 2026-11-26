from fastapi import Request
from fastapi.responses import JSONResponse

from app.errors.app_error import AppError


async def app_error_handler(request: Request, exc: Exception):
    if not isinstance(exc, AppError):
        raise exc

    return JSONResponse(
        status_code=exc.status,
        content={"detail": exc.message},
    )
