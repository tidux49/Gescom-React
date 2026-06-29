"""
Module Familles clients — Phase 9.
Inspiré de FEN_FAMILLE_CLI.wdw, LISTE_FAMILLECLI.WDW du source WLangage.
"""
from __future__ import annotations

from datetime import UTC, datetime
from typing import Optional

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/familles-clients", tags=["familles-clients"])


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

class FamilleClientCreate(BaseModel):
    code: str = Field(..., min_length=1, max_length=20)
    libelle: str = Field(..., min_length=1)
    civilite: str = ""
    mode_envoi_catalogue: str = ""   # "Courrier", "Email", "Aucun"
    support_bl: str = ""
    support_commande: str = ""
    support_devis: str = ""
    support_facture: str = ""
    relance: bool = True
    releve_facture: bool = True
    une_facture_par_bl: bool = False
    une_fact_par_livre: bool = False
    observation: str = ""
    mode_reglement_defaut: str = ""
    pays_defaut: str = ""
    transporteur_defaut: str = ""


class FamilleClientUpdate(BaseModel):
    libelle: Optional[str] = None
    civilite: Optional[str] = None
    mode_envoi_catalogue: Optional[str] = None
    support_bl: Optional[str] = None
    support_commande: Optional[str] = None
    support_devis: Optional[str] = None
    support_facture: Optional[str] = None
    relance: Optional[bool] = None
    releve_facture: Optional[bool] = None
    une_facture_par_bl: Optional[bool] = None
    une_fact_par_livre: Optional[bool] = None
    observation: Optional[str] = None
    mode_reglement_defaut: Optional[str] = None
    pays_defaut: Optional[str] = None
    transporteur_defaut: Optional[str] = None


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@router.get("")
async def list_familles_clients(request: Request):
    db = request.app.state.db
    cursor = db.familles_clients.find({}).sort("code", 1)
    return [_serialize(doc) async for doc in cursor]


@router.get("/{famille_id}")
async def get_famille_client(request: Request, famille_id: str):
    db = request.app.state.db
    doc = await db.familles_clients.find_one({"_id": _oid(famille_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Famille client introuvable")
    return _serialize(doc)


@router.post("", status_code=201)
async def create_famille_client(request: Request, body: FamilleClientCreate):
    db = request.app.state.db
    code = body.code.upper()
    existing = await db.familles_clients.find_one({"code": code})
    if existing:
        raise HTTPException(status_code=409, detail="Code famille client déjà utilisé")
    doc = body.model_dump()
    doc["code"] = code
    doc["created_at"] = datetime.now(UTC)
    doc["updated_at"] = datetime.now(UTC)
    result = await db.familles_clients.insert_one(doc)
    created = await db.familles_clients.find_one({"_id": result.inserted_id})
    return _serialize(created)


@router.put("/{famille_id}")
async def update_famille_client(request: Request, famille_id: str, body: FamilleClientUpdate):
    db = request.app.state.db
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="Aucune donnée à mettre à jour")
    updates["updated_at"] = datetime.now(UTC)
    result = await db.familles_clients.update_one(
        {"_id": _oid(famille_id)}, {"$set": updates}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Famille client introuvable")
    doc = await db.familles_clients.find_one({"_id": _oid(famille_id)})
    return _serialize(doc)


@router.delete("/{famille_id}", status_code=204)
async def delete_famille_client(request: Request, famille_id: str):
    db = request.app.state.db
    famille = await db.familles_clients.find_one({"_id": _oid(famille_id)})
    if not famille:
        raise HTTPException(status_code=404, detail="Famille client introuvable")
    # Vérifier qu'aucun client n'utilise cette famille
    count = await db.clients.count_documents({"code_famille": famille["code"]})
    if count > 0:
        raise HTTPException(
            status_code=409,
            detail=f"Famille utilisée par {count} client(s), impossible de supprimer"
        )
    await db.familles_clients.delete_one({"_id": _oid(famille_id)})
