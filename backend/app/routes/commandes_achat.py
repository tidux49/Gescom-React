"""
Module Commandes d'achat (approvisionnement fournisseurs).
Inspiré de cCommande_ACHAT du source WLangage.
Workflow : brouillon → confirmee → en_livraison → receptionnee | annulee
"""
from __future__ import annotations

from datetime import UTC, date, datetime
from typing import Optional, List

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/commandes-achat", tags=["commandes-achat"])

STATUTS_VALIDES = {"brouillon", "confirmee", "en_livraison", "receptionnee", "annulee"}
TRANSITIONS = {
    "brouillon": ["confirmee", "annulee"],
    "confirmee": ["en_livraison", "annulee"],
    "en_livraison": ["receptionnee", "annulee"],
    "receptionnee": [],
    "annulee": [],
}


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

class LigneAchat(BaseModel):
    article_id: str = ""
    article_code: str = ""
    designation: str = Field(..., min_length=1)
    unite: str = "U"
    qte_commandee: float = Field(..., gt=0)
    qte_recue: float = 0.0
    prix_achat_ht: float = Field(..., ge=0)
    taux_tva: float = 20.0
    montant_ht: float = 0.0
    montant_tva: float = 0.0
    montant_ttc: float = 0.0


class CommandeAchatCreate(BaseModel):
    fournisseur_id: str = Field(..., min_length=1)
    fournisseur_nom: str = ""
    fournisseur_code: str = ""
    date_commande: date = Field(default_factory=date.today)
    date_livraison_prevue: Optional[date] = None
    lignes: List[LigneAchat] = Field(..., min_length=1)
    note: str = ""
    lieu_livraison: str = ""


class StatutUpdate(BaseModel):
    statut: str


class ReceptionLigne(BaseModel):
    article_id: str = ""
    article_code: str = ""
    designation: str = ""
    qte_recue: float = Field(..., ge=0)


class ReceptionBody(BaseModel):
    date_reception: date = Field(default_factory=date.today)
    lignes: List[ReceptionLigne]
    note: str = ""
    mise_a_jour_stock: bool = True    # Si True, incrémente stock_actuel des articles


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

async def _next_reference(db) -> str:
    now = datetime.now(UTC)
    prefix = f"CA{now.year}{now.month:02d}"
    pipeline = [
        {"$match": {"reference": {"$regex": f"^{prefix}"}}},
        {"$count": "n"},
    ]
    result = await db.commandes_achat.aggregate(pipeline).to_list(1)
    n = result[0]["n"] + 1 if result else 1
    return f"{prefix}{n:04d}"


def _calc_lignes(lignes: List[LigneAchat]) -> tuple[float, float, float]:
    total_ht = total_tva = total_ttc = 0.0
    for l in lignes:
        ht = round(l.qte_commandee * l.prix_achat_ht, 4)
        tva = round(ht * l.taux_tva / 100, 4)
        ttc = round(ht + tva, 4)
        l.montant_ht = ht
        l.montant_tva = tva
        l.montant_ttc = ttc
        total_ht += ht
        total_tva += tva
        total_ttc += ttc
    return round(total_ht, 2), round(total_tva, 2), round(total_ttc, 2)


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@router.get("")
async def list_commandes_achat(
    request: Request,
    q: str = Query(default=""),
    statut: str = Query(default=""),
    fournisseur_id: str = Query(default=""),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
):
    db = request.app.state.db
    filtre: dict = {}
    if q:
        filtre["$or"] = [
            {"reference": {"$regex": q, "$options": "i"}},
            {"fournisseur_nom": {"$regex": q, "$options": "i"}},
        ]
    if statut:
        filtre["statut"] = statut
    if fournisseur_id:
        filtre["fournisseur_id"] = fournisseur_id
    total = await db.commandes_achat.count_documents(filtre)
    cursor = db.commandes_achat.find(filtre).sort("date_commande", -1).skip(skip).limit(limit)
    docs = [_serialize(doc) async for doc in cursor]
    return {"total": total, "skip": skip, "limit": limit, "items": docs}


@router.post("", status_code=201)
async def create_commande_achat(request: Request, body: CommandeAchatCreate):
    db = request.app.state.db
    # Vérifier fournisseur
    fournisseur = await db.fournisseurs.find_one({"_id": _oid(body.fournisseur_id)})
    if not fournisseur:
        raise HTTPException(status_code=404, detail="Fournisseur introuvable")

    lignes = body.lignes
    total_ht, total_tva, total_ttc = _calc_lignes(lignes)

    doc = {
        "reference": await _next_reference(db),
        "fournisseur_id": body.fournisseur_id,
        "fournisseur_nom": fournisseur.get("nom", body.fournisseur_nom),
        "fournisseur_code": fournisseur.get("code", body.fournisseur_code),
        "date_commande": body.date_commande.isoformat(),
        "date_livraison_prevue": body.date_livraison_prevue.isoformat() if body.date_livraison_prevue else None,
        "date_reception": None,
        "statut": "brouillon",
        "lignes": [l.model_dump() for l in lignes],
        "total_ht": total_ht,
        "total_tva": total_tva,
        "total_ttc": total_ttc,
        "note": body.note,
        "lieu_livraison": body.lieu_livraison,
        "created_at": datetime.now(UTC),
        "updated_at": datetime.now(UTC),
    }
    result = await db.commandes_achat.insert_one(doc)
    created = await db.commandes_achat.find_one({"_id": result.inserted_id})
    return _serialize(created)


@router.get("/stats")
async def commandes_achat_stats(request: Request):
    db = request.app.state.db
    pipeline = [
        {
            "$group": {
                "_id": "$statut",
                "count": {"$sum": 1},
                "total_ttc": {"$sum": "$total_ttc"},
            }
        }
    ]
    agg = await db.commandes_achat.aggregate(pipeline).to_list(20)
    by_statut = {a["_id"]: {"count": a["count"], "total_ttc": a["total_ttc"]} for a in agg}
    return {"by_statut": by_statut}


@router.get("/{commande_id}")
async def get_commande_achat(request: Request, commande_id: str):
    db = request.app.state.db
    doc = await db.commandes_achat.find_one({"_id": _oid(commande_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Commande achat introuvable")
    return _serialize(doc)


@router.patch("/{commande_id}/statut")
async def update_statut(request: Request, commande_id: str, body: StatutUpdate):
    db = request.app.state.db
    if body.statut not in STATUTS_VALIDES:
        raise HTTPException(status_code=400, detail=f"Statut invalide : {body.statut}")
    doc = await db.commandes_achat.find_one({"_id": _oid(commande_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Commande achat introuvable")
    statut_actuel = doc["statut"]
    if body.statut not in TRANSITIONS.get(statut_actuel, []):
        raise HTTPException(
            status_code=400,
            detail=f"Transition {statut_actuel} → {body.statut} non autorisée"
        )
    await db.commandes_achat.update_one(
        {"_id": _oid(commande_id)},
        {"$set": {"statut": body.statut, "updated_at": datetime.now(UTC)}}
    )
    doc = await db.commandes_achat.find_one({"_id": _oid(commande_id)})
    return _serialize(doc)


@router.post("/{commande_id}/reception")
async def receptionner(request: Request, commande_id: str, body: ReceptionBody):
    """
    Réceptionne tout ou partie d'une commande achat.
    Si mise_a_jour_stock=True, incrémente le stock de chaque article reçu.
    Passe automatiquement au statut 'receptionnee' si tout est reçu.
    """
    db = request.app.state.db
    doc = await db.commandes_achat.find_one({"_id": _oid(commande_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Commande achat introuvable")
    if doc["statut"] not in ("confirmee", "en_livraison"):
        raise HTTPException(status_code=400, detail="Commande non réceptionnable dans l'état actuel")

    # Mise à jour des quantités reçues par ligne
    lignes = doc["lignes"]
    reception_map = {r.article_code: r.qte_recue for r in body.lignes if r.article_code}

    tout_recu = True
    for ligne in lignes:
        code = ligne.get("article_code", "")
        if code in reception_map:
            new_qte = ligne.get("qte_recue", 0) + reception_map[code]
            ligne["qte_recue"] = new_qte
        if ligne.get("qte_recue", 0) < ligne.get("qte_commandee", 0):
            tout_recu = False

        # Mise à jour stock article
        if body.mise_a_jour_stock and code in reception_map and reception_map[code] > 0:
            article_id = ligne.get("article_id", "")
            if article_id:
                try:
                    await db.articles.update_one(
                        {"_id": _oid(article_id)},
                        {
                            "$inc": {"stock_actuel": reception_map[code]},
                            "$set": {"updated_at": datetime.now(UTC)},
                        }
                    )
                except Exception:
                    pass  # Article peut ne plus exister

    nouveau_statut = "receptionnee" if tout_recu else "en_livraison"
    await db.commandes_achat.update_one(
        {"_id": _oid(commande_id)},
        {
            "$set": {
                "lignes": lignes,
                "statut": nouveau_statut,
                "date_reception": body.date_reception.isoformat(),
                "note_reception": body.note,
                "updated_at": datetime.now(UTC),
            }
        }
    )
    doc = await db.commandes_achat.find_one({"_id": _oid(commande_id)})
    return _serialize(doc)
