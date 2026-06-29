"""
Routes CRUD pour le module Devis.
Cycle : brouillon → envoyé → accepté / refusé / expiré
Transfert devis → commande en un clic.
"""
from __future__ import annotations

from datetime import UTC, date, datetime
from typing import Optional

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/devis", tags=["devis"])

STATUTS_VALIDES = {"brouillon", "envoye", "accepte", "refuse", "expire"}

TRANSITIONS = {
    "brouillon": ["envoye", "accepte", "refuse", "expire"],
    "envoye":    ["accepte", "refuse", "expire"],
    "accepte":   [],   # terminal (sauf transfert → commande)
    "refuse":    [],
    "expire":    [],
}


def _oid(value: str) -> ObjectId:
    try:
        return ObjectId(value)
    except Exception:
        raise HTTPException(400, "Identifiant invalide")


def _ser(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    return doc


# ─── Schémas ─────────────────────────────────────────────────────────────────

class LigneDevis(BaseModel):
    reference: str = ""
    designation: str = Field(..., min_length=1)
    quantite: float = Field(default=1.0, gt=0)
    unite: str = ""
    prix_unitaire_ht: float = Field(default=0.0, ge=0)
    remise_pct: float = Field(default=0.0, ge=0, le=100)
    taux_tva: float = Field(default=20.0, ge=0)


class DevisCreate(BaseModel):
    client_id: str
    client_nom: str = ""
    date_devis: date = Field(default_factory=date.today)
    date_validite: Optional[date] = None
    lignes: list[LigneDevis] = []
    mode_reglement: str = ""
    vendeur: str = ""
    note: str = ""
    objet: str = ""            # objet / intitulé du devis


class DevisUpdate(BaseModel):
    client_id: Optional[str] = None
    client_nom: Optional[str] = None
    date_devis: Optional[date] = None
    date_validite: Optional[date] = None
    lignes: Optional[list[LigneDevis]] = None
    mode_reglement: Optional[str] = None
    vendeur: Optional[str] = None
    note: Optional[str] = None
    objet: Optional[str] = None


class StatutUpdate(BaseModel):
    statut: str


# ─── Helpers ─────────────────────────────────────────────────────────────────

def _calcule_totaux(lignes: list[dict]) -> dict:
    total_ht = total_tva = 0.0
    for lg in lignes:
        pu  = lg["prix_unitaire_ht"]
        qte = lg["quantite"]
        rem = lg.get("remise_pct", 0.0)
        tva = lg.get("taux_tva", 20.0)
        ht  = pu * qte * (1 - rem / 100)
        tv  = ht * tva / 100
        lg["montant_ht"]  = round(ht, 4)
        lg["montant_tva"] = round(tv, 4)
        lg["montant_ttc"] = round(ht + tv, 4)
        total_ht  += ht
        total_tva += tv
    return {
        "total_ht":  round(total_ht, 2),
        "total_tva": round(total_tva, 2),
        "total_ttc": round(total_ht + total_tva, 2),
    }


async def _next_reference(db) -> str:
    """Génère DEV-YYYYMM-XXXX."""
    now    = datetime.now(UTC)
    prefix = f"DEV-{now.strftime('%Y%m')}-"
    last   = await db.devis.find_one(
        {"reference": {"$regex": f"^{prefix}"}},
        sort=[("reference", -1)],
    )
    seq = 1
    if last:
        try:
            seq = int(last["reference"].split("-")[-1]) + 1
        except (ValueError, IndexError):
            pass
    return f"{prefix}{seq:04d}"


# ─── Routes ──────────────────────────────────────────────────────────────────

@router.get("")
async def list_devis(
    request: Request,
    client_id: str = Query(default=""),
    statut:    str = Query(default=""),
    q:         str = Query(default=""),
    transfere: Optional[bool] = Query(default=None),
    skip:  int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
):
    db = request.app.state.db
    filtre: dict = {}
    if client_id:
        filtre["client_id"] = client_id
    if statut:
        filtre["statut"] = statut
    if transfere is not None:
        filtre["transfere"] = transfere
    if q:
        filtre["$or"] = [
            {"reference":  {"$regex": q, "$options": "i"}},
            {"client_nom": {"$regex": q, "$options": "i"}},
            {"objet":      {"$regex": q, "$options": "i"}},
        ]

    total = await db.devis.count_documents(filtre)
    items = []
    async for doc in db.devis.find(filtre).sort("date_devis", -1).skip(skip).limit(limit):
        items.append(_ser(doc))
    return {"items": items, "total": total, "skip": skip, "limit": limit}


@router.post("", status_code=201)
async def create_devis(request: Request, body: DevisCreate):
    db  = request.app.state.db
    ref = await _next_reference(db)

    lignes = [lg.model_dump() for lg in body.lignes]
    totaux = _calcule_totaux(lignes)

    doc = body.model_dump()
    doc.update({
        "reference":    ref,
        "lignes":       lignes,
        "statut":       "brouillon",
        "transfere":    False,
        "commande_id":  None,
        "created_at":   datetime.now(UTC).isoformat(),
        **totaux,
    })
    # Sérialiser les dates
    for f in ("date_devis", "date_validite"):
        if doc.get(f) and not isinstance(doc[f], str):
            doc[f] = str(doc[f])

    res = await db.devis.insert_one(doc)
    doc["id"] = str(res.inserted_id)
    doc.pop("_id", None)
    return doc


@router.get("/{id}")
async def get_devis(request: Request, id: str):
    db  = request.app.state.db
    doc = await db.devis.find_one({"_id": _oid(id)})
    if not doc:
        raise HTTPException(404, "Devis introuvable")
    return _ser(doc)


@router.put("/{id}")
async def update_devis(request: Request, id: str, body: DevisUpdate):
    db  = request.app.state.db
    doc = await db.devis.find_one({"_id": _oid(id)})
    if not doc:
        raise HTTPException(404, "Devis introuvable")
    if doc.get("statut") not in ("brouillon", "envoye"):
        raise HTTPException(400, "Seuls les devis en brouillon ou envoyé sont modifiables")

    patch = {k: v for k, v in body.model_dump().items() if v is not None}

    if "lignes" in patch:
        lignes = [lg.model_dump() if hasattr(lg, "model_dump") else lg for lg in body.lignes]
        patch["lignes"] = lignes
        patch.update(_calcule_totaux(lignes))

    for f in ("date_devis", "date_validite"):
        if patch.get(f) and not isinstance(patch[f], str):
            patch[f] = str(patch[f])

    await db.devis.update_one({"_id": _oid(id)}, {"$set": patch})
    doc = await db.devis.find_one({"_id": _oid(id)})
    return _ser(doc)


@router.patch("/{id}/statut")
async def change_statut(request: Request, id: str, body: StatutUpdate):
    db  = request.app.state.db
    doc = await db.devis.find_one({"_id": _oid(id)})
    if not doc:
        raise HTTPException(404, "Devis introuvable")
    nouveau = body.statut
    if nouveau not in STATUTS_VALIDES:
        raise HTTPException(400, f"Statut '{nouveau}' invalide")
    autorise = TRANSITIONS.get(doc["statut"], [])
    if nouveau not in autorise:
        raise HTTPException(400, f"Transition {doc['statut']} → {nouveau} non autorisée")
    await db.devis.update_one({"_id": _oid(id)}, {"$set": {"statut": nouveau}})
    doc = await db.devis.find_one({"_id": _oid(id)})
    return _ser(doc)


@router.post("/{id}/transferer")
async def transferer_en_commande(request: Request, id: str):
    """Transforme un devis accepté en commande vente."""
    db  = request.app.state.db
    doc = await db.devis.find_one({"_id": _oid(id)})
    if not doc:
        raise HTTPException(404, "Devis introuvable")
    if doc.get("transfere"):
        raise HTTPException(400, "Ce devis a déjà été transféré en commande")
    if doc.get("statut") not in ("brouillon", "envoye", "accepte"):
        raise HTTPException(400, "Seul un devis brouillon/envoyé/accepté peut être transféré")

    # Générer référence commande
    now    = datetime.now(UTC)
    prefix = f"CMD-{now.strftime('%Y%m')}-"
    last   = await db.commandes.find_one(
        {"reference": {"$regex": f"^{prefix}"}}, sort=[("reference", -1)]
    )
    seq = 1
    if last:
        try:
            seq = int(last["reference"].split("-")[-1]) + 1
        except (ValueError, IndexError):
            pass
    ref_cmd = f"{prefix}{seq:04d}"

    # Convertir lignes devis → lignes commande
    lignes_cmd = []
    for lg in doc.get("lignes", []):
        lignes_cmd.append({
            "reference":        lg.get("reference", ""),
            "designation":      lg["designation"],
            "quantite":         lg["quantite"],
            "unite":            lg.get("unite", ""),
            "prix_unitaire_ht": lg["prix_unitaire_ht"],
            "remise_pct":       lg.get("remise_pct", 0.0),
            "taux_tva":         lg.get("taux_tva", 20.0),
            "montant_ht":       lg.get("montant_ht", 0.0),
            "montant_tva":      lg.get("montant_tva", 0.0),
            "montant_ttc":      lg.get("montant_ttc", 0.0),
        })

    commande = {
        "reference":      ref_cmd,
        "client_id":      doc["client_id"],
        "client_nom":     doc.get("client_nom", ""),
        "date_commande":  str(date.today()),
        "date_livraison_prevue": None,
        "statut":         "brouillon",
        "lignes":         lignes_cmd,
        "mode_reglement": doc.get("mode_reglement", ""),
        "transporteur":   "",
        "note":           f"Issu du devis {doc['reference']}. {doc.get('note', '')}".strip(". "),
        "adresse_livraison_differente": False,
        "adresse_livraison": None,
        "total_ht":  doc.get("total_ht", 0),
        "total_tva": doc.get("total_tva", 0),
        "total_ttc": doc.get("total_ttc", 0),
        "created_at": now.isoformat(),
        "devis_id":   str(doc["_id"]),
    }

    res = await db.commandes.insert_one(commande)
    cmd_id = str(res.inserted_id)

    # Marquer le devis
    await db.devis.update_one(
        {"_id": _oid(id)},
        {"$set": {"transfere": True, "commande_id": cmd_id, "statut": "accepte"}},
    )

    return {"commande_id": cmd_id, "reference": ref_cmd}


@router.delete("/{id}", status_code=204)
async def delete_devis(request: Request, id: str):
    db  = request.app.state.db
    doc = await db.devis.find_one({"_id": _oid(id)})
    if not doc:
        raise HTTPException(404, "Devis introuvable")
    if doc.get("transfere"):
        raise HTTPException(400, "Impossible de supprimer un devis transféré en commande")
    await db.devis.delete_one({"_id": _oid(id)})
