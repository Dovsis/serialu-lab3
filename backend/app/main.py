from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from sqlalchemy import text
from sqlalchemy.orm import Session

from app import models  # noqa: F401  - importuojam, kad Base "pamatytu" visas lenteles
from app.config import settings
from app.database import Base, engine, get_db
from app.errors import register_error_handlers
from app.routers import auth, dashboard, episodes, reviews, series, users
from app.spa import mount_frontend


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Paleidus serveri sukuriamos lenteles, kuriu DB dar nera
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="Serialų apžvalgų API",
    description="REST API serialams, jų epizodams ir naudotojų apžvalgoms valdyti.",
    version="1.0.0",
    lifespan=lifespan,
)

register_error_handlers(app)


@app.get("/health", tags=["System"], summary="Patikrinti, ar API ir DB veikia")
def health(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected"}


# Visi resursu endpoint'ai po /api prefiksu
app.include_router(auth.router, prefix="/api")
app.include_router(series.router, prefix="/api")
app.include_router(episodes.router, prefix="/api")
app.include_router(reviews.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")
app.include_router(users.router, prefix="/api")

# React aplikacija (tik kai nurodytas FRONTEND_DIST, pvz. Render). Registruojama PASKUTINE,
# kad "pagauk viska" marsrutas neuzgozetu API.
if settings.frontend_dist:
    mount_frontend(app, settings.frontend_dist)
