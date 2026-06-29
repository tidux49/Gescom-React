"""
Module Gestion des Stocks.
Inspiré de FEN_SUIVI_STOCK_ARTICLE.wdw, FICHE_SUIVI_STOCKS.WDW,
LISTE_MOUVEMENT.WDW, FEN_SAISIE_ENTREESORTIE.wdw du source WLangage.

Chaque article possède un stock_actuel.
Les mouvements (entrée/sortie/inventaire/ajustement/retour) sont tracés.
"""
from __future__ import annotations

from datetime import UTC, date, datetime
from typing import Optional

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/stocks", tags=["stocks"])

TYPES_MOUVEMENT = {"entree", "sortie", "inventaire", "ajustement", "retour"}


def _oid(v: str) -> ObjectId:
    try:
        return ObjectId(v)
    except Exception:
        raise HTTPException(status_code=400, detail="Identifiant invalide")


def _serialize(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    return doc


# ---------------------------------------------------------------------------
# Schémas
# ---------------------------------------------------------------------------

class AjustementStock(BaseModel):
    """Saisie manuelle : inventaire, ajustement ou entrée/sortie libre."""
    article_id: str
    type_mouvement: str          # entree | sortie | inventaire | ajustement | retour
    quantite: float = Field(..., gt=0)
    note: str = ""
    date_mouvement: date = Field(default_factory=date.today)


class InventaireEntree(BaseModel):
    """Lot d'entrées pour une session d'inventaire physique."""
    date_inventaire: date = Field(default_factory=date.today)
    note: str = "Inventaire physique"
    lignes: list[dict]   # [{article_id, quantite_reel}]


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@router.get("")
async def list_stocks(
    request: Request,
    famille_code: Optional[str] = None,
    alerte_seulement: bool = False,
    q: Optional[str] = Query(None),
    skip: int = 0,
    limit: int = 100,
):
    """
    Liste des articles avec leur stock actuel.
    alerte_seulement=true → uniquement les articles sous le seuil minimum.
    """
    db = request.app.state.db
    filtre: dict = {"actif": True}
    if famille_code:
        filtre["famille_code"] = famille_code
    if alerte_seulement:
        # Articles où stock_actuel < stock_min (et stock_min > 0)
        filtre["$expr"] = {
            "$and": [
                {"$gt": ["$stock_min", 0]},
                {"$lt": ["$stock_actuel", "$stock_min"]},
            ]
        }
    if q:
        filtre["$or"] = [
            {"code": {"$regex": q, "$options": "i"}},
            {"designation": {"$regex": q, "$options": "i"}},
        ]

    cursor = db.articles.find(filtre, {
        "code": 1, "designation": 1, "famille_code": 1, "famille_libelle": 1,
        "stock_actuel": 1, "stock_min": 1, "stock_max": 1, "unite": 1,
        "prix_achat_ht": 1, "prix_vente_ht": 1,
    }).sort("designation", 1).skip(skip).limit(limit)

    total = await db.articles.count_documents(filtre)
    items = []
    async for doc in cursor:
        doc["id"] = str(doc.pop("_id"))
        stock = doc.get("stock_actuel", 0.0)
        stock_min = doc.get("stock_min", 0.0)
        doc["en_alerte"] = (stock_min > 0) and (stock < stock_min)
        doc["valeur_stock"] = round(stock * doc.get("prix_achat_ht", 0.0), 2)
        items.append(doc)

    return {"items": items, "total": total}


@router.get("/alertes")
async def alertes_stock(request: Request):
    """Articles dont le stock est inférieur au minimum."""
    db = request.app.state.db
    cursor = db.articles.find(
        {
            "actif": True,
            "$expr": {
                "$and": [
                    {"$gt": ["$stock_min", 0]},
                    {"$lt": ["$stock_actuel", "$stock_min"]},
                ]
            }
        },
        {"code": 1, "designation": 1, "stock_actuel": 1, "stock_min": 1, "unite": 1}
    ).sort("designation", 1).limit(50)
    items = []
    async for doc in cursor:
        doc["id"] = str(doc.pop("_id"))
        items.append(doc)
    return {"items": items, "total": len(items)}


@router.get("/mouvements")
async def list_mouvements(
    request: Request,
    article_id: Optional[str] = None,
    type_mouvement: Optional[str] = None,
    origine: Optional[str] = None,
    date_debut: Optional[str] = None,
    date_fin: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
):
    """Historique global des mouvements de stock (filtrables)."""
    db = request.app.state.db
    filtre: dict = {}
    if article_id:
        filtre["article_id"] = article_id
    if type_mouvement:
        filtre["type_mouvement"] = type_mouvement
    if origine:
        filtre["origine"] = origine
    if date_debut:
        filtre.setdefault("date_mouvement", {})["$gte"] = date_debut
    if date_fin:
        filtre.setdefault("date_mouvement", {})["$lte"] = date_fin

    cursor = db.mouvements_stock.find(filtre).sort("created_at", -1).skip(skip).limit(limit)
    total = await db.mouvements_stock.count_documents(filtre)
    docs = [_serialize(doc) async for doc in cursor]
    return {"items": docs, "total": total}


@router.get("/{article_id}/mouvements")
async def mouvements_article(
    request: Request,
    article_id: str,
    skip: int = 0,
    limit: int = 50,
):
    """Historique des mouvements pour un article donné."""
    db = request.app.state.db
    filtre = {"article_id": article_id}
    cursor = db.mouvements_stock.find(filtre).sort("created_at", -1).skip(skip).limit(limit)
    total = await db.mouvements_stock.count_documents(filtre)
    docs = [_serialize(doc) async for doc in cursor]

    # Info article
    article = await db.articles.find_one({"_id": _oid(article_id)}, {
        "code": 1, "designation": 1, "stock_actuel": 1, "stock_min": 1, "stock_max": 1, "unite": 1
    })
    article_info = None
    if article:
        article["id"] = str(article.pop("_id"))
        article_info = article

    return {"article": article_info, "mouvements": docs, "total": total}


@router.post("/ajustement", status_code=201)
async def ajustement_stock(request: Request, body: AjustementStock):
    """
    Saisie manuelle d'un mouvement (entrée, sortie, ajustement, retour, inventaire).
    Équivalent de FEN_SAISIE_ENTREESORTIE.wdw du WLangage.
    """
    db = request.app.state.db
    if body.type_mouvement not in TYPES_MOUVEMENT:
        raise HTTPException(
            status_code=400,
            detail=f"Type de mouvement invalide. Valeurs : {TYPES_MOUVEMENT}"
        )

    article = await db.articles.find_one({"_id": _oid(body.article_id)})
    if not article:
        raise HTTPException(status_code=404, detail="Article introuvable")

    stock_avant = article.get("stock_actuel", 0.0)
    if body.type_mouvement in ("entree", "retour"):
        delta = body.quantite
    elif body.type_mouvement == "sortie":
        delta = -body.quantite
    elif body.type_mouvement == "inventaire":
        # Inventaire : on pose la quantité réelle → delta = réel - stock avant
        delta = body.quantite - stock_avant
    else:  # ajustement
        delta = body.quantite  # positif = entrée, négatif passer par sortie

    stock_apres = stock_avant + delta

    await db.articles.update_one(
        {"_id": _oid(body.article_id)},
        {"$set": {"stock_actuel": round(stock_apres, 4)}}
    )

    mouvement = {
        "article_id": body.article_id,
        "article_code": article.get("code", ""),
        "article_designation": article.get("designation", ""),
        "type_mouvement": body.type_mouvement,
        "quantite": round(abs(delta), 4),
        "stock_avant": stock_avant,
        "stock_apres": round(stock_apres, 4),
        "date_mouvement": body.date_mouvement.isoformat(),
        "origine": "MANUEL",
        "origine_id": "",
        "origine_reference": "",
        "note": body.note,
        "created_at": datetime.now(UTC),
    }
    result = await db.mouvements_stock.insert_one(mouvement)
    mouvement["id"] = str(result.inserted_id)
    del mouvement["_id"]
    return mouvement


@router.post("/inventaire-global", status_code=201)
async def inventaire_global(request: Request, body: InventaireEntree):
    """
    Inventaire physique par lot : pose le stock réel sur plusieurs articles.
    Équivalent de la saisie d'inventaire du WLangage.
    """
    db = request.app.state.db
    resultats = []
    for ligne in body.lignes:
        article_id = ligne.get("article_id", "")
        quantite_reel = ligne.get("quantite_reel", 0.0)
        try:
            article = await db.articles.find_one({"_id": _oid(article_id)})
        except Exception:
            continue
        if not article:
            continue

        stock_avant = article.get("stock_actuel", 0.0)
        delta = quantite_reel - stock_avant
        stock_apres = quantite_reel

        await db.articles.update_one(
            {"_id": _oid(article_id)},
            {"$set": {"stock_actuel": round(stock_apres, 4)}}
        )

        mouvement = {
            "article_id": article_id,
            "article_code": article.get("code", ""),
            "article_designation": article.get("designation", ""),
            "type_mouvement": "inventaire",
            "quantite": round(abs(delta), 4),
            "stock_avant": stock_avant,
            "stock_apres": round(stock_apres, 4),
            "date_mouvement": body.date_inventaire.isoformat(),
            "origine": "INVENTAIRE",
            "origine_id": "",
            "origine_reference": f"Inventaire du {body.date_inventaire}",
            "note": body.note,
            "created_at": datetime.now(UTC),
        }
        await db.mouvements_stock.insert_one(mouvement)
        resultats.append({
            "article_id": article_id,
            "code": article.get("code"),
            "designation": article.get("designation"),
            "stock_avant": stock_avant,
            "stock_apres": stock_apres,
            "ecart": round(delta, 4),
        })

    return {"resultats": resultats, "nb_articles": len(resultats)}
