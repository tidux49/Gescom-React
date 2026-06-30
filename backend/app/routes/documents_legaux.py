"""
Phase 16 — Documents légaux agri (viticulture)
DRM  : Déclaration Récapitulative Mensuelle
DAE  : Document d'Accompagnement Électronique (export UE + hors UE)
DSA  : Document Simplifié d'Accompagnement (France)
Cert : Certificats Agriculture Biologique / Prolavage
"""
from datetime import datetime, UTC
from typing import Optional
from bson import ObjectId
from fastapi import APIRouter, Request, HTTPException
from pydantic import BaseModel, Field

router = APIRouter()

def _oid(doc):
    doc["id"] = str(doc.pop("_id"))
    return doc


# ─── DRM ──────────────────────────────────────────────────────────────────────

class DRMIn(BaseModel):
    annee: int
    mois: int                           # 1-12
    cloture: bool = False
    date_cloture: str = ""
    utilisateur: str = ""
    # Volumes DSA, vrac, CRD  (VT = vins tranquilles, VM = vins mousseux)
    dsa_vt: float = 0.0
    dsa_vm: float = 0.0
    vrac_vt: float = 0.0
    vrac_vm: float = 0.0
    crd_vt: float = 0.0
    crd_vm: float = 0.0
    taux_vt: float = 0.0
    taux_vm: float = 0.0
    droit_vt: float = 0.0
    droit_vm: float = 0.0
    net_a_payer: float = 0.0
    dispense: bool = False              # Dispense de DRM
    notes: str = ""


@router.get("/api/drm")
async def list_drm(request: Request, annee: Optional[int] = None):
    db = request.app.state.db
    q: dict = {}
    if annee:
        q["annee"] = annee
    cursor = db.drm_declarations.find(q).sort([("annee", -1), ("mois", -1)])
    return [_oid(d) async for d in cursor]


@router.post("/api/drm", status_code=201)
async def create_drm(request: Request, body: DRMIn):
    db = request.app.state.db
    existing = await db.drm_declarations.find_one({"annee": body.annee, "mois": body.mois})
    if existing:
        raise HTTPException(400, f"Une DRM existe déjà pour {body.mois:02d}/{body.annee}")
    doc = body.model_dump()
    doc["created_at"] = datetime.now(UTC).isoformat()
    r = await db.drm_declarations.insert_one(doc)
    doc["_id"] = r.inserted_id
    return _oid(doc)


@router.get("/api/drm/{did}")
async def get_drm(did: str, request: Request):
    db = request.app.state.db
    doc = await db.drm_declarations.find_one({"_id": ObjectId(did)})
    if not doc:
        raise HTTPException(404, "DRM introuvable")
    return _oid(doc)


@router.put("/api/drm/{did}")
async def update_drm(did: str, request: Request, body: DRMIn):
    db = request.app.state.db
    await db.drm_declarations.update_one({"_id": ObjectId(did)}, {"$set": body.model_dump()})
    doc = await db.drm_declarations.find_one({"_id": ObjectId(did)})
    return _oid(doc)


@router.post("/api/drm/{did}/cloturer")
async def cloturer_drm(did: str, request: Request):
    """Clôture la DRM : DR_CLOTURE=vrai, enregistre date/utilisateur."""
    db = request.app.state.db
    doc = await db.drm_declarations.find_one({"_id": ObjectId(did)})
    if not doc:
        raise HTTPException(404, "DRM introuvable")
    if doc.get("cloture"):
        raise HTTPException(400, "Cette DRM est déjà clôturée")
    now = datetime.now(UTC)
    await db.drm_declarations.update_one(
        {"_id": ObjectId(did)},
        {"$set": {"cloture": True, "date_cloture": now.strftime("%d/%m/%Y %H:%M"), "updated_at": now.isoformat()}}
    )
    doc = await db.drm_declarations.find_one({"_id": ObjectId(did)})
    return _oid(doc)


@router.delete("/api/drm/{did}", status_code=204)
async def delete_drm(did: str, request: Request):
    db = request.app.state.db
    doc = await db.drm_declarations.find_one({"_id": ObjectId(did)})
    if doc and doc.get("cloture"):
        raise HTTPException(400, "Impossible de supprimer une DRM clôturée")
    await db.drm_declarations.delete_one({"_id": ObjectId(did)})


# ─── DAE / DSA ────────────────────────────────────────────────────────────────

class DAEIn(BaseModel):
    type_doc: str = "DAE"               # "DAE" | "DSA"
    type_source: str = "BL"             # "BL" | "FACTURE"
    num_piece: str = ""
    num_document: str = ""
    num_contrat: str = ""
    date_expedition: str = ""
    heure_expedition: str = ""          # DAE only
    # Transport
    organisateur_transport: str = ""
    mode_transport: str = ""
    unite_transport: str = ""
    immatriculation: str = ""
    nom_transporteur: str = ""
    adr_transporteur: str = ""
    cp_transporteur: str = ""
    ville_transporteur: str = ""
    tva_transporteur: str = ""
    info_transport: str = ""            # DAE only
    scelles: bool = False               # DAE only
    num_scelle: str = ""
    info_scelle: str = ""
    type_garant: str = ""               # DAE only
    # Destinataire
    nom_destinataire: str = ""
    adr_destinataire: str = ""
    adr_dest_suite: str = ""
    cp_destinataire: str = ""
    ville_destinataire: str = ""
    pays_destinataire: str = "FR"
    accise_destinataire: str = ""
    # Lieu de livraison
    nom_livraison: str = ""
    adr_livraison: str = ""
    adr_livr_suite: str = ""
    cp_livraison: str = ""
    ville_livraison: str = ""
    pays_livraison: str = "FR"
    accise_livraison: str = ""
    # Autorités douanières
    autorite_depart: str = ""
    autorite_arrivee: str = ""          # DAE only
    # Exonération (DAE only)
    organisme_exempte: bool = False
    code_etat_membre: str = ""
    num_certificat_exonere: str = ""
    date_certificat_exonere: str = ""
    # Destination (DAE)
    type_destination: str = ""
    duree_trajet: str = ""
    type_duree_trajet: str = "H"        # H=heures, D=jours
    # Certificats
    certificat1: str = ""
    certificat2: str = ""
    certificat3: str = ""
    export_ue: bool = False
    statut: str = "brouillon"           # brouillon | valide | transmis
    notes: str = ""


@router.get("/api/dae")
async def list_dae(request: Request, type_doc: Optional[str] = None,
                   num_piece: Optional[str] = None, statut: Optional[str] = None):
    db = request.app.state.db
    q: dict = {}
    if type_doc:
        q["type_doc"] = type_doc.upper()
    if num_piece:
        q["num_piece"] = num_piece
    if statut:
        q["statut"] = statut
    cursor = db.dae_documents.find(q).sort([("created_at", -1)]).limit(200)
    return [_oid(d) async for d in cursor]


@router.post("/api/dae", status_code=201)
async def create_dae(request: Request, body: DAEIn):
    db = request.app.state.db
    doc = body.model_dump()
    doc["type_doc"] = doc["type_doc"].upper()
    doc["created_at"] = datetime.now(UTC).isoformat()
    r = await db.dae_documents.insert_one(doc)
    doc["_id"] = r.inserted_id
    return _oid(doc)


@router.get("/api/dae/{did}")
async def get_dae(did: str, request: Request):
    db = request.app.state.db
    doc = await db.dae_documents.find_one({"_id": ObjectId(did)})
    if not doc:
        raise HTTPException(404, "Document introuvable")
    return _oid(doc)


@router.put("/api/dae/{did}")
async def update_dae(did: str, request: Request, body: DAEIn):
    db = request.app.state.db
    data = body.model_dump()
    data["updated_at"] = datetime.now(UTC).isoformat()
    await db.dae_documents.update_one({"_id": ObjectId(did)}, {"$set": data})
    doc = await db.dae_documents.find_one({"_id": ObjectId(did)})
    return _oid(doc)


@router.post("/api/dae/{did}/valider")
async def valider_dae(did: str, request: Request):
    db = request.app.state.db
    doc = await db.dae_documents.find_one({"_id": ObjectId(did)})
    if not doc:
        raise HTTPException(404, "Document introuvable")
    await db.dae_documents.update_one(
        {"_id": ObjectId(did)},
        {"$set": {"statut": "valide", "date_validation": datetime.now(UTC).isoformat()}}
    )
    doc = await db.dae_documents.find_one({"_id": ObjectId(did)})
    return _oid(doc)


@router.delete("/api/dae/{did}", status_code=204)
async def delete_dae(did: str, request: Request):
    db = request.app.state.db
    doc = await db.dae_documents.find_one({"_id": ObjectId(did)})
    if doc and doc.get("statut") == "valide":
        raise HTTPException(400, "Impossible de supprimer un document validé")
    await db.dae_documents.delete_one({"_id": ObjectId(did)})


# ─── Certificats AB ───────────────────────────────────────────────────────────

class CertificatIn(BaseModel):
    # Identité
    num_certificat: str = ""
    num_certificat_provisoire: str = ""
    type_certification: str = "AB"      # AB | HVE | IGP | AOP
    organisme_certificateur: str = ""
    # Produit / client
    client_id: str = ""
    client_nom: str = ""
    code_article: str = ""
    appellation: str = ""
    millesime: int = 0
    surface_ha: float = 0.0
    # Dates
    date_certification: str = ""
    date_debut_validite: str = ""
    date_fin_validite: str = ""
    # Lien BL/facture (PL_CERTIFICAT: NumPieceBL, NumpieceFACTURE)
    num_piece_bl: str = ""
    num_piece_facture: str = ""
    # Données complémentaires
    chauffeur: str = ""
    immat1: str = ""
    immat2: str = ""
    nom_laveur: str = ""
    notes: str = ""
    statut: str = "actif"               # actif | suspendu | retire


@router.get("/api/certificats")
async def list_certificats(request: Request, type_certification: Optional[str] = None,
                           client_id: Optional[str] = None, statut: Optional[str] = None,
                           q: Optional[str] = None):
    db = request.app.state.db
    query: dict = {}
    if type_certification:
        query["type_certification"] = type_certification
    if client_id:
        query["client_id"] = client_id
    if statut:
        query["statut"] = statut
    if q:
        query["$or"] = [
            {"num_certificat": {"$regex": q, "$options": "i"}},
            {"client_nom": {"$regex": q, "$options": "i"}},
            {"appellation": {"$regex": q, "$options": "i"}},
        ]
    cursor = db.certificats_ab.find(query).sort([("date_certification", -1)]).limit(200)
    return [_oid(d) async for d in cursor]


@router.post("/api/certificats", status_code=201)
async def create_certificat(request: Request, body: CertificatIn):
    db = request.app.state.db
    doc = body.model_dump()
    doc["created_at"] = datetime.now(UTC).isoformat()
    r = await db.certificats_ab.insert_one(doc)
    doc["_id"] = r.inserted_id
    return _oid(doc)


@router.get("/api/certificats/{cid}")
async def get_certificat(cid: str, request: Request):
    db = request.app.state.db
    doc = await db.certificats_ab.find_one({"_id": ObjectId(cid)})
    if not doc:
        raise HTTPException(404, "Certificat introuvable")
    return _oid(doc)


@router.put("/api/certificats/{cid}")
async def update_certificat(cid: str, request: Request, body: CertificatIn):
    db = request.app.state.db
    data = body.model_dump()
    data["updated_at"] = datetime.now(UTC).isoformat()
    await db.certificats_ab.update_one({"_id": ObjectId(cid)}, {"$set": data})
    doc = await db.certificats_ab.find_one({"_id": ObjectId(cid)})
    return _oid(doc)


@router.delete("/api/certificats/{cid}", status_code=204)
async def delete_certificat(cid: str, request: Request):
    await request.app.state.db.certificats_ab.delete_one({"_id": ObjectId(cid)})
