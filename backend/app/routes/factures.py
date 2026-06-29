"""
Module Facturation — modèle Facture généré depuis une Commande.
Inspiré de cFactureDefinif / GL_CONFIRME_FACTURE du source WLangage.
"""
from __future__ import annotations

import io
from datetime import UTC, date, datetime
from typing import Optional

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/factures", tags=["factures"])

STATUTS = {"brouillon", "emise", "partiellement_payee", "payee", "annulee"}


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

class LigneFacture(BaseModel):
    reference: str = ""
    designation: str = ""
    quantite: float = 1
    prix_unitaire_ht: float = 0
    remise_pct: float = 0
    taux_tva: float = 20
    unite: str = ""
    montant_ht: float = 0
    montant_tva: float = 0
    montant_ttc: float = 0


class FactureCreate(BaseModel):
    commande_id: str
    date_emission: date = Field(default_factory=date.today)
    delai_paiement_jours: int = 30
    mode_paiement: str = ""
    # Infos société (préremplies depuis config)
    societe_nom: str = "Ma Société"
    societe_adresse: str = ""
    societe_siret: str = ""
    societe_tva: str = ""
    note: str = ""


class PaiementUpdate(BaseModel):
    montant_paye: float = Field(..., ge=0)
    date_paiement: date = Field(default_factory=date.today)
    mode_paiement: str = ""


class FactureUpdate(BaseModel):
    statut: Optional[str] = None
    note: Optional[str] = None
    mode_paiement: Optional[str] = None
    date_echeance: Optional[date] = None


# ---------------------------------------------------------------------------
# Helper numérotation
# ---------------------------------------------------------------------------

async def _next_numero(db) -> str:
    now = datetime.now(UTC)
    prefix = f"FAC-{now.strftime('%Y%m')}-"
    result = await db.factures.find_one(
        {"numero": {"$regex": f"^{prefix}"}},
        sort=[("numero", -1)],
    )
    seq = 1
    if result:
        try:
            seq = int(result["numero"].split("-")[-1]) + 1
        except (ValueError, IndexError):
            seq = 1
    return f"{prefix}{seq:04d}"


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@router.get("")
async def list_factures(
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
            {"numero": {"$regex": q, "$options": "i"}},
            {"client_nom": {"$regex": q, "$options": "i"}},
        ]
    total = await db.factures.count_documents(filtre)
    cursor = db.factures.find(filtre).sort("date_emission", -1).skip(skip).limit(limit)
    docs = [_serialize(doc) async for doc in cursor]
    return {"total": total, "skip": skip, "limit": limit, "items": docs}


@router.post("", status_code=201)
async def create_facture(request: Request, body: FactureCreate):
    db = request.app.state.db

    # Récupérer la commande source
    commande = await db.commandes.find_one({"_id": _oid(body.commande_id)})
    if not commande:
        raise HTTPException(status_code=404, detail="Commande introuvable")
    if commande.get("statut") == "annulee":
        raise HTTPException(status_code=409, detail="Impossible de facturer une commande annulée")

    # Vérifier qu'une facture n'existe pas déjà pour cette commande
    existing = await db.factures.find_one(
        {"commande_id": body.commande_id, "statut": {"$ne": "annulee"}}
    )
    if existing:
        raise HTTPException(
            status_code=409,
            detail=f"Une facture {existing['numero']} existe déjà pour cette commande",
        )

    # Récupérer infos client
    client = await db.clients.find_one({"_id": _oid(commande["client_id"])}) or {}

    date_emission = body.date_emission
    from datetime import timedelta
    date_echeance = date_emission + timedelta(days=body.delai_paiement_jours)

    # Convertir les lignes de commande
    lignes = []
    for lg in commande.get("lignes", []):
        lignes.append({
            "reference": lg.get("reference", ""),
            "designation": lg.get("designation", ""),
            "quantite": lg.get("quantite", 1),
            "prix_unitaire_ht": lg.get("prix_unitaire_ht", 0),
            "remise_pct": lg.get("remise_pct", 0),
            "taux_tva": lg.get("taux_tva", 20),
            "unite": lg.get("unite", ""),
            "montant_ht": lg.get("montant_ht", 0),
            "montant_tva": lg.get("montant_tva", 0),
            "montant_ttc": lg.get("montant_ttc", 0),
        })

    doc = {
        "commande_id": body.commande_id,
        "commande_reference": commande.get("reference", ""),
        "client_id": commande["client_id"],
        "client_nom": commande.get("client_nom", ""),
        "client_adresse": client.get("adresse", ""),
        "client_adresse_suite": client.get("adresse_suite", ""),
        "client_code_postal": client.get("code_postal", ""),
        "client_ville": client.get("ville", ""),
        "client_pays": client.get("pays", "FR"),
        "client_siret": client.get("siret", ""),
        "client_tva": client.get("tva_intracommunautaire", ""),
        "numero": await _next_numero(db),
        "date_emission": date_emission.isoformat(),
        "date_echeance": date_echeance.isoformat(),
        "delai_paiement_jours": body.delai_paiement_jours,
        "statut": "emise",
        "lignes": lignes,
        "total_ht": commande.get("total_ht", 0),
        "total_tva": commande.get("total_tva", 0),
        "total_ttc": commande.get("total_ttc", 0),
        "montant_paye": 0.0,
        "date_paiement": None,
        "mode_paiement": body.mode_paiement,
        "societe_nom": body.societe_nom,
        "societe_adresse": body.societe_adresse,
        "societe_siret": body.societe_siret,
        "societe_tva": body.societe_tva,
        "note": body.note,
        "created_at": datetime.now(UTC),
        "updated_at": datetime.now(UTC),
    }

    result = await db.factures.insert_one(doc)

    # Passer la commande en "facturee"
    await db.commandes.update_one(
        {"_id": _oid(body.commande_id)},
        {"$set": {"statut": "facturee", "updated_at": datetime.now(UTC)}},
    )

    created = await db.factures.find_one({"_id": result.inserted_id})
    return _serialize(created)


@router.get("/stats")
async def stats_factures(request: Request):
    """Pipeline d'agrégation pour le tableau de bord global."""
    db = request.app.state.db

    # CA par statut factures
    pipeline_ca = [
        {
            "$group": {
                "_id": "$statut",
                "count": {"$sum": 1},
                "total_ttc": {"$sum": "$total_ttc"},
                "total_ht": {"$sum": "$total_ht"},
                "montant_paye": {"$sum": "$montant_paye"},
            }
        }
    ]

    # CA mensuel (payées + émises)
    pipeline_mensuel = [
        {"$match": {"statut": {"$in": ["emise", "partiellement_payee", "payee"]}}},
        {
            "$group": {
                "_id": {"$substr": ["$date_emission", 0, 7]},
                "ca_ht": {"$sum": "$total_ht"},
                "ca_ttc": {"$sum": "$total_ttc"},
                "nb": {"$sum": 1},
            }
        },
        {"$sort": {"_id": 1}},
        {"$limit": 12},
    ]

    # Factures en retard (émises + date_echeance dépassée)
    today = date.today().isoformat()
    nb_retard = await db.factures.count_documents({
        "statut": {"$in": ["emise", "partiellement_payee"]},
        "date_echeance": {"$lt": today},
    })

    # Commandes en cours
    nb_commandes_cours = await db.commandes.count_documents(
        {"statut": {"$in": ["confirmee", "bl"]}}
    )

    par_statut = await db.factures.aggregate(pipeline_ca).to_list(None)
    par_mois = await db.factures.aggregate(pipeline_mensuel).to_list(None)

    return {
        "par_statut": par_statut,
        "par_mois": par_mois,
        "nb_retard": nb_retard,
        "nb_commandes_cours": nb_commandes_cours,
    }


@router.get("/{facture_id}")
async def get_facture(request: Request, facture_id: str):
    db = request.app.state.db
    doc = await db.factures.find_one({"_id": _oid(facture_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Facture introuvable")
    return _serialize(doc)


@router.patch("/{facture_id}/paiement")
async def enregistrer_paiement(request: Request, facture_id: str, body: PaiementUpdate):
    db = request.app.state.db
    doc = await db.factures.find_one({"_id": _oid(facture_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Facture introuvable")
    if doc.get("statut") == "annulee":
        raise HTTPException(status_code=409, detail="Facture annulée")

    montant_paye = body.montant_paye
    total_ttc = doc.get("total_ttc", 0)
    if montant_paye >= total_ttc:
        nouveau_statut = "payee"
    elif montant_paye > 0:
        nouveau_statut = "partiellement_payee"
    else:
        nouveau_statut = "emise"

    await db.factures.update_one(
        {"_id": _oid(facture_id)},
        {
            "$set": {
                "montant_paye": montant_paye,
                "date_paiement": body.date_paiement.isoformat() if body.date_paiement else None,
                "mode_paiement": body.mode_paiement or doc.get("mode_paiement", ""),
                "statut": nouveau_statut,
                "updated_at": datetime.now(UTC),
            }
        },
    )
    updated = await db.factures.find_one({"_id": _oid(facture_id)})
    return _serialize(updated)


@router.patch("/{facture_id}")
async def update_facture(request: Request, facture_id: str, body: FactureUpdate):
    db = request.app.state.db
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="Aucune donnée")
    if "statut" in updates and updates["statut"] not in STATUTS:
        raise HTTPException(status_code=400, detail="Statut invalide")
    if "date_echeance" in updates:
        updates["date_echeance"] = updates["date_echeance"].isoformat()
    updates["updated_at"] = datetime.now(UTC)
    result = await db.factures.update_one({"_id": _oid(facture_id)}, {"$set": updates})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Facture introuvable")
    doc = await db.factures.find_one({"_id": _oid(facture_id)})
    return _serialize(doc)


@router.delete("/{facture_id}", status_code=204)
async def annuler_facture(request: Request, facture_id: str):
    db = request.app.state.db
    doc = await db.factures.find_one({"_id": _oid(facture_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Facture introuvable")
    if doc.get("statut") == "payee":
        raise HTTPException(status_code=409, detail="Impossible d'annuler une facture payée")
    # Annulation logique + remise commande en confirmée
    await db.factures.update_one(
        {"_id": _oid(facture_id)},
        {"$set": {"statut": "annulee", "updated_at": datetime.now(UTC)}},
    )
    if doc.get("commande_id"):
        await db.commandes.update_one(
            {"_id": _oid(doc["commande_id"])},
            {"$set": {"statut": "confirmee", "updated_at": datetime.now(UTC)}},
        )


@router.get("/{facture_id}/pdf")
async def telecharger_pdf(request: Request, facture_id: str):
    """Génère et renvoie le PDF de la facture."""
    db = request.app.state.db
    doc = await db.factures.find_one({"_id": _oid(facture_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Facture introuvable")

    pdf_bytes = _genere_pdf(doc)
    numero = doc.get("numero", "facture")
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{numero}.pdf"'},
    )


# ---------------------------------------------------------------------------
# Génération PDF avec ReportLab
# ---------------------------------------------------------------------------

def _genere_pdf(facture: dict) -> bytes:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib.units import mm
    from reportlab.platypus import (
        SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, HRFlowable,
    )
    from reportlab.lib.enums import TA_RIGHT, TA_LEFT, TA_CENTER

    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=20 * mm,
        rightMargin=20 * mm,
        topMargin=20 * mm,
        bottomMargin=20 * mm,
    )

    W = A4[0] - 40 * mm  # largeur utile
    styles = getSampleStyleSheet()
    PRIMARY = colors.HexColor("#4F46E5")  # indigo
    LIGHT = colors.HexColor("#F5F5F5")
    BORDER = colors.HexColor("#E5E7EB")
    TEXT = colors.HexColor("#111827")
    MUTED = colors.HexColor("#6B7280")

    def para(text, size=9, color=TEXT, bold=False, align=TA_LEFT):
        style = ParagraphStyle(
            "x",
            fontSize=size,
            textColor=color,
            fontName="Helvetica-Bold" if bold else "Helvetica",
            alignment=align,
            leading=size * 1.4,
        )
        return Paragraph(str(text or ""), style)

    story = []

    # ── En-tête ──────────────────────────────────────────────────────────────
    societe_lines = [
        facture.get("societe_nom", ""),
        facture.get("societe_adresse", ""),
        f"SIRET : {facture.get('societe_siret', '')}" if facture.get("societe_siret") else "",
        f"TVA : {facture.get('societe_tva', '')}" if facture.get("societe_tva") else "",
    ]
    societe_block = "\n".join(l for l in societe_lines if l)

    header_data = [
        [
            para(societe_block, size=9),
            para("FACTURE", size=22, bold=True, color=PRIMARY, align=TA_RIGHT),
        ]
    ]
    header_table = Table(header_data, colWidths=[W * 0.55, W * 0.45])
    header_table.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP")]))
    story.append(header_table)
    story.append(Spacer(1, 6 * mm))
    story.append(HRFlowable(width="100%", thickness=1, color=PRIMARY))
    story.append(Spacer(1, 5 * mm))

    # ── Numéro + dates ────────────────────────────────────────────────────────
    meta_data = [
        [
            para("FACTURER À", size=7, color=MUTED, bold=True),
            "",
            para("N° FACTURE", size=7, color=MUTED, bold=True),
            para(facture.get("numero", ""), size=10, bold=True, align=TA_RIGHT),
        ],
        [
            para(facture.get("client_nom", ""), size=10, bold=True),
            "",
            para("DATE D'ÉMISSION", size=7, color=MUTED, bold=True),
            para(facture.get("date_emission", ""), size=9, align=TA_RIGHT),
        ],
        [
            para(facture.get("client_adresse", ""), size=9, color=MUTED),
            "",
            para("DATE D'ÉCHÉANCE", size=7, color=MUTED, bold=True),
            para(facture.get("date_echeance", ""), size=9, bold=True, color=PRIMARY, align=TA_RIGHT),
        ],
        [
            para(
                f"{facture.get('client_code_postal', '')} {facture.get('client_ville', '')}".strip(),
                size=9, color=MUTED,
            ),
            "",
            para("COMMANDE", size=7, color=MUTED, bold=True),
            para(facture.get("commande_reference", ""), size=9, align=TA_RIGHT),
        ],
    ]
    if facture.get("client_siret"):
        meta_data.append([
            para(f"SIRET : {facture['client_siret']}", size=8, color=MUTED),
            "", "", "",
        ])
    meta_table = Table(meta_data, colWidths=[W * 0.42, 8 * mm, W * 0.28, W * 0.26])
    meta_table.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP")]))
    story.append(meta_table)
    story.append(Spacer(1, 8 * mm))

    # ── Tableau des lignes ────────────────────────────────────────────────────
    col_w = [W * 0.08, W * 0.36, W * 0.08, W * 0.14, W * 0.08, W * 0.08, W * 0.18]
    headers = ["Réf.", "Désignation", "Qté", "PU HT", "Rem%", "TVA%", "Montant HT"]
    rows = [[para(h, size=8, bold=True, color=colors.white, align=TA_CENTER) for h in headers]]

    for lg in facture.get("lignes", []):
        def _fmt(v, currency=False):
            try:
                f = float(v)
                return f"{f:,.2f} €" if currency else f"{f:,.3f}".rstrip("0").rstrip(".")
            except Exception:
                return str(v or "")

        rows.append([
            para(lg.get("reference", ""), size=8, color=MUTED),
            para(lg.get("designation", ""), size=8),
            para(_fmt(lg.get("quantite", 1)), size=8, align=TA_RIGHT),
            para(_fmt(lg.get("prix_unitaire_ht", 0), True), size=8, align=TA_RIGHT),
            para(f"{lg.get('remise_pct', 0)}%" if lg.get("remise_pct") else "—", size=8, align=TA_CENTER),
            para(f"{lg.get('taux_tva', 20)}%", size=8, align=TA_CENTER),
            para(_fmt(lg.get("montant_ht", 0), True), size=8, bold=True, align=TA_RIGHT),
        ])

    lignes_table = Table(rows, colWidths=col_w, repeatRows=1)
    lignes_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), PRIMARY),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT]),
        ("GRID", (0, 0), (-1, -1), 0.3, BORDER),
        ("LINEBELOW", (0, 0), (-1, 0), 0.5, PRIMARY),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]))
    story.append(lignes_table)
    story.append(Spacer(1, 6 * mm))

    # ── Totaux ────────────────────────────────────────────────────────────────
    def _eur(v):
        try:
            return f"{float(v):,.2f} €"
        except Exception:
            return "—"

    total_ht = facture.get("total_ht", 0)
    total_tva = facture.get("total_tva", 0)
    total_ttc = facture.get("total_ttc", 0)
    montant_paye = facture.get("montant_paye", 0)
    reste = total_ttc - montant_paye

    totaux_rows = [
        [para("Total HT", size=9, align=TA_RIGHT), para(_eur(total_ht), size=9, align=TA_RIGHT)],
        [para("Total TVA", size=9, align=TA_RIGHT, color=MUTED), para(_eur(total_tva), size=9, align=TA_RIGHT, color=MUTED)],
        [para("TOTAL TTC", size=11, bold=True, color=PRIMARY, align=TA_RIGHT),
         para(_eur(total_ttc), size=11, bold=True, color=PRIMARY, align=TA_RIGHT)],
    ]
    if montant_paye > 0:
        totaux_rows.append([
            para("Déjà réglé", size=9, color=MUTED, align=TA_RIGHT),
            para(_eur(montant_paye), size=9, color=MUTED, align=TA_RIGHT),
        ])
        totaux_rows.append([
            para("RESTE À PAYER", size=11, bold=True, align=TA_RIGHT),
            para(_eur(reste), size=11, bold=True, align=TA_RIGHT),
        ])

    totaux_table = Table(totaux_rows, colWidths=[W * 0.75, W * 0.25])
    totaux_table.setStyle(TableStyle([
        ("LINEABOVE", (0, 2), (-1, 2), 1, PRIMARY),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(totaux_table)

    # ── Note ─────────────────────────────────────────────────────────────────
    if facture.get("note"):
        story.append(Spacer(1, 6 * mm))
        story.append(HRFlowable(width="100%", thickness=0.5, color=BORDER))
        story.append(Spacer(1, 3 * mm))
        story.append(para("Note :", size=8, bold=True, color=MUTED))
        story.append(para(facture["note"], size=8, color=MUTED))

    # ── Pied de page ─────────────────────────────────────────────────────────
    story.append(Spacer(1, 10 * mm))
    story.append(HRFlowable(width="100%", thickness=0.5, color=BORDER))
    story.append(Spacer(1, 3 * mm))
    story.append(para(
        f"{facture.get('societe_nom', '')} — Document généré automatiquement",
        size=7, color=MUTED, align=TA_CENTER,
    ))

    doc.build(story)
    return buf.getvalue()


# ---------------------------------------------------------------------------
# Schéma Avoir depuis une facture
# ---------------------------------------------------------------------------

class AvoirCreateFromFacture(BaseModel):
    date_avoir: date = Field(default_factory=date.today)
    motif: str = ""
    lignes_indices: list[int] = []  # vide = toutes les lignes
    note: str = ""


async def _next_numero_avoir(db) -> str:
    now = datetime.now(UTC)
    prefix = f"AV-{now.strftime('%Y%m')}-"
    result = await db.avoirs.find_one(
        {"numero": {"$regex": f"^{prefix}"}},
        sort=[("numero", -1)],
    )
    seq = 1
    if result:
        try:
            seq = int(result["numero"].split("-")[-1]) + 1
        except (ValueError, IndexError):
            seq = 1
    return f"{prefix}{seq:04d}"


@router.post("/{facture_id}/avoir", status_code=201)
async def creer_avoir(request: Request, facture_id: str, body: AvoirCreateFromFacture):
    """Crée un avoir depuis une facture existante."""
    db = request.app.state.db

    facture = await db.factures.find_one({"_id": _oid(facture_id)})
    if not facture:
        raise HTTPException(status_code=404, detail="Facture introuvable")
    if facture.get("statut") == "annulee":
        raise HTTPException(status_code=409, detail="Impossible de créer un avoir sur une facture annulée")

    toutes_lignes = facture.get("lignes", [])
    if body.lignes_indices:
        lignes = [toutes_lignes[i] for i in body.lignes_indices if 0 <= i < len(toutes_lignes)]
    else:
        lignes = toutes_lignes

    total_ht = sum(float(lg.get("montant_ht", 0)) for lg in lignes)
    total_tva = sum(float(lg.get("montant_tva", 0)) for lg in lignes)
    total_ttc = sum(float(lg.get("montant_ttc", 0)) for lg in lignes)

    now = datetime.now(UTC)
    numero = await _next_numero_avoir(db)

    doc = {
        "numero": numero,
        "facture_id": facture_id,
        "facture_numero": facture.get("numero", ""),
        "client_id": facture.get("client_id", ""),
        "client_nom": facture.get("client_nom", ""),
        "date_avoir": body.date_avoir.isoformat(),
        "statut": "emis",
        "motif": body.motif,
        "lignes": lignes,
        "total_ht": total_ht,
        "total_tva": total_tva,
        "total_ttc": total_ttc,
        "montant_impute": 0.0,
        "note": body.note,
        "created_at": now,
        "updated_at": now,
    }

    result = await db.avoirs.insert_one(doc)
    created = await db.avoirs.find_one({"_id": result.inserted_id})
    created["id"] = str(created.pop("_id"))
    return created
