"""
Routes CRUD + agrégation pour le module Commandes.
Inspiré de cCommande / cEntetecommande / cLgCommande du source WLangage.
"""
from __future__ import annotations

from datetime import UTC, date, datetime
from typing import Optional

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/commandes", tags=["commandes"])

# ---------------------------------------------------------------------------
# Constantes statuts (miroir des constantes WLangage C_TICKET, C_FACTURE…)
# ---------------------------------------------------------------------------
STATUTS = {"brouillon", "confirmee", "bl", "facturee", "annulee"}


def _oid(value: str) -> ObjectId:
    try:
        return ObjectId(value)
    except Exception:
        raise HTTPException(status_code=400, detail="Identifiant invalide")


def _serialize(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    return doc


# ---------------------------------------------------------------------------
# Schémas
# ---------------------------------------------------------------------------

class LigneCommande(BaseModel):
    reference: str = ""
    designation: str = Field(..., min_length=1)
    quantite: float = Field(..., gt=0)
    prix_unitaire_ht: float = Field(..., ge=0)
    remise_pct: float = Field(default=0.0, ge=0, le=100)
    taux_tva: float = Field(default=20.0, ge=0)
    unite: str = ""


class CommandeCreate(BaseModel):
    client_id: str
    client_nom: str = ""
    date_commande: date = Field(default_factory=date.today)
    date_livraison_prevue: Optional[date] = None
    statut: str = "brouillon"
    lignes: list[LigneCommande] = []
    mode_reglement: str = ""
    transporteur: str = ""
    note: str = ""
    adresse_livraison_differente: bool = False
    adresse_livraison: Optional[dict] = None


class CommandeUpdate(BaseModel):
    date_commande: Optional[date] = None
    date_livraison_prevue: Optional[date] = None
    statut: Optional[str] = None
    lignes: Optional[list[LigneCommande]] = None
    mode_reglement: Optional[str] = None
    transporteur: Optional[str] = None
    note: Optional[str] = None
    adresse_livraison_differente: Optional[bool] = None
    adresse_livraison: Optional[dict] = None


# ---------------------------------------------------------------------------
# Helpers calcul
# ---------------------------------------------------------------------------

def _calcule_totaux(lignes: list[dict]) -> dict:
    total_ht = 0.0
    total_tva = 0.0
    for lg in lignes:
        pu = lg["prix_unitaire_ht"]
        qte = lg["quantite"]
        remise = lg.get("remise_pct", 0.0)
        tva = lg.get("taux_tva", 20.0)
        ht_brut = pu * qte
        ht_net = ht_brut * (1 - remise / 100)
        montant_tva = ht_net * tva / 100
        lg["montant_ht"] = round(ht_net, 4)
        lg["montant_tva"] = round(montant_tva, 4)
        lg["montant_ttc"] = round(ht_net + montant_tva, 4)
        total_ht += ht_net
        total_tva += montant_tva
    return {
        "total_ht": round(total_ht, 2),
        "total_tva": round(total_tva, 2),
        "total_ttc": round(total_ht + total_tva, 2),
    }


async def _next_reference(db) -> str:
    """Génère une référence CMD-YYYYMM-XXXX."""
    now = datetime.now(UTC)
    prefix = f"CMD-{now.strftime('%Y%m')}-"
    result = await db.commandes.find_one(
        {"reference": {"$regex": f"^{prefix}"}},
        sort=[("reference", -1)],
    )
    if result:
        try:
            seq = int(result["reference"].split("-")[-1]) + 1
        except (ValueError, IndexError):
            seq = 1
    else:
        seq = 1
    return f"{prefix}{seq:04d}"


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@router.get("")
async def list_commandes(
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
            {"reference": {"$regex": q, "$options": "i"}},
            {"client_nom": {"$regex": q, "$options": "i"}},
        ]
    total = await db.commandes.count_documents(filtre)
    cursor = db.commandes.find(filtre).sort("date_commande", -1).skip(skip).limit(limit)
    docs = [_serialize(doc) async for doc in cursor]
    return {"total": total, "skip": skip, "limit": limit, "items": docs}


@router.post("", status_code=201)
async def create_commande(request: Request, body: CommandeCreate):
    db = request.app.state.db
    if body.statut not in STATUTS:
        raise HTTPException(status_code=400, detail=f"Statut invalide. Valeurs : {STATUTS}")

    doc = body.model_dump()
    doc["date_commande"] = doc["date_commande"].isoformat()
    if doc.get("date_livraison_prevue"):
        doc["date_livraison_prevue"] = doc["date_livraison_prevue"].isoformat()

    lignes = [lg for lg in doc.get("lignes", [])]
    totaux = _calcule_totaux(lignes)
    doc["lignes"] = lignes
    doc.update(totaux)
    doc["reference"] = await _next_reference(db)
    doc["created_at"] = datetime.now(UTC)
    doc["updated_at"] = datetime.now(UTC)

    result = await db.commandes.insert_one(doc)
    created = await db.commandes.find_one({"_id": result.inserted_id})
    return _serialize(created)


@router.get("/stats")
async def stats_commandes(request: Request):
    """
    Pipeline d'agrégation : totaux et répartition par statut.
    Utilisé par le tableau de bord.
    """
    db = request.app.state.db
    pipeline_statuts = [
        {
            "$group": {
                "_id": "$statut",
                "count": {"$sum": 1},
                "total_ht": {"$sum": "$total_ht"},
                "total_ttc": {"$sum": "$total_ttc"},
            }
        },
        {"$sort": {"_id": 1}},
    ]
    pipeline_top_clients = [
        {"$match": {"statut": {"$in": ["confirmee", "bl", "facturee"]}}},
        {
            "$group": {
                "_id": "$client_id",
                "client_nom": {"$first": "$client_nom"},
                "nb_commandes": {"$sum": 1},
                "ca_ht": {"$sum": "$total_ht"},
            }
        },
        {"$sort": {"ca_ht": -1}},
        {"$limit": 10},
    ]
    pipeline_mensuel = [
        {"$match": {"statut": {"$in": ["confirmee", "bl", "facturee"]}}},
        {
            "$group": {
                "_id": {"$substr": ["$date_commande", 0, 7]},
                "nb": {"$sum": 1},
                "ca_ht": {"$sum": "$total_ht"},
            }
        },
        {"$sort": {"_id": 1}},
        {"$limit": 12},
    ]
    par_statut = await db.commandes.aggregate(pipeline_statuts).to_list(None)
    top_clients = await db.commandes.aggregate(pipeline_top_clients).to_list(None)
    par_mois = await db.commandes.aggregate(pipeline_mensuel).to_list(None)
    return {
        "par_statut": par_statut,
        "top_clients": top_clients,
        "par_mois": par_mois,
    }


@router.get("/{commande_id}")
async def get_commande(request: Request, commande_id: str):
    db = request.app.state.db
    doc = await db.commandes.find_one({"_id": _oid(commande_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Commande introuvable")
    return _serialize(doc)


@router.patch("/{commande_id}")
async def update_commande(request: Request, commande_id: str, body: CommandeUpdate):
    db = request.app.state.db
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="Aucune donnée à mettre à jour")

    if "statut" in updates and updates["statut"] not in STATUTS:
        raise HTTPException(status_code=400, detail=f"Statut invalide. Valeurs : {STATUTS}")

    if "date_commande" in updates:
        updates["date_commande"] = updates["date_commande"].isoformat()
    if "date_livraison_prevue" in updates and updates["date_livraison_prevue"]:
        updates["date_livraison_prevue"] = updates["date_livraison_prevue"].isoformat()

    if "lignes" in updates:
        lignes = [lg.model_dump() if hasattr(lg, "model_dump") else lg for lg in updates["lignes"]]
        totaux = _calcule_totaux(lignes)
        updates["lignes"] = lignes
        updates.update(totaux)

    updates["updated_at"] = datetime.now(UTC)
    result = await db.commandes.update_one({"_id": _oid(commande_id)}, {"$set": updates})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Commande introuvable")
    doc = await db.commandes.find_one({"_id": _oid(commande_id)})
    return _serialize(doc)


@router.delete("/{commande_id}", status_code=204)
async def delete_commande(request: Request, commande_id: str):
    db = request.app.state.db
    # On ne supprime pas une commande confirmée/facturée
    doc = await db.commandes.find_one({"_id": _oid(commande_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Commande introuvable")
    if doc.get("statut") in ("facturee", "bl"):
        raise HTTPException(
            status_code=409,
            detail="Impossible de supprimer une commande en cours de livraison ou facturée",
        )
    await db.commandes.delete_one({"_id": _oid(commande_id)})
