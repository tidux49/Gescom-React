"""
Module Grand Livre & Balance clients.
Inspiré de FICHE_GRANDLIVRE_CLIENT.wdw, FEN_BALANCE.wdw

Logique WLangage (PL_AFFICHE_GRAND_LIVRE, PL_AFFICHE_REGLEMENT) :
  - Lignes DEBIT  : ENTETEFACTURE (factures émises) + avoirs inversés
  - Lignes CREDIT : ENCAISSEMENT (règlements reçus) + avoirs
  - Tri chronologique sur DATE
  - SOLDE courant cumulé (débit − crédit)

SELECT miroir (SELECT_CLT_GRANDLIVRE) :
  ENCAISSEMENT.Date, ENCAISSEMENT.Reference, ENCAISSEMENT.NumEncaissement,
  ENCAISSEMENT.ModePaiement, ENCAISSEMENT.num_chq, ENCAISSEMENT.TTCRegle,
  ENTETEFACTURE.NumFactDef, ENTETEFACTURE.NumFacture, ENTETEFACTURE.Dte,
  ENTETEFACTURE.TTCfacture
"""
from __future__ import annotations

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Query, Request

router = APIRouter(tags=["grand_livre"])


def _date_str(v) -> str:
    """Normalise une valeur date en chaîne ISO YYYY-MM-DD."""
    if not v:
        return ""
    if isinstance(v, datetime):
        return v.date().isoformat()
    return str(v)[:10]


# ─────────────────────────────────────────────────────────────────────────────
# GET /api/grand-livre
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/api/grand-livre")
async def grand_livre(
    request: Request,
    client_id:  str = Query(default="", description="ID MongoDB du client (vide = tous)"),
    date_debut: str = Query(default="", description="YYYY-MM-DD"),
    date_fin:   str = Query(default="", description="YYYY-MM-DD"),
):
    """
    Grand livre financier d'un client (ou de tous les clients).
    Retourne les mouvements chronologiques DEBIT/CREDIT avec solde courant.
    Miroir de PL_AFFICHE_GRAND_LIVRE + PL_AFFICHE_REGLEMENT (FICHE_GRANDLIVRE_CLIENT.wdw).
    """
    db = request.app.state.db

    lignes = []

    # ── Filtres communs ──────────────────────────────────────────────────────
    filtre_client: dict = {}
    if client_id:
        filtre_client["client_id"] = client_id

    # ── 1. Factures → DEBIT (COL_DEBIT = ENTETEFACTURE.TTCfacture) ──────────
    filtre_fac = {**filtre_client, "statut": {"$ne": "annulee"}}
    if date_debut:
        filtre_fac.setdefault("date_emission", {})["$gte"] = date_debut
    if date_fin:
        filtre_fac.setdefault("date_emission", {})["$lte"] = date_fin

    async for fac in db.factures.find(filtre_fac):
        lignes.append({
            "date":          _date_str(fac.get("date_emission")),
            "type":          "facture",
            "piece":         fac.get("numero", ""),
            "reference":     fac.get("numero", ""),
            "mode_reglement": "",
            "num_cheque":    "",
            "debit":         round(float(fac.get("total_ttc") or 0), 2),
            "credit":        0.0,
            "solde":         0.0,          # calculé après tri
            "document_id":   str(fac["_id"]),
            "client_id":     fac.get("client_id", ""),
            "client_nom":    fac.get("client_nom", ""),
        })

    # ── 2. Encaissements → CREDIT (COL_CREDIT = ENCAISSEMENT.TTCRegle) ──────
    filtre_enc = {**filtre_client}
    if date_debut:
        filtre_enc.setdefault("date_encaissement", {})["$gte"] = date_debut
    if date_fin:
        filtre_enc.setdefault("date_encaissement", {})["$lte"] = date_fin

    async for enc in db.encaissements.find(filtre_enc):
        # Numéros de factures affectées (COL_FACTURE)
        pieces = ", ".join(
            a.get("facture_numero", "") for a in enc.get("affectations", [])
            if a.get("facture_numero")
        )
        lignes.append({
            "date":          _date_str(enc.get("date_encaissement")),
            "type":          "encaissement",
            "piece":         enc.get("reference", ""),
            "reference":     pieces or enc.get("reference_banque", ""),
            "mode_reglement": enc.get("mode_paiement", ""),
            "num_cheque":    enc.get("reference_banque", ""),
            "debit":         0.0,
            "credit":        round(float(enc.get("montant") or 0), 2),
            "solde":         0.0,
            "document_id":   str(enc["_id"]),
            "client_id":     enc.get("client_id", ""),
            "client_nom":    enc.get("client_nom", ""),
        })

    # ── 3. Avoirs → CREDIT (réduction de dette, CREDIT = avoir.total_ttc) ───
    filtre_av = {**filtre_client, "statut": {"$ne": "annule"}}
    if date_debut:
        filtre_av.setdefault("date_avoir", {})["$gte"] = date_debut
    if date_fin:
        filtre_av.setdefault("date_avoir", {})["$lte"] = date_fin

    async for av in db.avoirs.find(filtre_av):
        lignes.append({
            "date":          _date_str(av.get("date_avoir")),
            "type":          "avoir",
            "piece":         av.get("numero", ""),
            "reference":     av.get("numero", ""),
            "mode_reglement": "",
            "num_cheque":    "",
            "debit":         0.0,
            "credit":        round(float(av.get("total_ttc") or 0), 2),
            "solde":         0.0,
            "document_id":   str(av["_id"]),
            "client_id":     av.get("client_id", ""),
            "client_nom":    av.get("client_nom", ""),
        })

    # ── 4. Tri chronologique + calcul du solde courant ───────────────────────
    # Miroir du tri WLangage : DATE ASC, puis DEBIT avant CREDIT (factures avant encaissements)
    lignes.sort(key=lambda x: (x["date"], 0 if x["type"] == "facture" else 1))

    solde = 0.0
    for lg in lignes:
        solde += lg["debit"] - lg["credit"]
        lg["solde"] = round(solde, 2)

    return {
        "client_id":    client_id,
        "date_debut":   date_debut,
        "date_fin":     date_fin,
        "solde_final":  round(solde, 2),
        "nb_lignes":    len(lignes),
        "lignes":       lignes,
    }
