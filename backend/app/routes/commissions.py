"""
Module Calcul & Paiement des commissions.
Inspiré de FEN_CALCUL_COMMISSIONS.wdw, LISTE_PAIEMENT_COMMISSIONS.WDW,
FEN_ENCOURS_REPRESENTANT.wdw du source WLangage.

Logique de calcul (miroir de PL_CALCUL_COMMISSION + PL_CREE_COMMISSION_REPRESENTANT) :
  1. Lister les factures du représentant non encore commissionnées
     (id_paiement_commission absent ou None, statut ≠ annulee)
  2. Pour chaque ligne de facture :
       - Chercher un palier spécifique à l'article dans la table de commission
       - Sinon, utiliser le palier GLOBAL
       - Commission = fixe si LGC_FIXE > 0, sinon MtHT * pourcentage / 100
  3. Enregistrement → PAIEMENTCOMMISSION créé + factures marquées
"""
from __future__ import annotations

from datetime import UTC, date, datetime
from typing import List, Optional

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/commissions", tags=["commissions"])


def _oid(v: str) -> ObjectId:
    try:
        return ObjectId(v)
    except Exception:
        raise HTTPException(400, "Identifiant invalide")


def _ser(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    return doc


# ─────────────────────────────────────────────────────────────────────────────
# Logique de calcul (miroir PG_RECHERCHE_COMMISSION du WLangage)
# ─────────────────────────────────────────────────────────────────────────────

def _calculer_commission_ligne(paliers: list, montant_ht: float) -> float:
    """
    Trouve le palier correspondant au montant HT et retourne le montant de commission.
    Paliers triés par borne inférieure. Priorité : fixe > pourcentage.
    """
    for palier in sorted(paliers, key=lambda x: x.get("de", 0)):
        de = palier.get("de", 0)
        a = palier.get("a", 9_999_999.0)
        if de <= montant_ht <= a:
            fixe = palier.get("fixe", 0)
            if fixe and fixe > 0:
                return float(fixe)
            pourcentage = palier.get("pourcentage", 0)
            return montant_ht * float(pourcentage) / 100
    return 0.0


def _calculer_commission_facture(facture: dict, table: dict) -> tuple[float, list]:
    """
    Calcule la commission totale d'une facture selon une table de commission.
    Retourne (montant_total, [détails par ligne]).
    """
    lignes_table = table.get("lignes", [])
    paliers_article = [l for l in lignes_table if l.get("type") == "article"]
    paliers_global  = [l for l in lignes_table if l.get("type") == "global"]
    inclure_transport = table.get("inclure_transport", False)

    total = 0.0
    details = []

    for lg in facture.get("lignes", []):
        article_code = (lg.get("reference") or "").strip()
        montant_ht   = float(lg.get("montant_ht") or 0)

        # Exclure transport si EC_TRANSPORT = False (miroir WLangage)
        if not inclure_transport and article_code in ("TRANSPORT", "REMISE"):
            continue

        # Chercher paliers spécifiques à cet article
        paliers_art = [
            p for p in paliers_article
            if (p.get("article_code") or "").upper() == article_code.upper()
        ]

        # Fallback : paliers globaux
        paliers = paliers_art if paliers_art else paliers_global
        commission = _calculer_commission_ligne(paliers, montant_ht)

        if commission != 0:
            details.append({
                "article_code":        article_code,
                "designation":         lg.get("designation", ""),
                "montant_ht":          round(montant_ht, 4),
                "montant_commission":  round(commission, 4),
            })
            total += commission

    return round(total, 2), details


# ─────────────────────────────────────────────────────────────────────────────
# Schémas
# ─────────────────────────────────────────────────────────────────────────────

class PaiementCommissionCreate(BaseModel):
    """Miroir de PAIEMENTCOMMISSION (FEN_CALCUL_COMMISSIONS.wdw)."""
    code_representant: str
    nom_representant: str = ""
    date_paiement: date = Field(default_factory=date.today)
    designation: str = ""
    facture_ids: List[str] = []     # IDs MongoDB des factures sélectionnées


# ─────────────────────────────────────────────────────────────────────────────
# Routes — ordre important : /calculer avant /{id}
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/calculer")
async def calculer_commissions(
    request: Request,
    code_representant: str = Query(default="", description="Vide = tous les représentants"),
    date_debut:  str = Query(default="", description="YYYY-MM-DD"),
    date_fin:    str = Query(default="", description="YYYY-MM-DD"),
):
    """
    Calcule les commissions dues sur les factures non encore commissionnées.
    Miroir de PL_AFFICHE_TABLE() dans FEN_CALCUL_COMMISSIONS.wdw.
    """
    db = request.app.state.db

    # Filtre factures non commissionnées
    filtre: dict = {
        "statut": {"$ne": "annulee"},
        "code_representant": {"$exists": True, "$ne": ""},
        "$or": [
            {"id_paiement_commission": None},
            {"id_paiement_commission": {"$exists": False}},
        ],
    }
    if code_representant:
        filtre["code_representant"] = code_representant.upper()
    if date_debut:
        filtre.setdefault("date_emission", {})["$gte"] = date_debut
    if date_fin:
        filtre.setdefault("date_emission", {})["$lte"] = date_fin

    # Charger les tables de commission en cache
    tables_cache: dict = {}
    async for t in db.tables_commission.find({}):
        tables_cache[t["code"]] = t

    resultats = []
    async for facture in db.factures.find(filtre).sort("date_emission", -1):
        code_rep   = facture.get("code_representant", "")
        nom_rep    = facture.get("nom_representant", "")
        table_code = facture.get("table_commission_code", "")

        # Si la facture n'a pas de table, chercher celle du représentant
        if not table_code:
            rep = await db.representants.find_one({"code": code_rep})
            if rep:
                table_code = rep.get("table_calcul_code", "")

        if not table_code or table_code not in tables_cache:
            # Aucune table applicable → commission = 0 (on l'affiche quand même)
            resultats.append({
                "facture_id":         str(facture["_id"]),
                "numero":             facture.get("numero", ""),
                "date_emission":      facture.get("date_emission", ""),
                "client_nom":         facture.get("client_nom", ""),
                "code_representant":  code_rep,
                "nom_representant":   nom_rep,
                "table_commission_code": table_code,
                "total_ht":           facture.get("total_ht", 0),
                "montant_commission": 0.0,
                "details":            [],
            })
            continue

        table = tables_cache[table_code]
        montant, details = _calculer_commission_facture(facture, table)

        resultats.append({
            "facture_id":            str(facture["_id"]),
            "numero":                facture.get("numero", ""),
            "date_emission":         facture.get("date_emission", ""),
            "client_nom":            facture.get("client_nom", ""),
            "code_representant":     code_rep,
            "nom_representant":      nom_rep,
            "table_commission_code": table_code,
            "table_commission_lib":  table.get("designation", ""),
            "total_ht":              facture.get("total_ht", 0),
            "montant_commission":    montant,
            "details":               details,
        })

    return resultats


@router.get("")
async def list_paiements(
    request: Request,
    code_representant: str = Query(default=""),
    skip:  int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
):
    """Liste des paiements de commissions enregistrés."""
    db = request.app.state.db
    filtre: dict = {}
    if code_representant:
        filtre["code_representant"] = code_representant.upper()
    total = await db.paiements_commission.count_documents(filtre)
    items = []
    async for doc in db.paiements_commission.find(filtre).sort("date_paiement", -1).skip(skip).limit(limit):
        items.append(_ser(doc))
    return {"total": total, "items": items}


@router.post("", status_code=201)
async def creer_paiement(request: Request, body: PaiementCommissionCreate):
    """
    Enregistre un paiement de commission.
    Miroir de PL_CREE_COMMISSION_REPRESENTANT() + PL_MAJ_FACTURE() :
      - Crée un document PAIEMENTCOMMISSION
      - Marque chaque facture sélectionnée (id_paiement_commission + montant_commission)
    """
    db = request.app.state.db

    if not body.facture_ids:
        raise HTTPException(400, "Aucune facture sélectionnée")

    # Vérifier le représentant
    rep = await db.representants.find_one({"code": body.code_representant.upper()})
    if not rep:
        raise HTTPException(404, f"Représentant '{body.code_representant}' introuvable")

    nom_rep = body.nom_representant or rep.get("nom", "")
    table_code = rep.get("table_calcul_code", "")

    # Charger la table de commission du représentant
    table = None
    if table_code:
        table = await db.tables_commission.find_one({"code": table_code})

    # Calculer le montant total à partir des factures sélectionnées
    montant_total = 0.0
    factures_mises_a_jour = []

    for fac_id in body.facture_ids:
        facture = await db.factures.find_one({"_id": _oid(fac_id)})
        if not facture:
            continue
        # Choisir la table : celle de la facture ou celle du représentant
        fac_table_code = facture.get("table_commission_code") or table_code
        fac_table = table
        if fac_table_code and fac_table_code != table_code:
            fac_table = await db.tables_commission.find_one({"code": fac_table_code})

        montant = 0.0
        if fac_table:
            montant, _ = _calculer_commission_facture(facture, fac_table)
        montant_total += montant
        factures_mises_a_jour.append({"id": fac_id, "montant": montant})

    # Créer le paiement
    doc = {
        "code_representant": body.code_representant.upper(),
        "nom_representant":  nom_rep,
        "date_paiement":     body.date_paiement.isoformat(),
        "designation":       body.designation,
        "montant_total":     round(montant_total, 2),
        "facture_ids":       body.facture_ids,
        "nb_factures":       len(factures_mises_a_jour),
        "created_at":        datetime.now(UTC),
    }
    res = await db.paiements_commission.insert_one(doc)
    paiement_id = str(res.inserted_id)

    # Marquer les factures (miroir ENTETEFACTURE.IDPAIEMENTCOMMISSION)
    for info in factures_mises_a_jour:
        await db.factures.update_one(
            {"_id": _oid(info["id"])},
            {
                "$set": {
                    "id_paiement_commission":  paiement_id,
                    "montant_commission":      info["montant"],
                }
            },
        )

    created = await db.paiements_commission.find_one({"_id": res.inserted_id})
    return _ser(created)


@router.get("/{paiement_id}")
async def get_paiement(request: Request, paiement_id: str):
    db = request.app.state.db
    doc = await db.paiements_commission.find_one({"_id": _oid(paiement_id)})
    if not doc:
        raise HTTPException(404, "Paiement de commission introuvable")
    result = _ser(doc)
    # Enrichir avec les factures liées
    factures = []
    for fac_id in doc.get("facture_ids", []):
        fac = await db.factures.find_one({"_id": _oid(fac_id)}, {
            "numero": 1, "date_emission": 1, "client_nom": 1,
            "total_ht": 1, "montant_commission": 1,
        })
        if fac:
            fac["id"] = str(fac.pop("_id"))
            factures.append(fac)
    result["factures"] = factures
    return result


@router.delete("/{paiement_id}", status_code=204)
async def supprimer_paiement(request: Request, paiement_id: str):
    """
    Supprime un paiement et dé-commissionne les factures liées.
    Miroir de la suppression dans FEN_CALCUL_COMMISSIONS.wdw.
    """
    db = request.app.state.db
    doc = await db.paiements_commission.find_one({"_id": _oid(paiement_id)})
    if not doc:
        raise HTTPException(404, "Paiement de commission introuvable")

    # Dé-marquer les factures
    for fac_id in doc.get("facture_ids", []):
        await db.factures.update_one(
            {"_id": _oid(fac_id)},
            {"$unset": {"id_paiement_commission": "", "montant_commission": ""}},
        )
    await db.paiements_commission.delete_one({"_id": _oid(paiement_id)})
