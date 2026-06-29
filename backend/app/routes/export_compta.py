"""
Module Export Comptable — Phase 12.
Inspiré de FEN_TRANSFERT_COMPTA_NEW.wdw, FEN_DETAIL_TRANSFERT_COMPTA.wdw,
FEN_EXPORTATION_ANALYTIQUE_ODICOM.wdw

Logique WLangage (PL_PREP_ENVOI, PL_VENTE_REMISE, PL_ENCAISSEMENT_CE,
PL_ENCAISSEMENT_REMISE_BANQUE_NEW, PL_TRANSFERT_VERS_COMPTA) :

Structure TABLE_TRANSFERT (écriture comptable STR_COMPTA) :
  COL_Journal        → journal   (code journal comptable)
  COL_Date           → date      (date de l'écriture)
  COL_Compte         → compte    (compte tiers ou de charge)
  COL_CONTREPARTIE   → contrepartie (compte de TVA ou banque)
  COL_Libellé        → libelle   (libellé de l'écriture)
  COL_NUMPIECE       → num_piece (numéro de pièce)
  COL_TYPE           → type_ecriture (VENTE / ENCAISSEMENT / REMISE_BANQUE)
  COL_TAUX           → taux_tva  (code taux TVA)
  COL_MODEPAIEMENT   → mode_paiement
  COL_Débit          → debit
  COL_Crédit         → credit
  COL_MHT            → montant_ht

SEL_TRANSFERTCOMPTA (boutons radio FEN_TRANSFERT_COMPTA_NEW) :
  CAS 1  ("tout")            → ventes + encaissements + remises banque
  CAS 2  ("ventes")          → PL_VENTE_REMISE (factures uniquement)
  CAS 3  ("encaissements")   → PL_ENCAISSEMENT_CE (encaissements non remis)
  CAS 4  ("remises_banque")  → PL_ENCAISSEMENT_REMISE_BANQUE_NEW
  CAS 5  ("avoirs")          → avoirs uniquement

Paramétrage comptable (comptes du plan comptable français) :
  411000  → client (compte collectif tiers)
  706000  → produits (ventes de marchandises)
  445711  → TVA collectée 20 %
  445712  → TVA collectée 10 %
  445713  → TVA collectée  5,5 %
  512000  → banque (compte de trésorerie)
  511000  → valeurs à l'encaissement (remises en banque en transit)
  VTE     → journal des ventes
  BQ      → journal de banque / encaissement
"""
from __future__ import annotations

import csv
import io
from datetime import UTC, datetime
from typing import List, Optional

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/export-compta", tags=["export_compta"])


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

def _oid(v: str) -> ObjectId:
    try:
        return ObjectId(v)
    except Exception:
        raise HTTPException(400, "Identifiant invalide")


def _ser(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    return doc


def _date_str(v) -> str:
    if not v:
        return ""
    if isinstance(v, datetime):
        return v.date().isoformat()
    return str(v)[:10]


# ─ Comptes et journaux par défaut (miroir paramétrage comptable WLangage) ─────
COMPTE_CLIENT   = "411000"
COMPTE_VENTE    = "706000"
COMPTE_BANQUE   = "512000"
COMPTE_ATTENTE  = "511000"   # Valeurs à l'encaissement
JOURNAL_VENTE   = "VTE"
JOURNAL_BANQUE  = "BQ"

# Mapping taux TVA → compte de collecte (plan comptable français)
TVA_COMPTE: dict = {
    "20.0": "445711",
    "20":   "445711",
    "10.0": "445712",
    "10":   "445712",
    "5.5":  "445713",
    "5.50": "445713",
    "0.0":  "",
    "0":    "",
    "":     "",
}


def _compte_tva(taux) -> str:
    """Retourne le compte de TVA collectée selon le taux (miroir PL_RECUP_TAUX)."""
    return TVA_COMPTE.get(str(taux), "445711")


def _libelle_vente(numero: str) -> str:
    """Miroir de ComplèteLibelleEcriture('CENTRA FACTURATION …', 30)."""
    return f"CENTRA VENTE {numero}"


def _libelle_enc(reference: str) -> str:
    return f"CENTRA ENCAISSEMENT {reference}"


def _libelle_remise(numero: str) -> str:
    return f"REMISE EN BANQUE {numero}"


# ─────────────────────────────────────────────────────────────────────────────
# Génération des écritures (TABLE_TRANSFERT)
# ─────────────────────────────────────────────────────────────────────────────

async def _ecritures_ventes(db, date_debut: str, date_fin: str,
                            deja_transfere: bool) -> list:
    """
    PL_VENTE_REMISE : génère les écritures des factures.
    Pour chaque facture :
      • 1 ligne DEBIT 411 (compte client) = total_ttc
      • N lignes CREDIT 706 (compte vente) = montant_ht par taux de TVA
      • N lignes CREDIT 44571x (compte TVA) = montant_tva par taux
    """
    lignes = []
    filtre: dict = {"statut": {"$ne": "annulee"}, "total_ttc": {"$gt": 0}}
    if not deja_transfere:
        filtre["transfert_compta"] = {"$ne": True}
    if date_debut:
        filtre.setdefault("date_emission", {})["$gte"] = date_debut
    if date_fin:
        filtre.setdefault("date_emission", {})["$lte"] = date_fin

    async for fac in db.factures.find(filtre):
        num       = fac.get("numero", "")
        date      = _date_str(fac.get("date_emission"))
        client_id = fac.get("client_id", "")
        total_ttc = round(float(fac.get("total_ttc") or 0), 2)
        total_ht  = round(float(fac.get("total_ht")  or 0), 2)
        total_tva = round(total_ttc - total_ht, 2)

        # Regroupement des lignes par taux de TVA
        tva_par_taux: dict = {}
        ht_par_taux:  dict = {}
        for lg in fac.get("lignes", []):
            taux = str(lg.get("taux_tva", "20"))
            mt   = round(float(lg.get("montant_ht") or 0), 2)
            ht_par_taux[taux]  = ht_par_taux.get(taux, 0.0) + mt
            tva_par_taux[taux] = tva_par_taux.get(taux, 0.0) + round(mt * float(taux) / 100, 2)

        if not tva_par_taux:
            # Pas de lignes détaillées : on prend le taux global ou 20 %
            taux_str = "20"
            tva_par_taux = {taux_str: total_tva}
            ht_par_taux  = {taux_str: total_ht}

        # 1. Débit compte client (411) ← total_ttc
        lignes.append({
            "journal":       JOURNAL_VENTE,
            "date":          date,
            "compte":        COMPTE_CLIENT,
            "contrepartie":  "",
            "libelle":       _libelle_vente(num),
            "num_piece":     num,
            "type_ecriture": "VENTE",
            "taux_tva":      "",
            "mode_paiement": "",
            "debit":         total_ttc,
            "credit":        0.0,
            "montant_ht":    0.0,
            "document_id":   str(fac["_id"]),
            "client_id":     client_id,
            "client_nom":    fac.get("client_nom", ""),
        })

        # 2. Crédit compte vente (706) par taux de TVA
        for taux, ht in ht_par_taux.items():
            lignes.append({
                "journal":       JOURNAL_VENTE,
                "date":          date,
                "compte":        COMPTE_VENTE,
                "contrepartie":  COMPTE_CLIENT,
                "libelle":       _libelle_vente(num),
                "num_piece":     num,
                "type_ecriture": "VENTE_HT",
                "taux_tva":      taux,
                "mode_paiement": "",
                "debit":         0.0,
                "credit":        round(ht, 2),
                "montant_ht":    round(ht, 2),
                "document_id":   str(fac["_id"]),
                "client_id":     client_id,
                "client_nom":    fac.get("client_nom", ""),
            })
            # 3. Crédit compte TVA collectée (44571x) si taux > 0
            tva_mt = round(tva_par_taux.get(taux, 0.0), 2)
            if tva_mt != 0:
                cpt_tva = _compte_tva(taux)
                lignes.append({
                    "journal":       JOURNAL_VENTE,
                    "date":          date,
                    "compte":        cpt_tva,
                    "contrepartie":  COMPTE_CLIENT,
                    "libelle":       f"TVA {taux}% {num}",
                    "num_piece":     num,
                    "type_ecriture": "TVA",
                    "taux_tva":      taux,
                    "mode_paiement": "",
                    "debit":         0.0,
                    "credit":        tva_mt,
                    "montant_ht":    0.0,
                    "document_id":   str(fac["_id"]),
                    "client_id":     client_id,
                    "client_nom":    fac.get("client_nom", ""),
                })

    return lignes


async def _ecritures_encaissements(db, date_debut: str, date_fin: str,
                                   deja_transfere: bool) -> list:
    """
    PL_ENCAISSEMENT_CE : écritures des encaissements non remis en banque.
    Pour chaque encaissement :
      • 1 ligne DEBIT 512 (banque) = montant
      • 1 ligne CREDIT 411 (client) = montant
    """
    lignes = []
    filtre: dict = {
        "$or": [{"id_remise_banque": None}, {"id_remise_banque": {"$exists": False}}]
    }
    if not deja_transfere:
        filtre["transfert_compta"] = {"$ne": True}
    if date_debut:
        filtre.setdefault("date_encaissement", {})["$gte"] = date_debut
    if date_fin:
        filtre.setdefault("date_encaissement", {})["$lte"] = date_fin

    async for enc in db.encaissements.find(filtre):
        ref     = enc.get("reference", "")
        date    = _date_str(enc.get("date_encaissement"))
        montant = round(float(enc.get("montant") or 0), 2)
        mp      = enc.get("mode_paiement", "")
        if montant == 0:
            continue

        lignes.append({
            "journal":       JOURNAL_BANQUE,
            "date":          date,
            "compte":        COMPTE_BANQUE,
            "contrepartie":  COMPTE_CLIENT,
            "libelle":       _libelle_enc(ref),
            "num_piece":     ref,
            "type_ecriture": "ENCAISSEMENT",
            "taux_tva":      "",
            "mode_paiement": mp,
            "debit":         montant,
            "credit":        0.0,
            "montant_ht":    0.0,
            "document_id":   str(enc["_id"]),
            "client_id":     enc.get("client_id", ""),
            "client_nom":    enc.get("client_nom", ""),
        })
        lignes.append({
            "journal":       JOURNAL_BANQUE,
            "date":          date,
            "compte":        COMPTE_CLIENT,
            "contrepartie":  COMPTE_BANQUE,
            "libelle":       _libelle_enc(ref),
            "num_piece":     ref,
            "type_ecriture": "ENCAISSEMENT",
            "taux_tva":      "",
            "mode_paiement": mp,
            "debit":         0.0,
            "credit":        montant,
            "montant_ht":    0.0,
            "document_id":   str(enc["_id"]),
            "client_id":     enc.get("client_id", ""),
            "client_nom":    enc.get("client_nom", ""),
        })
    return lignes


async def _ecritures_remises_banque(db, date_debut: str, date_fin: str,
                                    deja_transfere: bool) -> list:
    """
    PL_ENCAISSEMENT_REMISE_BANQUE_NEW : écritures des remises en banque.
    Pour chaque remise :
      • 1 ligne DEBIT 512 (banque) = montant_total
      • 1 ligne CREDIT 511 (valeurs à l'encaissement) = montant_total
    """
    lignes = []
    filtre: dict = {}
    if not deja_transfere:
        filtre["transfert_compta"] = {"$ne": True}
    if date_debut:
        filtre.setdefault("date_remise", {})["$gte"] = date_debut
    if date_fin:
        filtre.setdefault("date_remise", {})["$lte"] = date_fin

    async for rem in db.remises_banque.find(filtre):
        numero  = rem.get("numero", "")
        date    = _date_str(rem.get("date_remise"))
        montant = round(float(rem.get("montant_total") or 0), 2)
        mp      = rem.get("mode_paiement", "")
        banque  = rem.get("banque", "")

        lignes.append({
            "journal":       JOURNAL_BANQUE,
            "date":          date,
            "compte":        COMPTE_BANQUE,
            "contrepartie":  COMPTE_ATTENTE,
            "libelle":       _libelle_remise(numero),
            "num_piece":     numero,
            "type_ecriture": "REMISE_BANQUE",
            "taux_tva":      "",
            "mode_paiement": mp,
            "debit":         montant,
            "credit":        0.0,
            "montant_ht":    0.0,
            "document_id":   str(rem["_id"]),
            "client_id":     "",
            "client_nom":    banque,
        })
        lignes.append({
            "journal":       JOURNAL_BANQUE,
            "date":          date,
            "compte":        COMPTE_ATTENTE,
            "contrepartie":  COMPTE_BANQUE,
            "libelle":       _libelle_remise(numero),
            "num_piece":     numero,
            "type_ecriture": "REMISE_BANQUE",
            "taux_tva":      "",
            "mode_paiement": mp,
            "debit":         0.0,
            "credit":        montant,
            "montant_ht":    0.0,
            "document_id":   str(rem["_id"]),
            "client_id":     "",
            "client_nom":    banque,
        })
    return lignes


async def _ecritures_avoirs(db, date_debut: str, date_fin: str,
                             deja_transfere: bool) -> list:
    """Génère les écritures des avoirs (miroir inverse des ventes)."""
    lignes = []
    filtre: dict = {"statut": {"$ne": "annule"}}
    if not deja_transfere:
        filtre["transfert_compta"] = {"$ne": True}
    if date_debut:
        filtre.setdefault("date_avoir", {})["$gte"] = date_debut
    if date_fin:
        filtre.setdefault("date_avoir", {})["$lte"] = date_fin

    async for av in db.avoirs.find(filtre):
        num       = av.get("numero", "")
        date      = _date_str(av.get("date_avoir"))
        client_id = av.get("client_id", "")
        total_ttc = round(float(av.get("total_ttc") or 0), 2)
        total_ht  = round(float(av.get("total_ht")  or 0), 2)
        total_tva = round(total_ttc - total_ht, 2)

        # Avoir = écriture inverse d'une facture
        lignes.append({
            "journal":       JOURNAL_VENTE,
            "date":          date,
            "compte":        COMPTE_CLIENT,
            "contrepartie":  COMPTE_VENTE,
            "libelle":       f"AVOIR {num}",
            "num_piece":     num,
            "type_ecriture": "AVOIR",
            "taux_tva":      "",
            "mode_paiement": "",
            "debit":         0.0,
            "credit":        total_ttc,
            "montant_ht":    total_ht,
            "document_id":   str(av["_id"]),
            "client_id":     client_id,
            "client_nom":    av.get("client_nom", ""),
        })
        lignes.append({
            "journal":       JOURNAL_VENTE,
            "date":          date,
            "compte":        COMPTE_VENTE,
            "contrepartie":  COMPTE_CLIENT,
            "libelle":       f"AVOIR {num}",
            "num_piece":     num,
            "type_ecriture": "AVOIR_HT",
            "taux_tva":      "20",
            "mode_paiement": "",
            "debit":         total_ht,
            "credit":        0.0,
            "montant_ht":    total_ht,
            "document_id":   str(av["_id"]),
            "client_id":     client_id,
            "client_nom":    av.get("client_nom", ""),
        })
        if total_tva:
            lignes.append({
                "journal":       JOURNAL_VENTE,
                "date":          date,
                "compte":        _compte_tva("20"),
                "contrepartie":  COMPTE_CLIENT,
                "libelle":       f"TVA AVOIR {num}",
                "num_piece":     num,
                "type_ecriture": "TVA_AVOIR",
                "taux_tva":      "20",
                "mode_paiement": "",
                "debit":         total_tva,
                "credit":        0.0,
                "montant_ht":    0.0,
                "document_id":   str(av["_id"]),
                "client_id":     client_id,
                "client_nom":    av.get("client_nom", ""),
            })
    return lignes


async def _build_ecritures(db, type_export: str, date_debut: str,
                           date_fin: str, deja_transfere: bool) -> list:
    """Dispatch PL_PREP_ENVOI selon SEL_TRANSFERTCOMPTA."""
    if type_export == "ventes":
        return await _ecritures_ventes(db, date_debut, date_fin, deja_transfere)
    elif type_export == "encaissements":
        return await _ecritures_encaissements(db, date_debut, date_fin, deja_transfere)
    elif type_export == "remises_banque":
        return await _ecritures_remises_banque(db, date_debut, date_fin, deja_transfere)
    elif type_export == "avoirs":
        return await _ecritures_avoirs(db, date_debut, date_fin, deja_transfere)
    else:  # "tout"
        v  = await _ecritures_ventes(db, date_debut, date_fin, deja_transfere)
        e  = await _ecritures_encaissements(db, date_debut, date_fin, deja_transfere)
        rb = await _ecritures_remises_banque(db, date_debut, date_fin, deja_transfere)
        av = await _ecritures_avoirs(db, date_debut, date_fin, deja_transfere)
        return v + e + rb + av


def _to_csv(ecritures: list) -> str:
    """
    Génère le contenu CSV du journal comptable.
    Format miroir du fichier Odicom / export standard.
    """
    out = io.StringIO()
    writer = csv.writer(out, delimiter=";", quoting=csv.QUOTE_MINIMAL)
    writer.writerow([
        "Journal", "Date", "Compte", "Contrepartie", "Libellé",
        "Numéro pièce", "Type", "Taux TVA", "Mode paiement",
        "Débit", "Crédit", "Montant HT",
    ])
    for lg in ecritures:
        writer.writerow([
            lg["journal"],
            lg["date"],
            lg["compte"],
            lg["contrepartie"],
            lg["libelle"],
            lg["num_piece"],
            lg["type_ecriture"],
            lg["taux_tva"],
            lg["mode_paiement"],
            f"{lg['debit']:.2f}".replace(".", ","),
            f"{lg['credit']:.2f}".replace(".", ","),
            f"{lg['montant_ht']:.2f}".replace(".", ","),
        ])
    return out.getvalue()


async def _next_numero_export(db) -> str:
    now    = datetime.now(UTC)
    prefix = f"EXP-{now.strftime('%Y%m')}-"
    last   = await db.export_compta.find_one(
        {"numero": {"$regex": f"^{prefix}"}},
        sort=[("numero", -1)],
    )
    seq = 1
    if last:
        try:
            seq = int(last["numero"].split("-")[-1]) + 1
        except (ValueError, IndexError):
            pass
    return f"{prefix}{seq:04d}"


# ─────────────────────────────────────────────────────────────────────────────
# Schémas
# ─────────────────────────────────────────────────────────────────────────────

class TransfertBody(BaseModel):
    """Paramètres du transfert (miroir FEN_TRANSFERT_COMPTA_NEW BT_VALIDER)."""
    date_debut:     str
    date_fin:       str
    type_export:    str = "tout"     # ventes | encaissements | remises_banque | avoirs | tout
    deja_transfere: bool = False     # INT_DejaTransfere : inclure les déjà transférés


# ─────────────────────────────────────────────────────────────────────────────
# Routes — /api/export-compta/...
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/preview")
async def preview_ecritures(
    request:       Request,
    date_debut:    str  = Query(default=""),
    date_fin:      str  = Query(default=""),
    type_export:   str  = Query(default="tout",
                                description="ventes | encaissements | remises_banque | avoirs | tout"),
    deja_transfere: bool = Query(default=False),
):
    """
    Prévisualisation des écritures avant export.
    Miroir de PL_PREP_ENVOI → TABLE_TRANSFERT (FEN_TRANSFERT_COMPTA_NEW.wdw).
    Retourne la liste des écritures comptables à exporter sans les marquer.
    """
    db = request.app.state.db
    ecritures = await _build_ecritures(db, type_export, date_debut, date_fin, deja_transfere)

    total_debit  = round(sum(e["debit"]  for e in ecritures), 2)
    total_credit = round(sum(e["credit"] for e in ecritures), 2)

    return {
        "date_debut":    date_debut,
        "date_fin":      date_fin,
        "type_export":   type_export,
        "nb_ecritures":  len(ecritures),
        "total_debit":   total_debit,
        "total_credit":  total_credit,
        "equilibre":     abs(total_debit - total_credit) < 0.02,
        "ecritures":     ecritures,
    }


@router.get("/controle-tva")
async def controle_tva(
    request:    Request,
    date_debut: str = Query(default=""),
    date_fin:   str = Query(default=""),
):
    """
    Contrôle de TVA avant export (miroir PL_CONTROLE_AVANT_TRANSFERT + FEN_TVA_COMPTA.wdw).
    Vérifie la cohérence : total_ttc − total_ht = TVA théorique calculée ligne par ligne.
    Retourne les alertes (écarts TVA) et le résumé par taux.
    """
    db = request.app.state.db

    filtre: dict = {"statut": {"$ne": "annulee"}, "transfert_compta": {"$ne": True}}
    if date_debut:
        filtre.setdefault("date_emission", {})["$gte"] = date_debut
    if date_fin:
        filtre.setdefault("date_emission", {})["$lte"] = date_fin

    alertes = []
    resume_taux: dict = {}   # taux → {base_ht, tva_calculee, tva_theorique}

    async for fac in db.factures.find(filtre):
        num       = fac.get("numero", "")
        total_ttc = round(float(fac.get("total_ttc") or 0), 2)
        total_ht  = round(float(fac.get("total_ht")  or 0), 2)
        tva_theo  = round(total_ttc - total_ht, 2)

        tva_calc = 0.0
        for lg in fac.get("lignes", []):
            taux   = float(lg.get("taux_tva", 20))
            ht_lg  = float(lg.get("montant_ht") or 0)
            tva_lg = round(ht_lg * taux / 100, 2)
            tva_calc += tva_lg

            taux_key = str(taux)
            if taux_key not in resume_taux:
                resume_taux[taux_key] = {"taux": taux, "base_ht": 0.0,
                                          "tva_calculee": 0.0, "tva_theorique": 0.0}
            resume_taux[taux_key]["base_ht"]       += ht_lg
            resume_taux[taux_key]["tva_calculee"]  += tva_lg
            resume_taux[taux_key]["tva_theorique"] += tva_lg   # même chose sans ligne

        tva_calc = round(tva_calc, 2)
        ecart    = round(abs(tva_theo - tva_calc), 2)
        if ecart > 0.02:
            alertes.append({
                "facture":       num,
                "date":          _date_str(fac.get("date_emission")),
                "client_nom":    fac.get("client_nom", ""),
                "tva_theorique": tva_theo,
                "tva_calculee":  tva_calc,
                "ecart":         ecart,
            })

    # arrondir le résumé
    for v in resume_taux.values():
        v["base_ht"]       = round(v["base_ht"], 2)
        v["tva_calculee"]  = round(v["tva_calculee"], 2)
        v["tva_theorique"] = round(v["tva_theorique"], 2)

    return {
        "date_debut":    date_debut,
        "date_fin":      date_fin,
        "nb_alertes":    len(alertes),
        "alertes":       alertes,
        "resume_taux":   list(resume_taux.values()),
    }


@router.post("/transfert", status_code=201)
async def transfert(request: Request, body: TransfertBody):
    """
    Déclenche le transfert comptable (miroir BT_VALIDER → PL_TRANSFERT_VERS_COMPTA).
    1. Génère les écritures (PL_PREP_ENVOI)
    2. Produit le fichier CSV (format journal Odicom)
    3. Marque les factures / encaissements / remises avec transfert_compta=True
    4. Crée un document d'archive dans export_compta
    """
    db = request.app.state.db

    if not body.date_debut or not body.date_fin:
        raise HTTPException(400, "Les dates de début et de fin sont obligatoires")
    try:
        datetime.fromisoformat(body.date_debut)
        datetime.fromisoformat(body.date_fin)
    except ValueError:
        raise HTTPException(400, "Format de date invalide (YYYY-MM-DD)")

    if body.date_debut > body.date_fin:
        raise HTTPException(400, "La date de début doit être antérieure à la date de fin")

    ecritures = await _build_ecritures(
        db, body.type_export, body.date_debut, body.date_fin, body.deja_transfere
    )
    if not ecritures:
        raise HTTPException(400, "Aucune écriture à transférer sur cette période")

    contenu_csv = _to_csv(ecritures)
    total_debit  = round(sum(e["debit"]  for e in ecritures), 2)
    total_credit = round(sum(e["credit"] for e in ecritures), 2)

    # Collecter les IDs à marquer
    fac_ids = list({e["document_id"] for e in ecritures
                    if e["type_ecriture"] in ("VENTE", "VENTE_HT", "TVA")})
    enc_ids = list({e["document_id"] for e in ecritures
                    if e["type_ecriture"] == "ENCAISSEMENT"})
    rem_ids = list({e["document_id"] for e in ecritures
                    if e["type_ecriture"] == "REMISE_BANQUE"})
    av_ids  = list({e["document_id"] for e in ecritures
                    if e["type_ecriture"] in ("AVOIR", "AVOIR_HT", "TVA_AVOIR")})

    now = datetime.now(UTC)

    # Marquer les documents (PTransFertCompta = True)
    for fid in fac_ids:
        await db.factures.update_one(
            {"_id": _oid(fid)},
            {"$set": {"transfert_compta": True, "date_transfert_compta": now.isoformat()}},
        )
    for eid in enc_ids:
        await db.encaissements.update_one(
            {"_id": _oid(eid)},
            {"$set": {"transfert_compta": True, "date_transfert_compta": now.isoformat()}},
        )
    for rid in rem_ids:
        await db.remises_banque.update_one(
            {"_id": _oid(rid)},
            {"$set": {"transfert_compta": True, "date_transfert_compta": now.isoformat()}},
        )
    for aid in av_ids:
        await db.avoirs.update_one(
            {"_id": _oid(aid)},
            {"$set": {"transfert_compta": True, "date_transfert_compta": now.isoformat()}},
        )

    # Archive fiscale
    numero = await _next_numero_export(db)
    doc = {
        "numero":          numero,
        "type_export":     body.type_export,
        "date_debut":      body.date_debut,
        "date_fin":        body.date_fin,
        "nb_ecritures":    len(ecritures),
        "total_debit":     total_debit,
        "total_credit":    total_credit,
        "equilibre":       abs(total_debit - total_credit) < 0.02,
        "contenu_csv":     contenu_csv,
        "facture_ids":     fac_ids,
        "encaissement_ids": enc_ids,
        "remise_ids":      rem_ids,
        "avoir_ids":       av_ids,
        "created_at":      now,
    }
    res = await db.export_compta.insert_one(doc)

    created = await db.export_compta.find_one({"_id": res.inserted_id})
    created.pop("contenu_csv", None)   # ne pas renvoyer le CSV dans la réponse JSON
    return _ser(created)


@router.get("")
async def list_exports(
    request:   Request,
    skip:  int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
):
    """
    Liste des archives d'export comptable (archive fiscale).
    Miroir de la liste des transferts effectués.
    """
    db    = request.app.state.db
    total = await db.export_compta.count_documents({})
    items = []
    async for doc in db.export_compta.find(
        {}, {"contenu_csv": 0}      # exclure le CSV de la liste
    ).sort("created_at", -1).skip(skip).limit(limit):
        items.append(_ser(doc))
    return {"total": total, "items": items}


@router.get("/{export_id}/download")
async def download_csv(request: Request, export_id: str):
    """
    Téléchargement du fichier CSV de l'export (miroir BT_IMPRIMER).
    Retourne le contenu CSV avec les en-têtes HTTP appropriés.
    """
    db  = request.app.state.db
    doc = await db.export_compta.find_one({"_id": _oid(export_id)})
    if not doc:
        raise HTTPException(404, "Export introuvable")

    contenu = doc.get("contenu_csv", "")
    numero  = doc.get("numero", "export")
    filename = f"{numero}.csv"

    return StreamingResponse(
        iter([contenu]),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
        },
    )


@router.get("/{export_id}")
async def get_export(request: Request, export_id: str):
    """
    Détail d'un export avec ses écritures (miroir FEN_DETAIL_TRANSFERT_COMPTA.wdw).
    COL_ARTICLE / COL_CODECLIENT / COL_DESIGNATION / COL_MONTANT / COL_NUMERO / COL_TVA
    """
    db  = request.app.state.db
    doc = await db.export_compta.find_one({"_id": _oid(export_id)})
    if not doc:
        raise HTTPException(404, "Export introuvable")

    # Reconstruire les écritures depuis le CSV stocké
    ecritures = []
    csv_content = doc.get("contenu_csv", "")
    if csv_content:
        reader = csv.DictReader(io.StringIO(csv_content), delimiter=";")
        for row in reader:
            ecritures.append({
                "journal":       row.get("Journal", ""),
                "date":          row.get("Date", ""),
                "compte":        row.get("Compte", ""),
                "contrepartie":  row.get("Contrepartie", ""),
                "libelle":       row.get("Libellé", ""),
                "num_piece":     row.get("Numéro pièce", ""),
                "type_ecriture": row.get("Type", ""),
                "taux_tva":      row.get("Taux TVA", ""),
                "mode_paiement": row.get("Mode paiement", ""),
                "debit":         row.get("Débit", "0").replace(",", "."),
                "credit":        row.get("Crédit", "0").replace(",", "."),
                "montant_ht":    row.get("Montant HT", "0").replace(",", "."),
            })

    result = _ser(doc)
    result.pop("contenu_csv", None)
    result["ecritures"] = ecritures
    return result
