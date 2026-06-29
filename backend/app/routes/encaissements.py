from datetime import UTC, date, datetime
from typing import List
from bson import ObjectId
from fastapi import APIRouter, HTTPException, Request, Query
from pydantic import BaseModel

router = APIRouter(prefix="/api/encaissements")


# ─── Helpers ──────────────────────────────────────────────────────────────────

def _oid(id: str) -> ObjectId:
    try:
        return ObjectId(id)
    except Exception:
        raise HTTPException(400, "ID invalide")


def _ser(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    return doc


async def _next_reference(db) -> str:
    now    = datetime.now(UTC)
    prefix = f"ENC-{now.strftime('%Y%m')}-"
    last   = await db.encaissements.find_one(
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


# ─── Modèles ──────────────────────────────────────────────────────────────────

class Affectation(BaseModel):
    facture_id:      str
    facture_numero:  str
    montant_affecte: float


class EncaissementIn(BaseModel):
    client_id:         str
    client_nom:        str
    date_encaissement: str
    mode_paiement:     str = ""
    reference_banque:  str = ""
    note:              str = ""
    affectations:      List[Affectation] = []


# ─── Routes ───────────────────────────────────────────────────────────────────

@router.get("/factures-ouvertes")
async def factures_ouvertes(
    request:   Request,
    client_id: str = Query(default=""),
):
    """Retourne les factures non soldées d'un client (émises + partiellement payées)."""
    db = request.app.state.db
    filtre: dict = {"statut": {"$in": ["emise", "partiellement_payee"]}}
    if client_id:
        filtre["client_id"] = client_id

    items = []
    async for doc in db.factures.find(filtre).sort("date_echeance", 1):
        ttc    = doc.get("total_ttc", 0) or 0
        paye   = doc.get("montant_paye", 0) or 0
        restant = round(max(0, ttc - paye), 2)
        items.append({
            "id":              str(doc["_id"]),
            "numero":          doc.get("numero", ""),
            "date_emission":   doc.get("date_emission", ""),
            "date_echeance":   doc.get("date_echeance", ""),
            "total_ttc":       round(ttc, 2),
            "montant_paye":    round(paye, 2),
            "restant_a_payer": restant,
            "statut":          doc.get("statut", ""),
            "client_id":       doc.get("client_id", ""),
            "client_nom":      doc.get("client_nom", ""),
        })
    return items


@router.get("/balance")
async def balance_clients(request: Request):
    """Balance âgée par client."""
    db    = request.app.state.db
    today = date.today()

    clients: dict = {}

    async for doc in db.factures.find(
        {"statut": {"$ne": "annulee"}},
        {"client_id": 1, "client_nom": 1,
         "total_ttc": 1, "montant_paye": 1,
         "date_echeance": 1, "statut": 1},
    ):
        cid = doc.get("client_id") or doc.get("client_nom", "")
        if not cid:
            continue
        if cid not in clients:
            clients[cid] = {
                "client_id":       doc.get("client_id", ""),
                "client_nom":      doc.get("client_nom", ""),
                "total_facture":   0.0,
                "total_paye":      0.0,
                "solde":           0.0,
                "non_echu":        0.0,
                "retard_0_30":     0.0,
                "retard_31_60":    0.0,
                "retard_61_90":    0.0,
                "retard_90plus":   0.0,
                "nb_factures":     0,
            }

        ttc   = doc.get("total_ttc",  0) or 0
        paye  = doc.get("montant_paye", 0) or 0
        solde = round(max(0, ttc - paye), 2)

        clients[cid]["total_facture"] += ttc
        clients[cid]["total_paye"]    += paye
        clients[cid]["solde"]         += solde
        clients[cid]["nb_factures"]   += 1

        # Ventilation aging pour les montants encore dus
        if solde > 0 and doc.get("statut") not in ("payee",):
            echeance_str = doc.get("date_echeance", "")
            if echeance_str:
                try:
                    echeance     = date.fromisoformat(str(echeance_str)[:10])
                    jours_retard = (today - echeance).days
                    if jours_retard <= 0:
                        clients[cid]["non_echu"]     += solde
                    elif jours_retard <= 30:
                        clients[cid]["retard_0_30"]  += solde
                    elif jours_retard <= 60:
                        clients[cid]["retard_31_60"] += solde
                    elif jours_retard <= 90:
                        clients[cid]["retard_61_90"] += solde
                    else:
                        clients[cid]["retard_90plus"] += solde
                except ValueError:
                    clients[cid]["non_echu"] += solde

    result = sorted(clients.values(), key=lambda x: x["solde"], reverse=True)
    for c in result:
        for k in ("total_facture", "total_paye", "solde",
                  "non_echu", "retard_0_30", "retard_31_60",
                  "retard_61_90", "retard_90plus"):
            c[k] = round(c[k], 2)
    return result


@router.get("")
async def list_encaissements(
    request: Request,
    client_id: str = Query(default=""),
    q:         str = Query(default=""),
    skip:  int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
):
    db = request.app.state.db
    filtre: dict = {}
    if client_id:
        filtre["client_id"] = client_id
    if q:
        filtre["$or"] = [
            {"reference":       {"$regex": q, "$options": "i"}},
            {"client_nom":      {"$regex": q, "$options": "i"}},
            {"reference_banque": {"$regex": q, "$options": "i"}},
        ]

    total = await db.encaissements.count_documents(filtre)
    items = []
    async for doc in db.encaissements.find(filtre).sort("date_encaissement", -1).skip(skip).limit(limit):
        items.append(_ser(doc))
    return {"items": items, "total": total, "skip": skip, "limit": limit}


@router.get("/{id}")
async def get_encaissement(request: Request, id: str):
    db  = request.app.state.db
    doc = await db.encaissements.find_one({"_id": _oid(id)})
    if not doc:
        raise HTTPException(404, "Encaissement introuvable")
    return _ser(doc)


@router.post("", status_code=201)
async def create_encaissement(request: Request, body: EncaissementIn):
    db = request.app.state.db

    affectations_valides = [a for a in body.affectations if a.montant_affecte > 0]
    if not affectations_valides:
        raise HTTPException(400, "Ajoutez au moins une affectation avec un montant > 0")

    montant_total = sum(a.montant_affecte for a in affectations_valides)
    ref = await _next_reference(db)

    doc = body.model_dump()
    doc["reference"]     = ref
    doc["montant"]       = round(montant_total, 2)
    doc["affectations"]  = [a.model_dump() for a in affectations_valides]
    doc["created_at"]    = datetime.now(UTC).isoformat()

    res = await db.encaissements.insert_one(doc)

    # Mettre à jour chaque facture affectée
    for aff in affectations_valides:
        facture = await db.factures.find_one({"_id": _oid(aff.facture_id)})
        if not facture:
            continue

        nouveau_paye = (facture.get("montant_paye") or 0) + aff.montant_affecte
        total_ttc    = facture.get("total_ttc", 0) or 0

        update: dict = {
            "montant_paye": round(nouveau_paye, 2),
            "updated_at":   datetime.now(UTC).isoformat(),
        }

        if nouveau_paye >= total_ttc - 0.01:   # tolérance arrondi 1 centime
            update["statut"]        = "payee"
            update["date_paiement"] = body.date_encaissement
            update["mode_paiement"] = body.mode_paiement
        else:
            update["statut"] = "partiellement_payee"

        await db.factures.update_one({"_id": _oid(aff.facture_id)}, {"$set": update})

    doc["id"] = str(res.inserted_id)
    doc.pop("_id", None)
    return doc


@router.delete("/{id}", status_code=204)
async def delete_encaissement(request: Request, id: str):
    db  = request.app.state.db
    enc = await db.encaissements.find_one({"_id": _oid(id)})
    if not enc:
        raise HTTPException(404, "Encaissement introuvable")

    # Reverser les affectations
    for aff in enc.get("affectations", []):
        montant_aff = aff.get("montant_affecte", 0)
        if montant_aff <= 0:
            continue
        facture = await db.factures.find_one({"_id": _oid(aff["facture_id"])})
        if not facture:
            continue

        nouveau_paye = max(0, (facture.get("montant_paye") or 0) - montant_aff)
        total_ttc    = facture.get("total_ttc", 0) or 0

        update: dict = {
            "montant_paye": round(nouveau_paye, 2),
            "updated_at":   datetime.now(UTC).isoformat(),
        }
        if nouveau_paye <= 0.01:
            update["statut"]        = "emise"
            update["date_paiement"] = None
            update["mode_paiement"] = ""
        elif nouveau_paye < total_ttc - 0.01:
            update["statut"] = "partiellement_payee"

        await db.factures.update_one({"_id": _oid(aff["facture_id"])}, {"$set": update})

    await db.encaissements.delete_one({"_id": _oid(id)})
