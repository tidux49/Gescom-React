"""
Module Articles / Catalogue produits.
Inspiré de cArticle, cFamilleArticle, cConditionnement du source WLangage.
"""
from __future__ import annotations

from datetime import UTC, datetime
from typing import Optional, List

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

router = APIRouter(tags=["articles"])


def _oid(v: str) -> ObjectId:
    try:
        return ObjectId(v)
    except Exception:
        raise HTTPException(status_code=400, detail="Identifiant invalide")


def _serialize(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    return doc


# ---------------------------------------------------------------------------
# Schémas — Familles
# ---------------------------------------------------------------------------

class FamilleCreate(BaseModel):
    code: str = Field(..., min_length=1, max_length=20)
    libelle: str = Field(..., min_length=1)
    taux_tva_defaut: float = 20.0


class FamilleUpdate(BaseModel):
    libelle: Optional[str] = None
    taux_tva_defaut: Optional[float] = None


# ---------------------------------------------------------------------------
# Schémas — Articles
# ---------------------------------------------------------------------------

class ArticleCreate(BaseModel):
    code: str = Field(..., min_length=1, max_length=50)
    designation: str = Field(..., min_length=1)
    famille_code: str = ""
    famille_libelle: str = ""
    unite: str = "U"                    # U, KG, L, M, …
    taux_tva: float = 20.0              # 0, 5.5, 10, 20
    prix_achat_ht: float = 0.0
    prix_vente_ht: float = 0.0
    prix_vente_ttc: float = 0.0         # calculé automatiquement
    stock_actuel: float = 0.0
    stock_min: float = 0.0
    stock_max: float = 0.0
    reference_fournisseur: str = ""
    fournisseur_id: str = ""
    fournisseur_nom: str = ""
    description: str = ""
    actif: bool = True


class ArticleUpdate(BaseModel):
    designation: Optional[str] = None
    famille_code: Optional[str] = None
    famille_libelle: Optional[str] = None
    unite: Optional[str] = None
    taux_tva: Optional[float] = None
    prix_achat_ht: Optional[float] = None
    prix_vente_ht: Optional[float] = None
    stock_actuel: Optional[float] = None
    stock_min: Optional[float] = None
    stock_max: Optional[float] = None
    reference_fournisseur: Optional[str] = None
    fournisseur_id: Optional[str] = None
    fournisseur_nom: Optional[str] = None
    description: Optional[str] = None
    actif: Optional[bool] = None


# ---------------------------------------------------------------------------
# Routes Familles
# ---------------------------------------------------------------------------

@router.get("/api/familles-articles")
async def list_familles(request: Request):
    db = request.app.state.db
    cursor = db.familles_articles.find({}).sort("code", 1)
    return [_serialize(doc) async for doc in cursor]


@router.post("/api/familles-articles", status_code=201)
async def create_famille(request: Request, body: FamilleCreate):
    db = request.app.state.db
    existing = await db.familles_articles.find_one({"code": body.code.upper()})
    if existing:
        raise HTTPException(status_code=409, detail="Code famille déjà utilisé")
    doc = body.model_dump()
    doc["code"] = doc["code"].upper()
    doc["created_at"] = datetime.now(UTC)
    result = await db.familles_articles.insert_one(doc)
    created = await db.familles_articles.find_one({"_id": result.inserted_id})
    return _serialize(created)


@router.put("/api/familles-articles/{famille_id}")
async def update_famille(request: Request, famille_id: str, body: FamilleUpdate):
    db = request.app.state.db
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="Aucune donnée")
    result = await db.familles_articles.update_one({"_id": _oid(famille_id)}, {"$set": updates})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Famille introuvable")
    doc = await db.familles_articles.find_one({"_id": _oid(famille_id)})
    return _serialize(doc)


@router.delete("/api/familles-articles/{famille_id}", status_code=204)
async def delete_famille(request: Request, famille_id: str):
    db = request.app.state.db
    # Vérifier qu'aucun article n'utilise cette famille
    famille = await db.familles_articles.find_one({"_id": _oid(famille_id)})
    if not famille:
        raise HTTPException(status_code=404, detail="Famille introuvable")
    count = await db.articles.count_documents({"famille_code": famille["code"]})
    if count > 0:
        raise HTTPException(status_code=409, detail=f"Famille utilisée par {count} article(s)")
    await db.familles_articles.delete_one({"_id": _oid(famille_id)})


# ---------------------------------------------------------------------------
# Routes Articles
# ---------------------------------------------------------------------------

@router.get("/api/articles")
async def list_articles(
    request: Request,
    q: str = Query(default="", description="Recherche sur code, désignation"),
    famille: str = Query(default="", description="Filtre par code famille"),
    actif: Optional[bool] = Query(default=None),
    stock_bas: bool = Query(default=False, description="Uniquement articles sous stock minimum"),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
):
    db = request.app.state.db
    filtre: dict = {}
    if q:
        filtre["$or"] = [
            {"code": {"$regex": q, "$options": "i"}},
            {"designation": {"$regex": q, "$options": "i"}},
        ]
    if famille:
        filtre["famille_code"] = famille.upper()
    if actif is not None:
        filtre["actif"] = actif
    if stock_bas:
        filtre["$expr"] = {"$lt": ["$stock_actuel", "$stock_min"]}

    total = await db.articles.count_documents(filtre)
    cursor = db.articles.find(filtre).sort("code", 1).skip(skip).limit(limit)
    docs = [_serialize(doc) async for doc in cursor]
    return {"total": total, "skip": skip, "limit": limit, "items": docs}


@router.post("/api/articles", status_code=201)
async def create_article(request: Request, body: ArticleCreate):
    db = request.app.state.db
    existing = await db.articles.find_one({"code": body.code.upper()})
    if existing:
        raise HTTPException(status_code=409, detail="Code article déjà utilisé")
    doc = body.model_dump()
    doc["code"] = doc["code"].upper()
    # Calculer prix TTC
    doc["prix_vente_ttc"] = round(doc["prix_vente_ht"] * (1 + doc["taux_tva"] / 100), 4)
    doc["created_at"] = datetime.now(UTC)
    doc["updated_at"] = datetime.now(UTC)
    result = await db.articles.insert_one(doc)
    created = await db.articles.find_one({"_id": result.inserted_id})
    return _serialize(created)


@router.get("/api/articles/stats")
async def articles_stats(request: Request):
    db = request.app.state.db
    total = await db.articles.count_documents({})
    actifs = await db.articles.count_documents({"actif": True})
    stock_bas = await db.articles.count_documents(
        {"$expr": {"$lt": ["$stock_actuel", "$stock_min"]}, "actif": True}
    )
    # Valeur stock = sum(prix_achat_ht * stock_actuel)
    pipeline = [
        {"$match": {"actif": True, "stock_actuel": {"$gt": 0}}},
        {
            "$group": {
                "_id": None,
                "valeur_stock": {"$sum": {"$multiply": ["$prix_achat_ht", "$stock_actuel"]}},
                "valeur_vente": {"$sum": {"$multiply": ["$prix_vente_ht", "$stock_actuel"]}},
            }
        },
    ]
    agg = await db.articles.aggregate(pipeline).to_list(1)
    valeur_stock = agg[0]["valeur_stock"] if agg else 0
    valeur_vente = agg[0]["valeur_vente"] if agg else 0
    return {
        "total": total,
        "actifs": actifs,
        "stock_bas": stock_bas,
        "valeur_stock_achat": round(valeur_stock, 2),
        "valeur_stock_vente": round(valeur_vente, 2),
    }


@router.get("/api/articles/{article_id}")
async def get_article(request: Request, article_id: str):
    db = request.app.state.db
    doc = await db.articles.find_one({"_id": _oid(article_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Article introuvable")
    return _serialize(doc)


@router.put("/api/articles/{article_id}")
async def update_article(request: Request, article_id: str, body: ArticleUpdate):
    db = request.app.state.db
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="Aucune donnée")
    # Recalculer TTC si prix ou TVA changés
    current = await db.articles.find_one({"_id": _oid(article_id)})
    if not current:
        raise HTTPException(status_code=404, detail="Article introuvable")
    ht = updates.get("prix_vente_ht", current.get("prix_vente_ht", 0))
    tva = updates.get("taux_tva", current.get("taux_tva", 20))
    updates["prix_vente_ttc"] = round(ht * (1 + tva / 100), 4)
    updates["updated_at"] = datetime.now(UTC)
    await db.articles.update_one({"_id": _oid(article_id)}, {"$set": updates})
    doc = await db.articles.find_one({"_id": _oid(article_id)})
    return _serialize(doc)


@router.delete("/api/articles/{article_id}", status_code=204)
async def delete_article(request: Request, article_id: str):
    db = request.app.state.db
    result = await db.articles.delete_one({"_id": _oid(article_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Article introuvable")
