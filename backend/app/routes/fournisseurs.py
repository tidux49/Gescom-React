"""
Module Fournisseurs.
Inspiré de cFournisseur, cFournisseurCertification du source WLangage.
"""
from __future__ import annotations

from datetime import UTC, datetime
from typing import Optional

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/fournisseurs", tags=["fournisseurs"])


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

class FournisseurCreate(BaseModel):
    # Identification
    code: str = Field(..., min_length=1, max_length=20)
    nom: str = Field(..., min_length=1, max_length=120)
    # Coordonnées
    adresse: str = ""
    adresse_suite: str = ""
    code_postal: str = ""
    ville: str = ""
    pays: str = "FR"
    email: Optional[str] = None
    telephone: str = ""
    telecopie: str = ""
    site_internet: str = ""
    # Contact
    contact_nom: str = ""
    contact_email: str = ""
    contact_telephone: str = ""
    # Juridique
    siret: str = ""
    tva_intracommunautaire: str = ""
    # Commercial
    categorie: str = ""               # ex: distributeur, producteur, …
    delai_livraison_jours: int = 0
    conditions_paiement: str = ""     # ex: 30j net, fin de mois…
    remise_accordee: float = 0.0
    # Interne
    note: str = ""
    actif: bool = True


class FournisseurUpdate(BaseModel):
    nom: Optional[str] = None
    adresse: Optional[str] = None
    adresse_suite: Optional[str] = None
    code_postal: Optional[str] = None
    ville: Optional[str] = None
    pays: Optional[str] = None
    email: Optional[str] = None
    telephone: Optional[str] = None
    telecopie: Optional[str] = None
    site_internet: Optional[str] = None
    contact_nom: Optional[str] = None
    contact_email: Optional[str] = None
    contact_telephone: Optional[str] = None
    siret: Optional[str] = None
    tva_intracommunautaire: Optional[str] = None
    categorie: Optional[str] = None
    delai_livraison_jours: Optional[int] = None
    conditions_paiement: Optional[str] = None
    remise_accordee: Optional[float] = None
    note: Optional[str] = None
    actif: Optional[bool] = None


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@router.get("")
async def list_fournisseurs(
    request: Request,
    q: str = Query(default=""),
    actif: Optional[bool] = Query(default=None),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
):
    db = request.app.state.db
    filtre: dict = {}
    if q:
        filtre["$or"] = [
            {"nom": {"$regex": q, "$options": "i"}},
            {"code": {"$regex": q, "$options": "i"}},
            {"ville": {"$regex": q, "$options": "i"}},
            {"email": {"$regex": q, "$options": "i"}},
        ]
    if actif is not None:
        filtre["actif"] = actif
    total = await db.fournisseurs.count_documents(filtre)
    cursor = db.fournisseurs.find(filtre).sort("nom", 1).skip(skip).limit(limit)
    docs = [_serialize(doc) async for doc in cursor]
    return {"total": total, "skip": skip, "limit": limit, "items": docs}


@router.post("", status_code=201)
async def create_fournisseur(request: Request, body: FournisseurCreate):
    db = request.app.state.db
    existing = await db.fournisseurs.find_one({"code": body.code.upper()})
    if existing:
        raise HTTPException(status_code=409, detail="Code fournisseur déjà utilisé")
    doc = body.model_dump()
    doc["code"] = doc["code"].upper()
    doc["created_at"] = datetime.now(UTC)
    doc["updated_at"] = datetime.now(UTC)
    result = await db.fournisseurs.insert_one(doc)
    created = await db.fournisseurs.find_one({"_id": result.inserted_id})
    return _serialize(created)


@router.get("/stats")
async def fournisseurs_stats(request: Request):
    db = request.app.state.db
    total = await db.fournisseurs.count_documents({})
    actifs = await db.fournisseurs.count_documents({"actif": True})
    # Commandes achat en cours
    en_cours = await db.commandes_achat.count_documents(
        {"statut": {"$in": ["confirmee", "en_livraison"]}}
    )
    return {"total": total, "actifs": actifs, "commandes_en_cours": en_cours}


@router.get("/{fournisseur_id}")
async def get_fournisseur(request: Request, fournisseur_id: str):
    db = request.app.state.db
    doc = await db.fournisseurs.find_one({"_id": _oid(fournisseur_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Fournisseur introuvable")
    # Enrichir avec dernières commandes achat
    commandes = await db.commandes_achat.find(
        {"fournisseur_id": fournisseur_id}
    ).sort("date_commande", -1).limit(5).to_list(5)
    for c in commandes:
        c["id"] = str(c.pop("_id"))
    result = _serialize(doc)
    result["dernieres_commandes"] = commandes
    return result


@router.put("/{fournisseur_id}")
async def update_fournisseur(request: Request, fournisseur_id: str, body: FournisseurUpdate):
    db = request.app.state.db
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="Aucune donnée")
    updates["updated_at"] = datetime.now(UTC)
    result = await db.fournisseurs.update_one({"_id": _oid(fournisseur_id)}, {"$set": updates})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Fournisseur introuvable")
    doc = await db.fournisseurs.find_one({"_id": _oid(fournisseur_id)})
    return _serialize(doc)


@router.delete("/{fournisseur_id}", status_code=204)
async def delete_fournisseur(request: Request, fournisseur_id: str):
    db = request.app.state.db
    # Vérifier qu'il n'y a pas de commandes achat en cours
    en_cours = await db.commandes_achat.count_documents(
        {"fournisseur_id": fournisseur_id, "statut": {"$in": ["brouillon", "confirmee", "en_livraison"]}}
    )
    if en_cours > 0:
        raise HTTPException(status_code=409, detail=f"Fournisseur avec {en_cours} commande(s) en cours")
    result = await db.fournisseurs.delete_one({"_id": _oid(fournisseur_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Fournisseur introuvable")
