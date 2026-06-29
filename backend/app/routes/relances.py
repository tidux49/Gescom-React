"""
Module Relances impayés multi-niveaux.
Inspiré de FEN_NIVEAU_RELANCE + FEN_EDITION_IMPAYES du source WLangage.
3 niveaux configurables : délai, libellé, message template.
"""
from __future__ import annotations

from datetime import UTC, date, datetime, timedelta
from typing import Optional, List

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/relances", tags=["relances"])

# Config par défaut des niveaux (inspirée de FEN_NIVEAU_RELANCE)
DEFAULT_NIVEAUX = [
    {
        "niveau": 1,
        "libelle": "Relance amiable",
        "delai_jours": 30,
        "message_template": "Nous vous rappelons que la facture {numero} d'un montant de {montant} € est arrivée à échéance le {echeance}. Merci de régulariser cette situation dans les meilleurs délais.",
    },
    {
        "niveau": 2,
        "libelle": "Mise en demeure",
        "delai_jours": 60,
        "message_template": "Malgré notre précédente relance, la facture {numero} d'un montant de {montant} € demeure impayée depuis le {echeance}. Nous vous mettons en demeure de régler cette somme sous 8 jours.",
    },
    {
        "niveau": 3,
        "libelle": "Dernier avertissement",
        "delai_jours": 90,
        "message_template": "La facture {numero} d'un montant de {montant} € est impayée depuis {jours_retard} jours. Sans règlement sous 48h, nous nous verrons contraints d'engager une procédure de recouvrement.",
    },
]


def _serialize(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    return doc


def _oid(v: str) -> ObjectId:
    try:
        return ObjectId(v)
    except Exception:
        raise HTTPException(status_code=400, detail="Identifiant invalide")


# ---------------------------------------------------------------------------
# Schémas
# ---------------------------------------------------------------------------

class NiveauRelance(BaseModel):
    niveau: int = Field(..., ge=1, le=3)
    libelle: str = Field(..., min_length=1)
    delai_jours: int = Field(..., ge=1)
    message_template: str = ""


class NiveauxConfig(BaseModel):
    niveaux: List[NiveauRelance]


class EnvoiRelance(BaseModel):
    niveau: int = Field(..., ge=1, le=3)
    moyen: str = "email"        # email, courrier, telephone
    notes: str = ""


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@router.get("/niveaux")
async def get_niveaux(request: Request):
    """Retourne la config des niveaux (depuis DB ou défaut)."""
    db = request.app.state.db
    doc = await db.relances_config.find_one({"_id": "niveaux"})
    if doc:
        doc.pop("_id")
        return doc
    return {"niveaux": DEFAULT_NIVEAUX}


@router.put("/niveaux")
async def save_niveaux(request: Request, body: NiveauxConfig):
    """Sauvegarde la config des niveaux."""
    db = request.app.state.db
    # Valider qu'on a 3 niveaux avec niveaux 1, 2, 3
    nums = sorted(n.niveau for n in body.niveaux)
    if nums != [1, 2, 3]:
        raise HTTPException(status_code=400, detail="Il faut exactement 3 niveaux numérotés 1, 2, 3")
    # Valider délais croissants
    sorted_niveaux = sorted(body.niveaux, key=lambda x: x.niveau)
    for i in range(1, len(sorted_niveaux)):
        if sorted_niveaux[i].delai_jours <= sorted_niveaux[i-1].delai_jours:
            raise HTTPException(status_code=400, detail="Les délais doivent être croissants (N1 < N2 < N3)")
    data = {"niveaux": [n.model_dump() for n in body.niveaux], "updated_at": datetime.now(UTC)}
    await db.relances_config.update_one({"_id": "niveaux"}, {"$set": data}, upsert=True)
    return data


@router.get("/impayes")
async def get_impayes(
    request: Request,
    niveau_min: int = Query(default=0, description="Niveau minimum (0=tous)"),
    client_id: str = Query(default=""),
):
    """
    Liste les factures impayées ou partiellement payées dépassant l'échéance,
    avec calcul automatique du niveau de relance selon les délais configurés.
    """
    db = request.app.state.db

    # Charger config niveaux
    config_doc = await db.relances_config.find_one({"_id": "niveaux"})
    niveaux = config_doc["niveaux"] if config_doc else DEFAULT_NIVEAUX
    niveaux_sorted = sorted(niveaux, key=lambda x: x["niveau"], reverse=True)

    # Factures en retard
    filtre: dict = {
        "statut": {"$in": ["emise", "partiellement_payee"]},
        "date_echeance": {"$lt": date.today().isoformat()},
    }
    if client_id:
        filtre["client_id"] = client_id

    cursor = db.factures.find(filtre).sort("date_echeance", 1)
    today = date.today()
    impayes = []

    async for doc in cursor:
        echeance_str = doc.get("date_echeance", "")
        try:
            echeance = date.fromisoformat(echeance_str)
        except Exception:
            continue
        jours_retard = (today - echeance).days

        # Calculer niveau
        niveau_calc = 0
        for n in niveaux_sorted:
            if jours_retard >= n["delai_jours"]:
                niveau_calc = n["niveau"]
                break

        if niveau_min > 0 and niveau_calc < niveau_min:
            continue

        # Dernière relance pour cette facture
        derniere = await db.historique_relances.find_one(
            {"facture_id": str(doc["_id"])},
            sort=[("date_relance", -1)]
        )

        doc["id"] = str(doc.pop("_id"))
        impayes.append({
            **doc,
            "jours_retard": jours_retard,
            "niveau_relance": niveau_calc,
            "derniere_relance": {
                "date": derniere["date_relance"] if derniere else None,
                "niveau": derniere["niveau"] if derniere else None,
                "moyen": derniere["moyen"] if derniere else None,
            } if derniere else None,
        })

    return {"total": len(impayes), "items": impayes}


@router.post("/{facture_id}/envoyer")
async def enregistrer_relance(request: Request, facture_id: str, body: EnvoiRelance):
    """Enregistre une relance envoyée pour une facture."""
    db = request.app.state.db
    facture = await db.factures.find_one({"_id": _oid(facture_id)})
    if not facture:
        raise HTTPException(status_code=404, detail="Facture introuvable")
    if facture.get("statut") not in ("emise", "partiellement_payee"):
        raise HTTPException(status_code=400, detail="Facture non relançable dans son statut actuel")

    doc = {
        "facture_id": facture_id,
        "facture_numero": facture.get("numero", ""),
        "client_id": facture.get("client_id", ""),
        "client_nom": facture.get("client_nom", ""),
        "montant_du": facture.get("montant_restant", facture.get("total_ttc", 0)),
        "niveau": body.niveau,
        "moyen": body.moyen,
        "notes": body.notes,
        "date_relance": datetime.now(UTC).isoformat(),
        "created_at": datetime.now(UTC),
    }
    result = await db.historique_relances.insert_one(doc)
    created = await db.historique_relances.find_one({"_id": result.inserted_id})
    return _serialize(created)


@router.get("/historique")
async def historique_relances(
    request: Request,
    facture_id: str = Query(default=""),
    client_id: str = Query(default=""),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
):
    db = request.app.state.db
    filtre: dict = {}
    if facture_id:
        filtre["facture_id"] = facture_id
    if client_id:
        filtre["client_id"] = client_id
    total = await db.historique_relances.count_documents(filtre)
    cursor = db.historique_relances.find(filtre).sort("date_relance", -1).skip(skip).limit(limit)
    docs = [_serialize(doc) async for doc in cursor]
    return {"total": total, "items": docs}


@router.get("/stats")
async def relances_stats(request: Request):
    db = request.app.state.db
    # Config niveaux pour les seuils
    config_doc = await db.relances_config.find_one({"_id": "niveaux"})
    niveaux = config_doc["niveaux"] if config_doc else DEFAULT_NIVEAUX
    delai_n1 = next((n["delai_jours"] for n in niveaux if n["niveau"] == 1), 30)
    delai_n2 = next((n["delai_jours"] for n in niveaux if n["niveau"] == 2), 60)
    delai_n3 = next((n["delai_jours"] for n in niveaux if n["niveau"] == 3), 90)

    today = date.today()
    date_n1 = (today - timedelta(days=delai_n1)).isoformat()
    date_n2 = (today - timedelta(days=delai_n2)).isoformat()
    date_n3 = (today - timedelta(days=delai_n3)).isoformat()

    base = {"statut": {"$in": ["emise", "partiellement_payee"]}}

    n1 = await db.factures.count_documents({**base, "date_echeance": {"$lt": date_n1, "$gte": date_n2}})
    n2 = await db.factures.count_documents({**base, "date_echeance": {"$lt": date_n2, "$gte": date_n3}})
    n3 = await db.factures.count_documents({**base, "date_echeance": {"$lt": date_n3}})

    # Montants
    pipeline = [
        {"$match": {"statut": {"$in": ["emise", "partiellement_payee"]}, "date_echeance": {"$lt": today.isoformat()}}},
        {"$group": {"_id": None, "montant_total": {"$sum": "$montant_restant"}}},
    ]
    agg = await db.factures.aggregate(pipeline).to_list(1)
    montant_total = agg[0]["montant_total"] if agg else 0

    return {
        "niveau_1": n1,
        "niveau_2": n2,
        "niveau_3": n3,
        "total_impayes": n1 + n2 + n3,
        "montant_total_du": round(montant_total, 2),
        "delais": {"n1": delai_n1, "n2": delai_n2, "n3": delai_n3},
    }
