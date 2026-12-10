"""
Puslapiavimas: ?page=2&page_size=10

Atsakyme grazinami elementai, bendras kiekis ir hypermedia nuorodos
first / prev / next / last. Nuorodos islaiko filtrus (pvz. ?genre=Drama).
"""
import math
from typing import Annotated

from fastapi import Query, Request
from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

PageParam = Annotated[int, Query(ge=1, le=100_000, description="Puslapio numeris (nuo 1)")]
PageSizeParam = Annotated[int, Query(ge=1, le=100, description="Elementų kiekis puslapyje (1–100)")]


def _href(request: Request, page: int) -> str:
    url = request.url.include_query_params(page=page)
    return f"{url.path}?{url.query}"


def paginate(db: Session, stmt: Select, request: Request, page: int, page_size: int) -> dict:
    total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery()))
    items = db.scalars(stmt.offset((page - 1) * page_size).limit(page_size)).all()
    total_pages = max(1, math.ceil(total / page_size))

    links = {
        "self": {"href": _href(request, page)},
        "first": {"href": _href(request, 1)},
        "last": {"href": _href(request, total_pages)},
    }
    if page > 1:
        links["prev"] = {"href": _href(request, min(page - 1, total_pages))}
    if page < total_pages:
        links["next"] = {"href": _href(request, page + 1)}

    return {
        "items": items,
        "page": page,
        "page_size": page_size,
        "total_items": total,
        "total_pages": total_pages,
        "links": links,
    }
