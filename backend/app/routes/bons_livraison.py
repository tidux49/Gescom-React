"""
Module Bons de Livraison (BL).
Inspiré de LISTE_BL.WDW, FICHE_BL.wdw, FI_BL.wdw du source WLangage.

Chaîne commerciale : Devis → Commande → BL → Facture
Un BL est créé depuis une commande (transfert total ou partiel).
Quand il est validé, il génère automatiquement des mouvements de stock (sortie).
"""
from __future__ import annotations

from datetime import UTC, date, datetime
from typing import Optional

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/bons-livraison", tags=["bons-livraison"])

STATUTS = {"brouillon", "valide", "transfere", "annule"}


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

class LigneBL(BaseModel):
    article_id: str = ""
    reference: str = ""
    designation: str = Field(..., min_length=1)
    quantite: float = Field(..., gt=0)
    quantite_commandee: float = 0.0      # qté d'origine sur la commande
    prix_unitaire_ht: float = Field(..., ge=0)
    remise_pct: float = Field(default=0.0, ge=0, le=100)
    taux_tva: float = Field(default=20.0, ge=0)
    unite: str = ""
    poids_unitaire: float = 0.0          # kg — comme _moPoidsUnitaire WLangage


class BLCreate(BaseModel):
    commande_id: str = ""
    commande_reference: str = ""
    client_id: str
    client_nom: str = ""
    date_bl: date = Field(default_factory=date.today)
    date_livraison: Optional[date] = None
    statut: str = "brouillon"
    lignes: list[LigneBL] = []
    transporteur: str = ""
    nb_colis: int = 0
    poids_total: float = 0.0
    note: str = ""
    adresse_livraison: Optional[dict] = None


class BLUpdate(BaseModel):
    date_bl: Optional[date] = None
    date_livraison: Optional[date] = None
    statut: Optional[str] = None
    lignes: Optional[list[LigneBL]] = None
    transporteur: Optional[str] = None
    nb_colis: Optional[int] = None
    poids_total: Optional[float] = None
    note: Optional[str] = None
    adresse_livraison: Optional[dict] = None


# ---------------------------------------------------------------------------
# Helpers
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
    now = datetime.now(UTC)
    prefix = f"BL-{now.strftime('%Y%m')}-"
    result = await db.bons_livraison.find_one(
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


async def _mouvement_stock(db, article_id: str, article_code: str,
                            article_designation: str, quantite: float,
                            type_mouvement: str, origine: str,
                            origine_id: str, origine_reference: str,
                            note: str = "") -> None:
    """Enregistre un mouvement de stock et met à jour le stock article."""
    if not article_id:
        return
    try:
        oid = ObjectId(article_id)
    except Exception:
        return

    article = await db.articles.find_one({"_id": oid})
    if not article:
        return

    stock_avant = article.get("stock_actuel", 0.0)
    delta = quantite if type_mouvement == "entree" else -quantite
    stock_apres = stock_avant + delta

    await db.articles.update_one(
        {"_id": oid},
        {"$set": {"stock_actuel": round(stock_apres, 4)}}
    )

    mouvement = {
        "article_id": article_id,
        "article_code": article_code or article.get("code", ""),
        "article_designation": article_designation or article.get("designation", ""),
        "type_mouvement": type_mouvement,
        "quantite": abs(quantite),
        "stock_avant": stock_avant,
        "stock_apres": stock_apres,
        "date_mouvement": date.today().isoformat(),
        "origine": origine,
        "origine_id": origine_id,
        "origine_reference": origine_reference,
        "note": note,
        "created_at": datetime.now(UTC),
    }
    await db.mouvements_stock.insert_one(mouvement)


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@router.get("")
async def list_bls(
    request: Request,
    statut: Optional[str] = None,
    client_id: Optional[str] = None,
    commande_id: Optional[str] = None,
    q: Optional[str] = Query(None),
    skip: int = 0,
    limit: int = 50,
):
    db = request.app.state.db
    filtre: dict = {}
    if statut:
        filtre["statut"] = statut
    if client_id:
        filtre["client_id"] = client_id
    if commande_id:
        filtre["commande_id"] = commande_id
    if q:
        filtre["$or"] = [
            {"reference": {"$regex": q, "$options": "i"}},
            {"client_nom": {"$regex": q, "$options": "i"}},
        ]
    cursor = db.bons_livraison.find(filtre).sort("date_bl", -1).skip(skip).limit(limit)
    total = await db.bons_livraison.count_documents(filtre)
    docs = [_serialize(doc) async for doc in cursor]
    return {"items": docs, "total": total}


@router.post("", status_code=201)
async def create_bl(request: Request, body: BLCreate):
    db = request.app.state.db
    if body.statut not in STATUTS:
        raise HTTPException(status_code=400, detail=f"Statut invalide. Valeurs : {STATUTS}")

    lignes = [lg.model_dump() for lg in body.lignes]
    totaux = _calcule_totaux(lignes)
    reference = await _next_reference(db)

    doc = {
        "reference": reference,
        "commande_id": body.commande_id,
        "commande_reference": body.commande_reference,
        "client_id": body.client_id,
        "client_nom": body.client_nom,
        "date_bl": body.date_bl.isoformat(),
        "date_livraison": body.date_livraison.isoformat() if body.date_livraison else None,
        "statut": body.statut,
        "lignes": lignes,
        "transporteur": body.transporteur,
        "nb_colis": body.nb_colis,
        "poids_total": body.poids_total,
        "note": body.note,
        "adresse_livraison": body.adresse_livraison,
        "facture_id": None,
        "facture_reference": None,
        **totaux,
        "created_at": datetime.now(UTC),
        "updated_at": datetime.now(UTC),
    }
    result = await db.bons_livraison.insert_one(doc)
    doc = await db.bons_livraison.find_one({"_id": result.inserted_id})
    return _serialize(doc)


@router.post("/from-commande/{commande_id}", status_code=201)
async def create_bl_from_commande(request: Request, commande_id: str):
    """Crée un BL depuis une commande (transfert total)."""
    db = request.app.state.db
    commande = await db.commandes.find_one({"_id": _oid(commande_id)})
    if not commande:
        raise HTTPException(status_code=404, detail="Commande introuvable")
    if commande.get("statut") in ("annulee", "facturee"):
        raise HTTPException(status_code=400, detail="Commande déjà annulée ou facturée")

    # Vérifier si un BL existe déjà pour cette commande (non annulé)
    existing = await db.bons_livraison.find_one({
        "commande_id": commande_id,
        "statut": {"$ne": "annule"},
    })
    if existing:
        raise HTTPException(
            status_code=400,
            detail=f"Un BL existe déjà pour cette commande : {existing.get('reference')}"
        )

    # Convertir les lignes commande → lignes BL
    lignes_bl = []
    for lg in commande.get("lignes", []):
        lignes_bl.append({
            **lg,
            "quantite_commandee": lg.get("quantite", 0),
        })

    totaux = _calcule_totaux(lignes_bl)
    reference = await _next_reference(db)

    doc = {
        "reference": reference,
        "commande_id": commande_id,
        "commande_reference": commande.get("reference", ""),
        "client_id": commande.get("client_id", ""),
        "client_nom": commande.get("client_nom", ""),
        "date_bl": date.today().isoformat(),
        "date_livraison": commande.get("date_livraison_prevue"),
        "statut": "brouillon",
        "lignes": lignes_bl,
        "transporteur": commande.get("transporteur", ""),
        "nb_colis": 0,
        "poids_total": 0.0,
        "note": "",
        "adresse_livraison": commande.get("adresse_livraison"),
        "facture_id": None,
        "facture_reference": None,
        **totaux,
        "created_at": datetime.now(UTC),
        "updated_at": datetime.now(UTC),
    }
    result = await db.bons_livraison.insert_one(doc)

    # Mettre à jour le statut de la commande
    await db.commandes.update_one(
        {"_id": _oid(commande_id)},
        {"$set": {"statut": "bl", "updated_at": datetime.now(UTC)}}
    )

    doc = await db.bons_livraison.find_one({"_id": result.inserted_id})
    return _serialize(doc)


@router.get("/{bl_id}")
async def get_bl(request: Request, bl_id: str):
    db = request.app.state.db
    doc = await db.bons_livraison.find_one({"_id": _oid(bl_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="BL introuvable")
    return _serialize(doc)


@router.put("/{bl_id}")
async def update_bl(request: Request, bl_id: str, body: BLUpdate):
    db = request.app.state.db
    doc = await db.bons_livraison.find_one({"_id": _oid(bl_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="BL introuvable")
    if doc.get("statut") in ("valide", "transfere"):
        raise HTTPException(status_code=400, detail="Impossible de modifier un BL validé ou transféré")

    updates: dict = {"updated_at": datetime.now(UTC)}
    data = body.model_dump(exclude_none=True)

    if "lignes" in data:
        lignes = [lg for lg in data["lignes"]]
        totaux = _calcule_totaux(lignes)
        updates["lignes"] = lignes
        updates.update(totaux)
        del data["lignes"]

    for k, v in data.items():
        if isinstance(v, date):
            updates[k] = v.isoformat()
        else:
            updates[k] = v

    await db.bons_livraison.update_one({"_id": _oid(bl_id)}, {"$set": updates})
    doc = await db.bons_livraison.find_one({"_id": _oid(bl_id)})
    return _serialize(doc)


@router.post("/{bl_id}/valider")
async def valider_bl(request: Request, bl_id: str):
    """
    Valide le BL → génère les sorties de stock.
    Équivalent de la validation de pièce dans le WLangage.
    """
    db = request.app.state.db
    doc = await db.bons_livraison.find_one({"_id": _oid(bl_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="BL introuvable")
    if doc.get("statut") != "brouillon":
        raise HTTPException(status_code=400, detail="Seul un BL en brouillon peut être validé")
    if not doc.get("lignes"):
        raise HTTPException(status_code=400, detail="Le BL ne contient aucune ligne")

    # Générer les mouvements de stock (sorties)
    for lg in doc["lignes"]:
        await _mouvement_stock(
            db=db,
            article_id=lg.get("article_id", ""),
            article_code=lg.get("reference", ""),
            article_designation=lg.get("designation", ""),
            quantite=lg.get("quantite", 0),
            type_mouvement="sortie",
            origine="BL",
            origine_id=bl_id,
            origine_reference=doc.get("reference", ""),
            note=f"BL {doc.get('reference')} — client {doc.get('client_nom')}",
        )

    await db.bons_livraison.update_one(
        {"_id": _oid(bl_id)},
        {"$set": {"statut": "valide", "updated_at": datetime.now(UTC)}}
    )
    doc = await db.bons_livraison.find_one({"_id": _oid(bl_id)})
    return _serialize(doc)


@router.post("/{bl_id}/transferer-facture")
async def transferer_en_facture(request: Request, bl_id: str):
    """
    Transfère le BL en facture (équivalent FEN_TRANSFERT_BL.wdw).
    Crée une facture brouillon et marque le BL comme transféré.
    """
    db = request.app.state.db
    doc = await db.bons_livraison.find_one({"_id": _oid(bl_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="BL introuvable")
    if doc.get("statut") != "valide":
        raise HTTPException(status_code=400, detail="Seul un BL validé peut être transféré en facture")

    # Générer référence facture
    now = datetime.now(UTC)
    prefix_fac = f"FAC-{now.strftime('%Y%m')}-"
    result_fac = await db.factures.find_one(
        {"numero": {"$regex": f"^{prefix_fac}"}},
        sort=[("numero", -1)],
    )
    if result_fac:
        try:
            seq = int(result_fac["numero"].split("-")[-1]) + 1
        except (ValueError, IndexError):
            seq = 1
    else:
        seq = 1
    numero_fac = f"{prefix_fac}{seq:04d}"

    facture = {
        "numero": numero_fac,
        "client_id": doc["client_id"],
        "client_nom": doc.get("client_nom", ""),
        "commande_id": doc.get("commande_id", ""),
        "commande_reference": doc.get("commande_reference", ""),
        "bl_id": bl_id,
        "bl_reference": doc.get("reference", ""),
        "date_emission": date.today().isoformat(),
        "date_echeance": None,
        "statut": "brouillon",
        "lignes": doc.get("lignes", []),
        "total_ht": doc.get("total_ht", 0),
        "total_tva": doc.get("total_tva", 0),
        "total_ttc": doc.get("total_ttc", 0),
        "montant_regle": 0.0,
        "solde_restant": doc.get("total_ttc", 0),
        "mode_reglement": "",
        "note": doc.get("note", ""),
        "created_at": now,
        "updated_at": now,
    }
    res = await db.factures.insert_one(facture)
    facture_id = str(res.inserted_id)

    # Marquer le BL comme transféré
    await db.bons_livraison.update_one(
        {"_id": _oid(bl_id)},
        {"$set": {
            "statut": "transfere",
            "facture_id": facture_id,
            "facture_reference": numero_fac,
            "updated_at": now,
        }}
    )

    # Mettre à jour la commande si elle existe
    if doc.get("commande_id"):
        await db.commandes.update_one(
            {"_id": _oid(doc["commande_id"])},
            {"$set": {"statut": "facturee", "updated_at": now}}
        )

    return {"facture_id": facture_id, "facture_reference": numero_fac}


@router.delete("/{bl_id}", status_code=204)
async def delete_bl(request: Request, bl_id: str):
    db = request.app.state.db
    doc = await db.bons_livraison.find_one({"_id": _oid(bl_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="BL introuvable")
    if doc.get("statut") in ("valide", "transfere"):
        raise HTTPException(status_code=400, detail="Impossible de supprimer un BL validé ou transféré")
    await db.bons_livraison.delete_one({"_id": _oid(bl_id)})
