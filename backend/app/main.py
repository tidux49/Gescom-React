from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient

from app import analytics, error_tracker
from app.config import settings
from app.routes import clients as clients_router
from app.routes import commandes as commandes_router
from app.routes import factures as factures_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    client = AsyncIOMotorClient(settings.mongo_url)
    app.state.mongo = client
    app.state.db = client[settings.mongo_db]
    db = app.state.db

    # Index clients
    await db.clients.create_index("email", sparse=True)
    await db.clients.create_index("siret", sparse=True)
    await db.clients.create_index("nom")
    await db.clients.create_index([("nom", 1), ("ville", 1)])

    # Index commandes
    await db.commandes.create_index("client_id")
    await db.commandes.create_index("statut")
    await db.commandes.create_index("reference", unique=True, sparse=True)
    await db.commandes.create_index([("date_commande", -1)])

    # Index factures
    await db.factures.create_index("client_id")
    await db.factures.create_index("commande_id")
    await db.factures.create_index("statut")
    await db.factures.create_index("numero", unique=True, sparse=True)
    await db.factures.create_index([("date_emission", -1)])
    await db.factures.create_index("date_echeance")

    try:
        yield
    finally:
        client.close()


app = FastAPI(
    title=settings.project_name,
    lifespan=lifespan,
    # Expose the OpenAPI spec under the /api prefix so it's reachable
    # through Vite's /api proxy from the preview URL. The orchestrator's
    # Routes panel reads this to auto-discover the app's endpoints.
    openapi_url="/api/openapi.json",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Builder-internal: tracks runtime errors so the App Builder can surface them
# as a "Send to agent" popup. Safe to keep in production builds; it has a
# fixed in-memory ring buffer and only adds /api/__app_errors routes.
error_tracker.install(app)

# Builder-internal: lightweight request analytics powering the Backend /
# Analytics tab. Records every request to a capped Mongo collection;
# /api/__analytics/summary serves aggregates the orchestrator proxies.
# Internal routes (/api/__*, /docs, etc.) are skipped automatically.
analytics.install(app)

# Modules métier
app.include_router(clients_router.router)
app.include_router(commandes_router.router)
app.include_router(factures_router.router)


@app.get("/api/health")
async def health():
    return {"status": "ok", "project": settings.project_name}


@app.get("/api/hello")
async def hello():
    db = app.state.db
    await db.greetings.update_one(
        {"_id": "default"},
        {
            "$inc": {"count": 1},
            "$setOnInsert": {"message": f"hello from {settings.project_name}"},
        },
        upsert=True,
    )
    doc = await db.greetings.find_one({"_id": "default"})
    return {"message": doc["message"], "count": doc["count"]}
