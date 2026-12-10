"""
Globalus klaidu apdorojimas.

  400 Bad Request           - body nera validus JSON (sintakses klaida), pvz. {"title":
  422 Unprocessable Entity  - JSON validus, bet neatitinka schemos, pvz. {"rating": 11}

Saugos tinklas (jei kas nors praslystu pro validacija) - niekada negrazinam 500:
  DataError        -> 422  (pvz. reiksme netelpa i DB stulpeli)
  IntegrityError   -> 409  (pvz. unikalumo pazeidimas)
  OperationalError -> 503  (DB nepasiekiama)
  kita             -> 500 JSON formatu (paskutine gynybos linija)
"""
import logging

from fastapi import FastAPI, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import DataError, IntegrityError, OperationalError

logger = logging.getLogger("serialai")


def _error(code: int, detail) -> JSONResponse:
    return JSONResponse(status_code=code, content={"detail": detail})


async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors = exc.errors()
    if any(err["type"] == "json_invalid" for err in errors):
        return _error(status.HTTP_400_BAD_REQUEST, "Malformed JSON in request body")
    return _error(status.HTTP_422_UNPROCESSABLE_ENTITY, jsonable_encoder(errors))


async def data_error_handler(request: Request, exc: DataError):
    logger.warning("DataError on %s %s: %s", request.method, request.url.path, exc.orig)
    return _error(status.HTTP_422_UNPROCESSABLE_ENTITY, "Invalid data value")


async def integrity_error_handler(request: Request, exc: IntegrityError):
    logger.warning("IntegrityError on %s %s: %s", request.method, request.url.path, exc.orig)
    return _error(status.HTTP_409_CONFLICT, "Data conflicts with existing records")


async def operational_error_handler(request: Request, exc: OperationalError):
    logger.error("Database unavailable: %s", exc.orig)
    return _error(status.HTTP_503_SERVICE_UNAVAILABLE, "Database unavailable")


async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return _error(status.HTTP_500_INTERNAL_SERVER_ERROR, "Internal server error")


def register_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(RequestValidationError, validation_exception_handler)
    app.add_exception_handler(DataError, data_error_handler)
    app.add_exception_handler(IntegrityError, integrity_error_handler)
    app.add_exception_handler(OperationalError, operational_error_handler)
    app.add_exception_handler(Exception, unhandled_exception_handler)
