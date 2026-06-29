from contextlib import suppress
from datetime import UTC, datetime
from typing import List, Optional

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

router = APIRouter()


def oid(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    return doc


# ─── Taux de TVA ──────────────────────────────────────────────────────────────

class TauxTVAIn(BaseModel):
    code: str
    designation: str
    taux: float
    compte_collecte: Optional[str] = ""
    compte_deductible: Optional[str] = ""
    actif: bool = True


@router.get("/api/taux-tva")
async def list_tva(request: Request):
    db = request.app.state.db
    items = []
    async for doc in db.taux_tva.find().sort("taux", 1):
        items.append(oid(doc))
    return items


@router.post("/api/taux-tva", status_code=201)
async def create_tva(request: Request, body: TauxTVAIn):
    db = request.app.state.db
    if await db.taux_tva.find_one({"code": body.code}):
        raise HTTPException(409, f"Code TVA '{body.code}' déjà utilisé")
    doc = body.model_dump()
    doc["created_at"] = datetime.now(UTC).isoformat()
    res = await db.taux_tva.insert_one(doc)
    doc["id"] = str(res.inserted_id)
    doc.pop("_id", None)
    return doc


@router.put("/api/taux-tva/{id}")
async def update_tva(request: Request, id: str, body: TauxTVAIn):
    db = request.app.state.db
    if await db.taux_tva.find_one({"code": body.code, "_id": {"$ne": ObjectId(id)}}):
        raise HTTPException(409, f"Code TVA '{body.code}' déjà utilisé")
    await db.taux_tva.update_one({"_id": ObjectId(id)}, {"$set": body.model_dump()})
    doc = await db.taux_tva.find_one({"_id": ObjectId(id)})
    return oid(doc)


@router.delete("/api/taux-tva/{id}", status_code=204)
async def delete_tva(request: Request, id: str):
    db = request.app.state.db
    await db.taux_tva.delete_one({"_id": ObjectId(id)})


# ─── Modes de règlement ───────────────────────────────────────────────────────

class LigneEcheance(BaseModel):
    delai: int = 0          # délai en jours
    jour: int = 0           # jour du mois (0 = fin de mois)
    mode_paiement: str = "" # CB, CH, VI, ESP…
    pourcentage: float = 100.0


class ModeReglementIn(BaseModel):
    code: str
    designation: str
    journal: Optional[str] = ""
    lignes: List[LigneEcheance] = []


@router.get("/api/modes-reglement")
async def list_modes(request: Request):
    db = request.app.state.db
    items = []
    async for doc in db.modes_reglement.find().sort("code", 1):
        items.append(oid(doc))
    return items


@router.post("/api/modes-reglement", status_code=201)
async def create_mode(request: Request, body: ModeReglementIn):
    db = request.app.state.db
    if await db.modes_reglement.find_one({"code": body.code}):
        raise HTTPException(409, f"Code '{body.code}' déjà utilisé")
    doc = body.model_dump()
    doc["created_at"] = datetime.now(UTC).isoformat()
    res = await db.modes_reglement.insert_one(doc)
    doc["id"] = str(res.inserted_id)
    doc.pop("_id", None)
    return doc


@router.put("/api/modes-reglement/{id}")
async def update_mode(request: Request, id: str, body: ModeReglementIn):
    db = request.app.state.db
    if await db.modes_reglement.find_one({"code": body.code, "_id": {"$ne": ObjectId(id)}}):
        raise HTTPException(409, f"Code '{body.code}' déjà utilisé")
    await db.modes_reglement.update_one({"_id": ObjectId(id)}, {"$set": body.model_dump()})
    doc = await db.modes_reglement.find_one({"_id": ObjectId(id)})
    return oid(doc)


@router.delete("/api/modes-reglement/{id}", status_code=204)
async def delete_mode(request: Request, id: str):
    db = request.app.state.db
    await db.modes_reglement.delete_one({"_id": ObjectId(id)})


# ─── Transporteurs ────────────────────────────────────────────────────────────

class TransporteurIn(BaseModel):
    code: str
    nom: str
    adresse: Optional[str] = ""
    code_postal: Optional[str] = ""
    ville: Optional[str] = ""
    telephone: Optional[str] = ""
    email: Optional[str] = ""
    taux_tva: float = 20.0
    montant_forfait: float = 0.0
    actif: bool = True


@router.get("/api/transporteurs")
async def list_transporteurs(request: Request):
    db = request.app.state.db
    items = []
    async for doc in db.transporteurs.find().sort("nom", 1):
        items.append(oid(doc))
    return items


@router.post("/api/transporteurs", status_code=201)
async def create_transporteur(request: Request, body: TransporteurIn):
    db = request.app.state.db
    if await db.transporteurs.find_one({"code": body.code}):
        raise HTTPException(409, f"Code '{body.code}' déjà utilisé")
    doc = body.model_dump()
    doc["created_at"] = datetime.now(UTC).isoformat()
    res = await db.transporteurs.insert_one(doc)
    doc["id"] = str(res.inserted_id)
    doc.pop("_id", None)
    return doc


@router.put("/api/transporteurs/{id}")
async def update_transporteur(request: Request, id: str, body: TransporteurIn):
    db = request.app.state.db
    if await db.transporteurs.find_one({"code": body.code, "_id": {"$ne": ObjectId(id)}}):
        raise HTTPException(409, f"Code '{body.code}' déjà utilisé")
    await db.transporteurs.update_one({"_id": ObjectId(id)}, {"$set": body.model_dump()})
    doc = await db.transporteurs.find_one({"_id": ObjectId(id)})
    return oid(doc)


@router.delete("/api/transporteurs/{id}", status_code=204)
async def delete_transporteur(request: Request, id: str):
    db = request.app.state.db
    await db.transporteurs.delete_one({"_id": ObjectId(id)})


# ─── Société ──────────────────────────────────────────────────────────────────

class SocieteIn(BaseModel):
    raison_sociale: str = ""
    adresse: Optional[str] = ""
    code_postal: Optional[str] = ""
    ville: Optional[str] = ""
    pays: Optional[str] = "FR"
    telephone: Optional[str] = ""
    email: Optional[str] = ""
    site_internet: Optional[str] = ""
    siret: Optional[str] = ""
    siren: Optional[str] = ""
    rcs: Optional[str] = ""
    tva_intracommunautaire: Optional[str] = ""
    ape: Optional[str] = ""
    forme_juridique: Optional[str] = ""
    capital: Optional[float] = None
    conditions_generales: Optional[str] = ""
    iban: Optional[str] = ""
    bic: Optional[str] = ""


@router.get("/api/societe")
async def get_societe(request: Request):
    db = request.app.state.db
    doc = await db.societe.find_one({})
    if not doc:
        return SocieteIn().model_dump()
    doc.pop("_id", None)
    return doc


@router.put("/api/societe")
async def update_societe(request: Request, body: SocieteIn):
    db = request.app.state.db
    await db.societe.update_one({}, {"$set": body.model_dump()}, upsert=True)
    return body.model_dump()
