"""
Module Avoirs — crédits et retours clients.
Inspiré de FEN_BON_RETOUR / FEN_LISTE_AVOIR du source WLangage.
"""
from __future__ import annotations

from datetime import UTC, date, datetime
from typing import Optional

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/avoirs", tags=["avoirs"])

STATUTS_AVOIR = {"emis", "partiellement_impute", "impute", "annule"}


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

class AvoirCreate(BaseModel):
    facture_id: str
    date_avoir: date = Field(default_factory=date.today)
    motif: str = ""
    lignes: list = []
    note: str = ""


class AvoirImputer(BaseModel):
    facture_id: str
    montant: float


# ---------------------------------------------------------------------------
# Helper numérotation
# ---------------------------------------------------------------------------

async def _next_numero_avoir(db) -> str:
    now = datetime.now(UTC)
    prefix = f"AV-{now.strftime('%Y%m')}-"
    result = await db.avoirs.find_one(
        {"numero": {"$regex": f"^{prefix}"}},
        sort=[("numero", -1)],
    )
    seq = 1
    if result:
        try:
            seq = int(result["numero"].split("-")[-1]) + 1
        except (ValueError, IndexError):
            seq = 1
    return f"{prefix}{seq:04d}"


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@router.get("")
async def list_avoirs(
    request: Request,
    client_id: str = Query(default=""),
    statut: str = Query(default=""),
    q: str = Query(default=""),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
):
    db = request.app.state.db
    filtre: dict = {}
    if client_id:
        filtre["client_id"] = client_id
    if statut:
        filtre["statut"] = statut
    if q:
        filtre["$or"] = [
            {"numero": {"$regex": q, "$options": "i"}},
            {"client_nom": {"$regex": q, "$options": "i"}},
            {"facture_numero": {"$regex": q, "$options": "i"}},
        ]
    total = await db.avoirs.count_documents(filtre)
    cursor = db.avoirs.find(filtre).sort("date_avoir", -1).skip(skip).limit(limit)
    docs = [_serialize(doc) async for doc in cursor]
    return {"total": total, "skip": skip, "limit": limit, "items": docs}


@router.get("/{avoir_id}")
async def get_avoir(request: Request, avoir_id: str):
    db = request.app.state.db
    doc = await db.avoirs.find_one({"_id": _oid(avoir_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Avoir introuvable")
    return _serialize(doc)


@router.post("", status_code=201)
async def create_avoir_standalone(request: Request, body: AvoirCreate):
    """Crée un avoir standalone depuis une facture (avec lignes fournies)."""
    db = request.app.state.db

    facture = await db.factures.find_one({"_id": _oid(body.facture_id)})
    if not facture:
        raise HTTPException(status_code=404, detail="Facture introuvable")
    if facture.get("statut") == "annulee":
        raise HTTPException(status_code=409, detail="Impossible de créer un avoir sur une facture annulée")

    lignes = body.lignes or []
    total_ht = sum(float(lg.get("montant_ht", 0)) for lg in lignes)
    total_tva = sum(float(lg.get("montant_tva", 0)) for lg in lignes)
    total_ttc = sum(float(lg.get("montant_ttc", 0)) for lg in lignes)

    now = datetime.now(UTC)
    numero = await _next_numero_avoir(db)

    doc = {
        "numero": numero,
        "facture_id": body.facture_id,
        "facture_numero": facture.get("numero", ""),
        "client_id": facture.get("client_id", ""),
        "client_nom": facture.get("client_nom", ""),
        "date_avoir": body.date_avoir.isoformat(),
        "statut": "emis",
        "motif": body.motif,
        "lignes": lignes,
        "total_ht": total_ht,
        "total_tva": total_tva,
        "total_ttc": total_ttc,
        "montant_impute": 0.0,
        "note": body.note,
        "created_at": now,
        "updated_at": now,
    }

    result = await db.avoirs.insert_one(doc)
    created = await db.avoirs.find_one({"_id": result.inserted_id})
    return _serialize(created)


@router.patch("/{avoir_id}/imputer")
async def imputer_avoir(request: Request, avoir_id: str, body: AvoirImputer):
    """Impute l'avoir sur une facture : réduit montant_impute de l'avoir et augmente montant_paye de la facture cible."""
    db = request.app.state.db

    avoir = await db.avoirs.find_one({"_id": _oid(avoir_id)})
    if not avoir:
        raise HTTPException(status_code=404, detail="Avoir introuvable")
    if avoir.get("statut") in ("annule", "impute"):
        raise HTTPException(status_code=409, detail="Avoir déjà imputé ou annulé")

    solde_disponible = avoir.get("total_ttc", 0) - avoir.get("montant_impute", 0)
    if body.montant <= 0 or body.montant > solde_disponible:
        raise HTTPException(
            status_code=400,
            detail=f"Montant invalide. Solde disponible : {solde_disponible:.2f} €"
        )

    facture = await db.factures.find_one({"_id": _oid(body.facture_id)})
    if not facture:
        raise HTTPException(status_code=404, detail="Facture introuvable")
    if facture.get("statut") == "annulee":
        raise HTTPException(status_code=409, detail="Impossible d'imputer sur une facture annulée")

    nouveau_impute = avoir.get("montant_impute", 0) + body.montant
    nouveau_statut_avoir = "impute" if nouveau_impute >= avoir.get("total_ttc", 0) else "partiellement_impute"

    now = datetime.now(UTC)
    await db.avoirs.update_one(
        {"_id": _oid(avoir_id)},
        {"$set": {
            "montant_impute": nouveau_impute,
            "statut": nouveau_statut_avoir,
            "updated_at": now,
        }},
    )

    nouveau_paye = facture.get("montant_paye", 0) + body.montant
    total_ttc_fac = facture.get("total_ttc", 0)
    if nouveau_paye >= total_ttc_fac:
        statut_fac = "payee"
    elif nouveau_paye > 0:
        statut_fac = "partiellement_payee"
    else:
        statut_fac = facture.get("statut", "emise")

    await db.factures.update_one(
        {"_id": _oid(body.facture_id)},
        {"$set": {
            "montant_paye": nouveau_paye,
            "statut": statut_fac,
            "updated_at": now,
        }},
    )

    updated = await db.avoirs.find_one({"_id": _oid(avoir_id)})
    return _serialize(updated)


@router.delete("/{avoir_id}", status_code=200)
async def annuler_avoir(request: Request, avoir_id: str):
    """Annule un avoir (statut → 'annule', pas de suppression physique)."""
    db = request.app.state.db
    doc = await db.avoirs.find_one({"_id": _oid(avoir_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Avoir introuvable")
    if doc.get("statut") == "annule":
        raise HTTPException(status_code=409, detail="Avoir déjà annulé")
    if doc.get("statut") == "impute":
        raise HTTPException(status_code=409, detail="Impossible d'annuler un avoir intégralement imputé")

    now = datetime.now(UTC)
    await db.avoirs.update_one(
        {"_id": _oid(avoir_id)},
        {"$set": {"statut": "annule", "updated_at": now}},
    )
    updated = await db.avoirs.find_one({"_id": _oid(avoir_id)})
    return _serialize(updated)
