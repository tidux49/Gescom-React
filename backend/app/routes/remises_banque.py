"""
Module Remise en Banque.
Inspiré de FEN_REMISE_BANQUE.wdw, FI_REMISE_EN_BANQUE_V2.wdw,
FEN_LISTE_DES_REMISES_EN_BANQUE.WDW

Structure de données (miroir REMISEBANQUE) :
  IDREMISEBANQUE    → numero (séquentiel REM-YYYYMM-XXXX)
  RE_BANQUE         → banque (code journal de trésorerie)
  RE_DATE           → date_remise (YYYY-MM-DD)
  RE_LIBELLE        → libelle (auto ou saisi)
  RE_MODEPAIEMENT   → mode_paiement (CHEQUE | ESPECE | VIREMENT | …)
  RE_MONTANT        → montant_total
  RE_TRANSFERT_COMPTA → transfert_compta (bool, false par défaut)

Colonnes TABLE_REMISE_BANQUE :
  COL_NumEncaissement → encaissement.reference
  COL_NomClient       → encaissement.client_nom
  COL_NumFactureDef   → pièces affectées
  COL_DateEncaissement→ encaissement.date_encaissement
  COL_NumCheque       → encaissement.reference_banque
  COL_MODEAIEMENT     → encaissement.mode_paiement
  COL_Montant         → encaissement.montant
  COL_ARemettre       → sélection par l'utilisateur
"""
from __future__ import annotations

from datetime import UTC, datetime
from typing import List, Optional

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/remises-banque", tags=["remises_banque"])


def _oid(v: str) -> ObjectId:
    try:
        return ObjectId(v)
    except Exception:
        raise HTTPException(400, "Identifiant invalide")


def _ser(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    return doc


async def _next_numero(db) -> str:
    """Génère le prochain numéro REM-YYYYMM-XXXX (miroir IDREMISEBANQUE)."""
    now   = datetime.now(UTC)
    prefix = f"REM-{now.strftime('%Y%m')}-"
    last  = await db.remises_banque.find_one(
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


def _libelle_auto(date_remise: str, banque: str, mode_paiement: str) -> str:
    """
    Génère le libellé automatique de la remise (miroir de Pl_VALIDE_REMISE_BANQUE) :
      - Espèces  : "Remise d'espèces du JJ/MM/AAAA - Banque : <banque>"
      - Chèques  : "Remise du JJ/MM/AAAA sur la banque <banque>"
      - Autres   : "Remise du JJ/MM/AAAA sur la banque <banque>"
    """
    try:
        d = datetime.fromisoformat(date_remise)
        date_fmt = d.strftime("%d/%m/%Y")
    except (ValueError, TypeError):
        date_fmt = date_remise

    mp = (mode_paiement or "").upper()
    if "ESPECE" in mp or "ESPÈCE" in mp:
        return f"Remise d'espèces du {date_fmt} - Banque : {banque}"
    return f"Remise du {date_fmt} sur la banque {banque}"


# ─────────────────────────────────────────────────────────────────────────────
# Schémas
# ─────────────────────────────────────────────────────────────────────────────

class RemiseBanqueCreate(BaseModel):
    """Miroir de REMISEBANQUE (FEN_REMISE_BANQUE.wdw → Pl_VALIDE_REMISE_BANQUE)."""
    banque:        str = Field(..., min_length=1, description="Code journal de trésorerie (RE_BANQUE)")
    date_remise:   str = Field(..., description="Date de la remise YYYY-MM-DD (RE_DATE)")
    mode_paiement: str = Field(..., min_length=1, description="CHEQUE | ESPECE | VIREMENT (RE_MODEPAIEMENT)")
    libelle:       str = ""                       # RE_LIBELLE — vide = auto
    encaissement_ids: List[str] = []              # IDs des encaissements sélectionnés (COL_ARemettre)


# ─────────────────────────────────────────────────────────────────────────────
# Routes — ordre critique : /disponibles avant /{id}
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/disponibles")
async def encaissements_disponibles(
    request:       Request,
    mode_paiement: str = Query(default="", description="Filtre mode paiement — vide = tous"),
    date_debut:    str = Query(default="", description="Date début YYYY-MM-DD"),
    date_fin:      str = Query(default="", description="Date fin YYYY-MM-DD"),
):
    """
    Encaissements non encore remis en banque (id_remise_banque absent ou None).
    Miroir de SELECT_ENCAISSEMENT_REMISE + PL_INIT_TABLE() (FEN_REMISE_BANQUE.wdw).
    """
    db = request.app.state.db

    filtre: dict = {
        "$or": [
            {"id_remise_banque": None},
            {"id_remise_banque": {"$exists": False}},
        ]
    }
    if mode_paiement:
        filtre["mode_paiement"] = {"$regex": mode_paiement, "$options": "i"}
    if date_debut:
        filtre.setdefault("date_encaissement", {})["$gte"] = date_debut
    if date_fin:
        filtre.setdefault("date_encaissement", {})["$lte"] = date_fin

    items = []
    async for doc in db.encaissements.find(filtre).sort("date_encaissement", 1):
        # Numéros de factures affectées (COL_NumFactureDef)
        factures = ", ".join(
            a.get("facture_numero", "") for a in doc.get("affectations", [])
            if a.get("facture_numero")
        )
        items.append({
            "id":                str(doc["_id"]),
            "reference":         doc.get("reference", ""),
            "client_id":         doc.get("client_id", ""),
            "client_nom":        doc.get("client_nom", ""),
            "date_encaissement": doc.get("date_encaissement", ""),
            "mode_paiement":     doc.get("mode_paiement", ""),
            "reference_banque":  doc.get("reference_banque", ""),   # COL_NumCheque
            "montant":           round(float(doc.get("montant") or 0), 2),
            "factures":          factures,
        })
    return items


@router.get("")
async def list_remises(
    request:       Request,
    mode_paiement: str = Query(default=""),
    date_debut:    str = Query(default=""),
    date_fin:      str = Query(default=""),
    skip:  int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
):
    """
    Liste des remises en banque enregistrées.
    Miroir de FEN_LISTE_DES_REMISES_EN_BANQUE.WDW + SEL_REMISE_BANQUE.WDR.
    """
    db = request.app.state.db
    filtre: dict = {}
    if mode_paiement:
        filtre["mode_paiement"] = {"$regex": mode_paiement, "$options": "i"}
    if date_debut:
        filtre.setdefault("date_remise", {})["$gte"] = date_debut
    if date_fin:
        filtre.setdefault("date_remise", {})["$lte"] = date_fin

    total = await db.remises_banque.count_documents(filtre)
    items = []
    async for doc in db.remises_banque.find(filtre).sort("date_remise", -1).skip(skip).limit(limit):
        items.append(_ser(doc))
    return {"total": total, "items": items}


@router.post("", status_code=201)
async def creer_remise(request: Request, body: RemiseBanqueCreate):
    """
    Crée une remise en banque et marque les encaissements sélectionnés.
    Miroir de Pl_VALIDE_REMISE_BANQUE() (FEN_REMISE_BANQUE.wdw) :
      1. Vérification date valide
      2. Création REMISEBANQUE (RE_BANQUE, RE_DATE, RE_MODEPAIEMENT, RE_MONTANT)
      3. Marquage de chaque encaissement : id_remise_banque = nouveau id
    """
    db = request.app.state.db

    if not body.encaissement_ids:
        raise HTTPException(400, "Aucun encaissement sélectionné (COL_ARemettre)")

    # Vérifier la date
    try:
        datetime.fromisoformat(body.date_remise)
    except ValueError:
        raise HTTPException(400, "Date de remise invalide (YYYY-MM-DD)")

    # Calculer le montant total + vérifier les encaissements
    montant_total = 0.0
    enc_valides   = []
    for enc_id in body.encaissement_ids:
        enc = await db.encaissements.find_one({"_id": _oid(enc_id)})
        if not enc:
            continue
        if enc.get("id_remise_banque"):
            raise HTTPException(
                409,
                f"L'encaissement {enc.get('reference', enc_id)} est déjà dans une remise",
            )
        # Vérifier que la date_encaissement <= date_remise (miroir WLangage)
        date_enc = enc.get("date_encaissement", "")
        if date_enc and date_enc > body.date_remise:
            raise HTTPException(
                400,
                f"L'encaissement {enc.get('reference', '')} est postérieur "
                f"à la date de remise ({body.date_remise})",
            )
        montant_total += float(enc.get("montant") or 0)
        enc_valides.append(enc)

    if not enc_valides:
        raise HTTPException(400, "Aucun encaissement valide trouvé")

    # Libellé automatique si non saisi (miroir Pl_VALIDE_REMISE_BANQUE)
    libelle = body.libelle.strip() or _libelle_auto(
        body.date_remise, body.banque, body.mode_paiement
    )

    # Numéro séquentiel (miroir IDREMISEBANQUE)
    numero = await _next_numero(db)

    doc = {
        "numero":           numero,
        "banque":           body.banque,
        "date_remise":      body.date_remise,
        "mode_paiement":    body.mode_paiement,
        "libelle":          libelle,
        "montant_total":    round(montant_total, 2),
        "nb_encaissements": len(enc_valides),
        "encaissement_ids": [str(enc["_id"]) for enc in enc_valides],
        "transfert_compta": False,   # RE_TRANSFERT_COMPTA = False par défaut
        "created_at":       datetime.now(UTC),
    }
    res = await db.remises_banque.insert_one(doc)
    remise_id = str(res.inserted_id)

    # Marquer chaque encaissement (COL_REMISE → id_remise_banque)
    for enc in enc_valides:
        await db.encaissements.update_one(
            {"_id": enc["_id"]},
            {"$set": {
                "id_remise_banque":  remise_id,
                "numero_remise":     numero,
                "updated_at":        datetime.now(UTC).isoformat(),
            }},
        )

    created = await db.remises_banque.find_one({"_id": res.inserted_id})
    return _ser(created)


@router.get("/{remise_id}")
async def get_remise(request: Request, remise_id: str):
    """
    Détail d'une remise en banque avec les encaissements liés.
    Miroir de RECH_REMISE_BANQUE.WDR + FEN_REMISE_BANQUE.wdw (mode CONSULTATION).
    """
    db  = request.app.state.db
    doc = await db.remises_banque.find_one({"_id": _oid(remise_id)})
    if not doc:
        raise HTTPException(404, "Remise en banque introuvable")

    result = _ser(doc)

    # Enrichir avec les encaissements liés
    encaissements = []
    for enc_id in doc.get("encaissement_ids", []):
        enc = await db.encaissements.find_one({"_id": _oid(enc_id)})
        if enc:
            factures = ", ".join(
                a.get("facture_numero", "") for a in enc.get("affectations", [])
                if a.get("facture_numero")
            )
            encaissements.append({
                "id":                str(enc["_id"]),
                "reference":         enc.get("reference", ""),
                "client_nom":        enc.get("client_nom", ""),
                "date_encaissement": enc.get("date_encaissement", ""),
                "mode_paiement":     enc.get("mode_paiement", ""),
                "reference_banque":  enc.get("reference_banque", ""),
                "montant":           round(float(enc.get("montant") or 0), 2),
                "factures":          factures,
            })
    result["encaissements"] = encaissements
    return result


@router.delete("/{remise_id}", status_code=204)
async def supprimer_remise(request: Request, remise_id: str):
    """
    Supprime une remise et dé-marque les encaissements liés.
    Miroir de REQ_SUPPRESSION_REMISE_BANQUE.WDR.
    Bloqué si transfert_compta = True (remise comptabilisée).
    """
    db  = request.app.state.db
    doc = await db.remises_banque.find_one({"_id": _oid(remise_id)})
    if not doc:
        raise HTTPException(404, "Remise en banque introuvable")

    if doc.get("transfert_compta"):
        raise HTTPException(
            409,
            "Impossible de supprimer une remise déjà transférée en comptabilité",
        )

    # Dé-marquer les encaissements (retirer id_remise_banque)
    for enc_id in doc.get("encaissement_ids", []):
        await db.encaissements.update_one(
            {"_id": _oid(enc_id)},
            {"$unset": {
                "id_remise_banque": "",
                "numero_remise":    "",
            }},
        )

    await db.remises_banque.delete_one({"_id": _oid(remise_id)})
