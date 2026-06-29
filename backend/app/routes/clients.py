"""
Routes CRUD pour le module Clients.
Modèle inspiré de la classe cClient du projet WLangage source.
"""
from __future__ import annotations

from datetime import UTC, datetime
from typing import Optional

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, EmailStr, Field

router = APIRouter(prefix="/api/clients", tags=["clients"])


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _oid(value: str) -> ObjectId:
    try:
        return ObjectId(value)
    except Exception:
        raise HTTPException(status_code=400, detail="Identifiant invalide")


def _serialize(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    return doc


# ---------------------------------------------------------------------------
# Schémas Pydantic
# ---------------------------------------------------------------------------

class AdresseLivraison(BaseModel):
    adresse: str = ""
    adresse_suite: str = ""
    code_postal: str = ""
    ville: str = ""
    pays: str = "FR"
    contact: str = ""
    email: str = ""
    portable: str = ""


class ClientCreate(BaseModel):
    # Identification
    nom: str = Field(..., min_length=1, max_length=100)
    civilite: str = ""                    # M. / Mme / Société …
    # Coordonnées principales
    adresse: str = ""
    adresse_suite: str = ""
    code_postal: str = ""
    ville: str = ""
    pays: str = "FR"
    email: Optional[str] = None
    portable: str = ""
    telecopie: str = ""
    site_internet: str = ""
    # Juridique / comptable
    siret: str = ""
    tva_intracommunautaire: str = ""
    iban: str = ""
    registre_commerce: str = ""
    # Commercial
    code_famille: str = ""
    code_tarif: str = ""
    representant: str = ""
    remise_accordee: float = 0.0          # % remise
    encours_autorise: float = 0.0
    # Préférences
    relance: bool = True
    releve_facture: bool = False
    remise_sur_ligne: bool = False
    un_bl_par_commande: bool = False
    une_facture_par_bl: bool = False
    # Adresse de livraison différente
    adresse_livraison_differente: bool = False
    adresse_livraison: Optional[AdresseLivraison] = None
    # Interne
    note: str = ""
    observation: str = ""
    alerte: str = ""


class ClientUpdate(BaseModel):
    nom: Optional[str] = None
    civilite: Optional[str] = None
    adresse: Optional[str] = None
    adresse_suite: Optional[str] = None
    code_postal: Optional[str] = None
    ville: Optional[str] = None
    pays: Optional[str] = None
    email: Optional[str] = None
    portable: Optional[str] = None
    telecopie: Optional[str] = None
    site_internet: Optional[str] = None
    siret: Optional[str] = None
    tva_intracommunautaire: Optional[str] = None
    iban: Optional[str] = None
    registre_commerce: Optional[str] = None
    code_famille: Optional[str] = None
    code_tarif: Optional[str] = None
    representant: Optional[str] = None
    remise_accordee: Optional[float] = None
    encours_autorise: Optional[float] = None
    relance: Optional[bool] = None
    releve_facture: Optional[bool] = None
    remise_sur_ligne: Optional[bool] = None
    un_bl_par_commande: Optional[bool] = None
    une_facture_par_bl: Optional[bool] = None
    adresse_livraison_differente: Optional[bool] = None
    adresse_livraison: Optional[AdresseLivraison] = None
    note: Optional[str] = None
    observation: Optional[str] = None
    alerte: Optional[str] = None


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@router.get("")
async def list_clients(
    request: Request,
    q: str = Query(default="", description="Recherche sur nom, email, ville, SIRET"),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
):
    db = request.app.state.db
    filtre = {}
    if q:
        filtre = {
            "$or": [
                {"nom": {"$regex": q, "$options": "i"}},
                {"email": {"$regex": q, "$options": "i"}},
                {"ville": {"$regex": q, "$options": "i"}},
                {"siret": {"$regex": q, "$options": "i"}},
            ]
        }
    total = await db.clients.count_documents(filtre)
    cursor = db.clients.find(filtre).sort("nom", 1).skip(skip).limit(limit)
    docs = [_serialize(doc) async for doc in cursor]
    return {"total": total, "skip": skip, "limit": limit, "items": docs}


@router.post("", status_code=201)
async def create_client(request: Request, body: ClientCreate):
    db = request.app.state.db

    # Unicité email si fourni
    if body.email:
        existing = await db.clients.find_one({"email": body.email})
        if existing:
            raise HTTPException(status_code=409, detail="Un client avec cet email existe déjà")

    doc = body.model_dump()
    doc["created_at"] = datetime.now(UTC)
    doc["updated_at"] = datetime.now(UTC)
    doc["solde"] = 0.0
    result = await db.clients.insert_one(doc)
    created = await db.clients.find_one({"_id": result.inserted_id})
    return _serialize(created)


@router.get("/{client_id}")
async def get_client(request: Request, client_id: str):
    db = request.app.state.db
    doc = await db.clients.find_one({"_id": _oid(client_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Client introuvable")
    return _serialize(doc)


@router.patch("/{client_id}")
async def update_client(request: Request, client_id: str, body: ClientUpdate):
    db = request.app.state.db
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="Aucune donnée à mettre à jour")
    updates["updated_at"] = datetime.now(UTC)
    result = await db.clients.update_one({"_id": _oid(client_id)}, {"$set": updates})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Client introuvable")
    doc = await db.clients.find_one({"_id": _oid(client_id)})
    return _serialize(doc)


@router.delete("/{client_id}", status_code=204)
async def delete_client(request: Request, client_id: str):
    db = request.app.state.db
    result = await db.clients.delete_one({"_id": _oid(client_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Client introuvable")
