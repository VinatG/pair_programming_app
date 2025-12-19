from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.db.session import engine
from app.db.init_db import init_db

from app.routers.rooms import router as rooms_router
from app.routers.autocomplete import router as autocomplete_router
from app.routers.ws import router as ws_router

app = FastAPI(title = "Pair Programming Prototype API", version = "0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins = settings.cors_origins_list,
    allow_credentials = True,
    allow_methods = ["*"],
    allow_headers = ["*"],
)

@app.on_event("startup")
async def on_startup():
    await init_db(engine)

app.include_router(rooms_router)
app.include_router(autocomplete_router)
app.include_router(ws_router)

@app.get("/health")
async def health():
    return {"ok" : True}
