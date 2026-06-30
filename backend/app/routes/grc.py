"""
Phase 15 — GRC & Campagnes
Sources WinDev : FEN_GRC_Historique.wdw, FEN_CampagneMail.wdw, FEN_CampagneSMS.wdw,
                 FEN_GESTION_FIDELITE.wdw, FEN_CarteCadeau.wdw,
                 cCarteCadeau.wdc, cFidelite.wdc, cGrcMoyenCommu.wdc, CP_GRC.wdg

Modèles HFSQL d'origine :
  GRC_EVENEMENT    — événements/contacts clients (statut, priorité, moyen_commu)
  GRC_MOYEN_COMMU  — référentiel moyens de communication (MAIL, PUBLI…)
  GRC_CLIENT       — extension fidélité du client (GRC_NbPassage, GRC_CAFidelete, GRC_NbPoints)
  FIDELITE         — configuration globale (4 tranches CA / Points, récompenses)
  CAMPAGNE_MAIL    — campagnes email (nom, sujet, corps HTML, liste clients)
  CAMPAGNE_SMS     — campagnes SMS  (nom, expediteur, contenu, liste clients)
  CARTECADEAU      — cartes cadeaux (num_carte, montant, validité 3 ans, donateur)
"""

import re
from datetime import UTC, datetime
from typing import List, Optional

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

router = APIRouter()

# ─── helpers ────────────────────────────────────────────────────────────────

def _id(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    return doc


def _now() -> datetime:
    return datetime.now(UTC)


# ─── MOYENS DE COMMUNICATION ─────────────────────────────────────────────────

class MoyenCommuIn(BaseModel):
    libelle: str
    couleur: str = "#000000"
    image: str = ""
    verrouille: bool = False


@router.get("/api/grc/moyens-commu")
async def list_moyens_commu(request: Request):
    db = request.app.state.db
    docs = await db.grc_moyens_commu.find().sort("libelle", 1).to_list(200)
    return [_id(d) for d in docs]


@router.post("/api/grc/moyens-commu", status_code=201)
async def create_moyen_commu(body: MoyenCommuIn, request: Request):
    db = request.app.state.db
    doc = body.model_dump()
    doc["created_at"] = _now()
    res = await db.grc_moyens_commu.insert_one(doc)
    doc["_id"] = res.inserted_id
    return _id(doc)


@router.put("/api/grc/moyens-commu/{mid}")
async def update_moyen_commu(mid: str, body: MoyenCommuIn, request: Request):
    db = request.app.state.db
    upd = body.model_dump()
    upd["updated_at"] = _now()
    res = await db.grc_moyens_commu.update_one({"_id": ObjectId(mid)}, {"$set": upd})
    if res.matched_count == 0:
        raise HTTPException(404, "Moyen de communication introuvable")
    doc = await db.grc_moyens_commu.find_one({"_id": ObjectId(mid)})
    return _id(doc)


@router.delete("/api/grc/moyens-commu/{mid}", status_code=204)
async def delete_moyen_commu(mid: str, request: Request):
    db = request.app.state.db
    res = await db.grc_moyens_commu.delete_one({"_id": ObjectId(mid)})
    if res.deleted_count == 0:
        raise HTTPException(404, "Moyen de communication introuvable")


# ─── ÉVÉNEMENTS GRC ──────────────────────────────────────────────────────────
# Sources : FICHE_GRC_EVENEMENT.WDW, CP_GRC.wdg
# Statuts  : en_cours (1), termine (2), mail_prepare (10), mail_transmis (11), mail_erreur (12)
# Priorités: niv1 … niv5

class EvenementIn(BaseModel):
    client_id: str
    titre: str
    description: str = ""
    type_event: str = ""             # libre ou libellé issu de types-intervention
    type_intervention_id: str = ""   # id du référentiel LISTE_GRC_TYPE_INTERVENTION
    statut: str = "en_cours"         # en_cours | termine | mail_prepare | mail_transmis | mail_erreur
    priorite: str = "niv3"           # niv1 … niv5
    moyen_commu: str = "MAIL"        # clé libre ou id moyen_commu
    date_evenement: str = ""         # YYYY-MM-DD, vide = aujourd'hui
    heure_evenement: str = ""        # HH:MM — SAI_EveHeure dans FICHE_GRC_EVENEMENT.WDW
    resolution: str = ""
    assigne_a: str = ""              # CB_EveIntervenant1
    intervenant2: str = ""           # CB_EveIntervenant2 dans FICHE_GRC_EVENEMENT.WDW


@router.get("/api/grc/evenements")
async def list_evenements(
    request: Request,
    client_id: Optional[str] = None,
    statut: Optional[str] = None,
    q: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
):
    db = request.app.state.db
    filt: dict = {}
    if client_id:
        filt["client_id"] = client_id
    if statut:
        filt["statut"] = statut
    if q:
        filt["$or"] = [
            {"titre": {"$regex": q, "$options": "i"}},
            {"description": {"$regex": q, "$options": "i"}},
        ]
    total = await db.grc_evenements.count_documents(filt)
    docs = await db.grc_evenements.find(filt).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    return {"total": total, "items": [_id(d) for d in docs]}


@router.post("/api/grc/evenements", status_code=201)
async def create_evenement(body: EvenementIn, request: Request):
    db = request.app.state.db
    # Vérifier que le client existe
    client = await db.clients.find_one({"_id": ObjectId(body.client_id)})
    if not client:
        raise HTTPException(404, "Client introuvable")
    doc = body.model_dump()
    if not doc["date_evenement"]:
        doc["date_evenement"] = _now().strftime("%Y-%m-%d")
    doc["created_at"] = _now()
    res = await db.grc_evenements.insert_one(doc)
    doc["_id"] = res.inserted_id
    return _id(doc)


@router.get("/api/grc/evenements/{eid}")
async def get_evenement(eid: str, request: Request):
    db = request.app.state.db
    doc = await db.grc_evenements.find_one({"_id": ObjectId(eid)})
    if not doc:
        raise HTTPException(404, "Événement introuvable")
    return _id(doc)


@router.put("/api/grc/evenements/{eid}")
async def update_evenement(eid: str, body: EvenementIn, request: Request):
    db = request.app.state.db
    upd = body.model_dump()
    upd["updated_at"] = _now()
    res = await db.grc_evenements.update_one({"_id": ObjectId(eid)}, {"$set": upd})
    if res.matched_count == 0:
        raise HTTPException(404, "Événement introuvable")
    doc = await db.grc_evenements.find_one({"_id": ObjectId(eid)})
    return _id(doc)


@router.delete("/api/grc/evenements/{eid}", status_code=204)
async def delete_evenement(eid: str, request: Request):
    db = request.app.state.db
    res = await db.grc_evenements.delete_one({"_id": ObjectId(eid)})
    if res.deleted_count == 0:
        raise HTTPException(404, "Événement introuvable")


@router.get("/api/grc/historique/{client_id}")
async def historique_client(client_id: str, request: Request):
    """Historique complet des événements GRC d'un client — miroir FEN_GRC_Historique.wdw"""
    db = request.app.state.db
    client = await db.clients.find_one({"_id": ObjectId(client_id)})
    if not client:
        raise HTTPException(404, "Client introuvable")
    docs = await db.grc_evenements.find({"client_id": client_id}).sort("created_at", -1).to_list(500)
    return {
        "client_id": client_id,
        "client_nom": client.get("nom", ""),
        "nb_evenements": len(docs),
        "evenements": [_id(d) for d in docs],
    }


# ─── CAMPAGNES MAIL ──────────────────────────────────────────────────────────
# Source : FEN_CampagneMail.wdw
# Statuts : brouillon, en_cours, termine, erreur

class CampagneMailIn(BaseModel):
    nom: str
    sujet: str = ""
    corps_html: str = ""
    expediteur_nom: str = ""
    expediteur_email: str = ""
    client_ids: List[str] = []     # liste de clients cibles (vide = tous)
    filtre_famille: str = ""       # facultatif : famille client


@router.get("/api/campagnes-mail")
async def list_campagnes_mail(
    request: Request,
    statut: Optional[str] = None,
    q: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
):
    db = request.app.state.db
    filt: dict = {}
    if statut:
        filt["statut"] = statut
    if q:
        filt["nom"] = {"$regex": q, "$options": "i"}
    total = await db.campagnes_mail.count_documents(filt)
    docs = await db.campagnes_mail.find(filt).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    return {"total": total, "items": [_id(d) for d in docs]}


@router.post("/api/campagnes-mail", status_code=201)
async def create_campagne_mail(body: CampagneMailIn, request: Request):
    db = request.app.state.db
    doc = body.model_dump()
    doc["statut"] = "brouillon"
    doc["nb_envoyes"] = 0
    doc["nb_erreurs"] = 0
    doc["date_envoi"] = None
    doc["created_at"] = _now()
    res = await db.campagnes_mail.insert_one(doc)
    doc["_id"] = res.inserted_id
    return _id(doc)


@router.get("/api/campagnes-mail/{cid}")
async def get_campagne_mail(cid: str, request: Request):
    db = request.app.state.db
    doc = await db.campagnes_mail.find_one({"_id": ObjectId(cid)})
    if not doc:
        raise HTTPException(404, "Campagne email introuvable")
    return _id(doc)


@router.put("/api/campagnes-mail/{cid}")
async def update_campagne_mail(cid: str, body: CampagneMailIn, request: Request):
    db = request.app.state.db
    existing = await db.campagnes_mail.find_one({"_id": ObjectId(cid)})
    if not existing:
        raise HTTPException(404, "Campagne email introuvable")
    if existing.get("statut") not in ("brouillon",):
        raise HTTPException(409, "Impossible de modifier une campagne déjà envoyée")
    upd = body.model_dump()
    upd["updated_at"] = _now()
    await db.campagnes_mail.update_one({"_id": ObjectId(cid)}, {"$set": upd})
    doc = await db.campagnes_mail.find_one({"_id": ObjectId(cid)})
    return _id(doc)


@router.delete("/api/campagnes-mail/{cid}", status_code=204)
async def delete_campagne_mail(cid: str, request: Request):
    db = request.app.state.db
    existing = await db.campagnes_mail.find_one({"_id": ObjectId(cid)})
    if not existing:
        raise HTTPException(404, "Campagne email introuvable")
    if existing.get("statut") not in ("brouillon", "erreur"):
        raise HTTPException(409, "Impossible de supprimer une campagne terminée")
    await db.campagnes_mail.delete_one({"_id": ObjectId(cid)})


@router.post("/api/campagnes-mail/{cid}/envoyer")
async def envoyer_campagne_mail(cid: str, request: Request):
    """
    Marque la campagne comme envoyée (statut = termine).
    En production, brancher ici l'API Brevo (API_BREVO.wdg dans le repo WinDev).
    Le connecteur Brevo réel nécessite une clé API externe (BREVO_API_KEY).
    """
    db = request.app.state.db
    campagne = await db.campagnes_mail.find_one({"_id": ObjectId(cid)})
    if not campagne:
        raise HTTPException(404, "Campagne email introuvable")
    if campagne.get("statut") not in ("brouillon", "erreur"):
        raise HTTPException(409, "Campagne déjà envoyée")

    # Résolution de la liste de destinataires
    if campagne.get("client_ids"):
        ids = [ObjectId(x) for x in campagne["client_ids"]]
        clients = await db.clients.find(
            {"_id": {"$in": ids}, "email": {"$exists": True, "$ne": ""}},
            {"email": 1, "nom": 1},
        ).to_list(10000)
    elif campagne.get("filtre_famille"):
        clients = await db.clients.find(
            {"famille_code": campagne["filtre_famille"], "email": {"$exists": True, "$ne": ""}},
            {"email": 1, "nom": 1},
        ).to_list(10000)
    else:
        clients = await db.clients.find(
            {"email": {"$exists": True, "$ne": ""}},
            {"email": 1, "nom": 1},
        ).to_list(10000)

    nb = len(clients)
    await db.campagnes_mail.update_one(
        {"_id": ObjectId(cid)},
        {"$set": {
            "statut": "termine",
            "nb_envoyes": nb,
            "nb_erreurs": 0,
            "date_envoi": _now(),
            "destinataires": [{"email": c.get("email"), "nom": c.get("nom")} for c in clients],
        }},
    )
    return {"message": f"Campagne marquée comme envoyée ({nb} destinataires)", "nb_envoyes": nb}


# ─── CAMPAGNES SMS ────────────────────────────────────────────────────────────
# Source : FEN_CampagneSMS.wdw
# Champs WinDev : SAI_Nom_de_la_campagne, CB_Votre_nom, SAI_Contenu_Sms
# Structure : gstCampagneSms.sName, gstCampagneSms.sContent

class CampagneSMSIn(BaseModel):
    nom: str                           # SAI_Nom_de_la_campagne
    expediteur: str = ""               # CB_Votre_nom
    contenu_sms: str                   # SAI_Contenu_Sms
    client_ids: List[str] = []
    filtre_famille: str = ""


@router.get("/api/campagnes-sms")
async def list_campagnes_sms(
    request: Request,
    statut: Optional[str] = None,
    q: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
):
    db = request.app.state.db
    filt: dict = {}
    if statut:
        filt["statut"] = statut
    if q:
        filt["nom"] = {"$regex": q, "$options": "i"}
    total = await db.campagnes_sms.count_documents(filt)
    docs = await db.campagnes_sms.find(filt).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    return {"total": total, "items": [_id(d) for d in docs]}


@router.post("/api/campagnes-sms", status_code=201)
async def create_campagne_sms(body: CampagneSMSIn, request: Request):
    db = request.app.state.db
    if not body.nom:
        raise HTTPException(400, "Le nom de la campagne est obligatoire")
    if not body.expediteur:
        raise HTTPException(400, "L'expéditeur est obligatoire")
    if not body.contenu_sms:
        raise HTTPException(400, "Le contenu SMS est obligatoire")
    doc = body.model_dump()
    doc["statut"] = "brouillon"
    doc["nb_envoyes"] = 0
    doc["nb_erreurs"] = 0
    doc["date_envoi"] = None
    doc["created_at"] = _now()
    res = await db.campagnes_sms.insert_one(doc)
    doc["_id"] = res.inserted_id
    return _id(doc)


@router.get("/api/campagnes-sms/{cid}")
async def get_campagne_sms(cid: str, request: Request):
    db = request.app.state.db
    doc = await db.campagnes_sms.find_one({"_id": ObjectId(cid)})
    if not doc:
        raise HTTPException(404, "Campagne SMS introuvable")
    return _id(doc)


@router.put("/api/campagnes-sms/{cid}")
async def update_campagne_sms(cid: str, body: CampagneSMSIn, request: Request):
    db = request.app.state.db
    existing = await db.campagnes_sms.find_one({"_id": ObjectId(cid)})
    if not existing:
        raise HTTPException(404, "Campagne SMS introuvable")
    if existing.get("statut") not in ("brouillon",):
        raise HTTPException(409, "Impossible de modifier une campagne déjà envoyée")
    upd = body.model_dump()
    upd["updated_at"] = _now()
    await db.campagnes_sms.update_one({"_id": ObjectId(cid)}, {"$set": upd})
    doc = await db.campagnes_sms.find_one({"_id": ObjectId(cid)})
    return _id(doc)


@router.delete("/api/campagnes-sms/{cid}", status_code=204)
async def delete_campagne_sms(cid: str, request: Request):
    db = request.app.state.db
    existing = await db.campagnes_sms.find_one({"_id": ObjectId(cid)})
    if not existing:
        raise HTTPException(404, "Campagne SMS introuvable")
    if existing.get("statut") not in ("brouillon", "erreur"):
        raise HTTPException(409, "Impossible de supprimer une campagne terminée")
    await db.campagnes_sms.delete_one({"_id": ObjectId(cid)})


@router.post("/api/campagnes-sms/{cid}/envoyer")
async def envoyer_campagne_sms(cid: str, request: Request):
    """Marque la campagne SMS comme envoyée. Brancher un opérateur SMS réel ici."""
    db = request.app.state.db
    campagne = await db.campagnes_sms.find_one({"_id": ObjectId(cid)})
    if not campagne:
        raise HTTPException(404, "Campagne SMS introuvable")
    if campagne.get("statut") not in ("brouillon", "erreur"):
        raise HTTPException(409, "Campagne déjà envoyée")

    if campagne.get("client_ids"):
        ids = [ObjectId(x) for x in campagne["client_ids"]]
        clients = await db.clients.find(
            {"_id": {"$in": ids}, "telephone": {"$exists": True, "$ne": ""}},
            {"telephone": 1, "nom": 1},
        ).to_list(10000)
    elif campagne.get("filtre_famille"):
        clients = await db.clients.find(
            {"famille_code": campagne["filtre_famille"], "telephone": {"$exists": True, "$ne": ""}},
            {"telephone": 1, "nom": 1},
        ).to_list(10000)
    else:
        clients = await db.clients.find(
            {"telephone": {"$exists": True, "$ne": ""}},
            {"telephone": 1, "nom": 1},
        ).to_list(10000)

    nb = len(clients)
    await db.campagnes_sms.update_one(
        {"_id": ObjectId(cid)},
        {"$set": {
            "statut": "termine",
            "nb_envoyes": nb,
            "nb_erreurs": 0,
            "date_envoi": _now(),
        }},
    )
    return {"message": f"Campagne SMS marquée comme envoyée ({nb} destinataires)", "nb_envoyes": nb}


# ─── PROGRAMME DE FIDÉLITÉ ────────────────────────────────────────────────────
# Source : cFidelite.wdc, FEN_GESTION_FIDELITE.wdw, CP_GRC.wdg
# Table FIDELITE : 4 tranches CA (moFI_CA_Tranche1..4) + 4 tranches Points
# Types : cst_Passage, cst_CA, cst_Point
# Récompenses : RemiseCadeau, ArticleCadeau, ChequeCadeau

class FideliteConfigIn(BaseModel):
    actif: bool = True
    # Période de validité des cumuls
    nb_jours_ca: int = 365             # FI_CASurXjours
    nb_jours_points: int = 365         # FI_PointSurXjours
    nb_jours_passage: int = 365        # FI_PassageSurXjours
    # Tranches CA
    tranche_ca_1: float = 100.0        # moFI_CA_Tranche1
    tranche_ca_2: float = 250.0
    tranche_ca_3: float = 500.0
    tranche_ca_4: float = 1000.0
    # Tranches Points
    tranche_pt_1: float = 50.0
    tranche_pt_2: float = 100.0
    tranche_pt_3: float = 200.0
    tranche_pt_4: float = 500.0
    # Nombre de passages requis
    nb_passages: int = 10              # FI_NombrePassage
    # Récompenses
    recompense_remise: bool = True     # bFI_RecompenseRemise
    palier_remise: float = 10.0        # moFI_PallierRemise (€ de remise)
    recompense_cadeau: bool = False    # bFI_Recompensecadeau
    liste_cadeaux: str = ""            # sFI_ListeCadeaux (codes articles séparés RC)
    recompense_cheque_cadeau: bool = False
    # Options
    demande_vente: bool = True         # bFI_DemandeVente
    pas_fidelite_si_remise: bool = False
    # Période désactivée
    periode_debut_desactivee: str = ""
    periode_fin_desactivee: str = ""


@router.get("/api/fidelite/config")
async def get_fidelite_config(request: Request):
    db = request.app.state.db
    doc = await db.fidelite_config.find_one({"_id": "global"})
    if not doc:
        return FideliteConfigIn().model_dump()
    doc.pop("_id", None)
    return doc


@router.put("/api/fidelite/config")
async def update_fidelite_config(body: FideliteConfigIn, request: Request):
    db = request.app.state.db
    data = body.model_dump()
    data["updated_at"] = _now()
    await db.fidelite_config.update_one(
        {"_id": "global"}, {"$set": data}, upsert=True
    )
    return data


@router.get("/api/fidelite/clients/{client_id}")
async def get_fidelite_client(client_id: str, request: Request):
    """
    Info fidélité d'un client (GRC_CLIENT dans WinDev).
    Retourne : type_calcul, nb_points, ca_fidelite, nb_passage, date_demarrage, date_fin,
               seuil_prochaine_recompense.
    """
    db = request.app.state.db
    client = await db.clients.find_one({"_id": ObjectId(client_id)})
    if not client:
        raise HTTPException(404, "Client introuvable")
    fidelite = await db.grc_fidelite_clients.find_one({"client_id": client_id})
    config_doc = await db.fidelite_config.find_one({"_id": "global"})
    config = FideliteConfigIn(**(config_doc or {})).model_dump() if config_doc else FideliteConfigIn().model_dump()

    if not fidelite:
        return {
            "client_id": client_id,
            "client_nom": client.get("nom", ""),
            "actif": False,
            "type_calcul": "CA",         # cst_CA
            "nb_points": 0.0,
            "ca_fidelite": 0.0,
            "nb_passage": 0,
            "date_demarrage": "",
            "date_fin": "",
            "config": config,
        }
    fidelite.pop("_id", None)
    fidelite["client_nom"] = client.get("nom", "")
    fidelite["config"] = config
    return fidelite


@router.post("/api/fidelite/clients/{client_id}/credit")
async def crediter_fidelite(
    client_id: str,
    request: Request,
    type_calcul: str = "CA",
    valeur: float = 0.0,
    motif: str = "",
):
    """Crédite des points/CA/passages sur la fidélité d'un client."""
    db = request.app.state.db
    client = await db.clients.find_one({"_id": ObjectId(client_id)})
    if not client:
        raise HTTPException(404, "Client introuvable")

    fidelite = await db.grc_fidelite_clients.find_one({"client_id": client_id})
    now_str = _now().strftime("%Y-%m-%d")

    if not fidelite:
        fidelite = {
            "client_id": client_id,
            "actif": True,
            "type_calcul": type_calcul,
            "nb_points": 0.0,
            "ca_fidelite": 0.0,
            "nb_passage": 0,
            "date_demarrage": now_str,
            "date_fin": "",
        }

    if type_calcul == "Point":
        fidelite["nb_points"] = fidelite.get("nb_points", 0.0) + valeur
    elif type_calcul == "CA":
        fidelite["ca_fidelite"] = fidelite.get("ca_fidelite", 0.0) + valeur
    elif type_calcul == "Passage":
        fidelite["nb_passage"] = fidelite.get("nb_passage", 0) + 1

    fidelite["type_calcul"] = type_calcul
    fidelite["updated_at"] = _now()

    await db.grc_fidelite_clients.update_one(
        {"client_id": client_id}, {"$set": fidelite}, upsert=True
    )

    # Historique
    await db.grc_fidelite_historique.insert_one({
        "client_id": client_id,
        "type_calcul": type_calcul,
        "valeur": valeur,
        "motif": motif,
        "date": now_str,
        "created_at": _now(),
    })

    fidelite.pop("_id", None)
    return fidelite


@router.post("/api/fidelite/clients/{client_id}/reset")
async def reset_fidelite(client_id: str, request: Request, motif: str = "Récompense accordée"):
    """Réinitialise les compteurs de fidélité après attribution d'une récompense."""
    db = request.app.state.db
    client = await db.clients.find_one({"_id": ObjectId(client_id)})
    if not client:
        raise HTTPException(404, "Client introuvable")
    await db.grc_fidelite_clients.update_one(
        {"client_id": client_id},
        {"$set": {
            "nb_points": 0.0,
            "ca_fidelite": 0.0,
            "nb_passage": 0,
            "date_demarrage": _now().strftime("%Y-%m-%d"),
            "updated_at": _now(),
        }},
        upsert=True,
    )
    await db.grc_fidelite_historique.insert_one({
        "client_id": client_id,
        "type_calcul": "RESET",
        "valeur": 0,
        "motif": motif,
        "date": _now().strftime("%Y-%m-%d"),
        "created_at": _now(),
    })
    return {"message": "Fidélité réinitialisée"}


@router.get("/api/fidelite/historique/{client_id}")
async def historique_fidelite(client_id: str, request: Request):
    """Historique des opérations de fidélité — miroir FEN_HISTO_FIDELITE.wdw"""
    db = request.app.state.db
    docs = await db.grc_fidelite_historique.find({"client_id": client_id}).sort("created_at", -1).to_list(200)
    return [_id(d) for d in docs]


@router.get("/api/fidelite/classement")
async def classement_fidelite(request: Request, limit: int = 20):
    """Top clients par fidélité — miroir FEN_LISTE_OPERATIONS_FIDELITE.WDW"""
    db = request.app.state.db
    docs = await db.grc_fidelite_clients.find({"actif": True}).sort("ca_fidelite", -1).limit(limit).to_list(limit)
    result = []
    for d in docs:
        cid = d.get("client_id", "")
        client = await db.clients.find_one({"_id": ObjectId(cid)}, {"nom": 1, "email": 1}) if cid else None
        d.pop("_id", None)
        d["client_nom"] = client.get("nom", "") if client else ""
        result.append(d)
    return result


# ─── CARTES CADEAUX ───────────────────────────────────────────────────────────
# Source : cCarteCadeau.wdc, FEN_CarteCadeau.wdw
# Champs HFSQL : Numcarte, MontantCarte, DateDebutValidite, DateFinValidite (+3 ans),
#                DateHeureSoldee, CarteBloque, CarteValide, CC_DONATEUR, FK_CC_CODECLIENT,
#                CC_MESSAGE, NbEdition, CodeBarreCarte, FactureOrigine, FK_CC_NUM_COMMANDE

_CARTE_SEQ_RE = re.compile(r"CC-(\d+)")


async def _gen_num_carte(db) -> str:
    """
    Miroir de pg_GenereNumeroCarteCadeau() dans WinDev.
    Format : CC-XXXXXX (6 chiffres, séquentiel global)
    """
    last = await db.cartes_cadeaux.find_one({}, sort=[("num_carte", -1)])
    n = 1
    if last:
        m = _CARTE_SEQ_RE.match(last.get("num_carte", ""))
        if m:
            n = int(m.group(1)) + 1
    return f"CC-{n:06d}"


class CarteCadeauIn(BaseModel):
    montant: float
    donateur: str = ""                  # CC_DONATEUR
    code_client: str = ""               # FK_CC_CODECLIENT
    message: str = ""                   # CC_MESSAGE
    date_debut_validite: str = ""       # DateDebutValidite  (YYYY-MM-DD, vide = aujourd'hui)
    date_fin_validite: str = ""         # DateFinValidite    (vide = +3 ans)
    num_commande: Optional[str] = None  # FK_CC_NUM_COMMANDE
    num_facture: Optional[str] = None   # FactureOrigine


@router.get("/api/cartes-cadeaux")
async def list_cartes_cadeaux(
    request: Request,
    statut: Optional[str] = None,   # valide | soldee | bloquee
    q: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
):
    db = request.app.state.db
    filt: dict = {}
    if statut == "valide":
        filt["carte_valide"] = True
        filt["carte_bloque"] = False
        filt["soldee"] = False
    elif statut == "soldee":
        filt["soldee"] = True
    elif statut == "bloquee":
        filt["carte_bloque"] = True
    if q:
        filt["$or"] = [
            {"num_carte": {"$regex": q, "$options": "i"}},
            {"donateur": {"$regex": q, "$options": "i"}},
        ]
    total = await db.cartes_cadeaux.count_documents(filt)
    docs = await db.cartes_cadeaux.find(filt).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    return {"total": total, "items": [_id(d) for d in docs]}


@router.post("/api/cartes-cadeaux", status_code=201)
async def create_carte_cadeau(body: CarteCadeauIn, request: Request):
    db = request.app.state.db
    if body.montant <= 0:
        raise HTTPException(400, "Le montant doit être positif")

    today = _now()
    debut = body.date_debut_validite or today.strftime("%Y-%m-%d")
    if not body.date_fin_validite:
        # Validité 3 ans par défaut — miroir de cCarteCadeau._pl_Sauve()
        fin = today.replace(year=today.year + 3).strftime("%Y-%m-%d")
    else:
        fin = body.date_fin_validite

    num_carte = await _gen_num_carte(db)

    doc = {
        "num_carte": num_carte,
        "montant": body.montant,
        "montant_utilise": 0.0,
        "donateur": body.donateur,
        "code_client": body.code_client,
        "message": body.message,
        "date_debut_validite": debut,
        "date_fin_validite": fin,
        "carte_valide": True,
        "carte_bloque": False,
        "soldee": False,
        "date_soldee": None,
        "nb_edition": 0,
        "num_commande": body.num_commande,
        "num_facture": body.num_facture,
        "utilisations": [],             # cCarteCadeauDetail
        "created_at": today,
    }
    res = await db.cartes_cadeaux.insert_one(doc)
    doc["_id"] = res.inserted_id
    return _id(doc)


@router.get("/api/cartes-cadeaux/{num_carte}")
async def get_carte_cadeau(num_carte: str, request: Request):
    db = request.app.state.db
    doc = await db.cartes_cadeaux.find_one({"num_carte": num_carte})
    if not doc:
        raise HTTPException(404, "Carte cadeau introuvable")
    return _id(doc)


@router.put("/api/cartes-cadeaux/{num_carte}")
async def update_carte_cadeau(num_carte: str, body: CarteCadeauIn, request: Request):
    db = request.app.state.db
    existing = await db.cartes_cadeaux.find_one({"num_carte": num_carte})
    if not existing:
        raise HTTPException(404, "Carte cadeau introuvable")
    if existing.get("soldee"):
        raise HTTPException(409, "Impossible de modifier une carte soldée")
    upd = {
        "montant": body.montant,
        "donateur": body.donateur,
        "code_client": body.code_client,
        "message": body.message,
        "date_debut_validite": body.date_debut_validite or existing["date_debut_validite"],
        "date_fin_validite": body.date_fin_validite or existing["date_fin_validite"],
        "updated_at": _now(),
    }
    await db.cartes_cadeaux.update_one({"num_carte": num_carte}, {"$set": upd})
    doc = await db.cartes_cadeaux.find_one({"num_carte": num_carte})
    return _id(doc)


@router.patch("/api/cartes-cadeaux/{num_carte}/bloquer")
async def bloquer_carte(num_carte: str, request: Request):
    """Bloque / débloque une carte cadeau."""
    db = request.app.state.db
    doc = await db.cartes_cadeaux.find_one({"num_carte": num_carte})
    if not doc:
        raise HTTPException(404, "Carte cadeau introuvable")
    if doc.get("soldee"):
        raise HTTPException(409, "Carte déjà soldée")
    nouveau_statut = not doc.get("carte_bloque", False)
    await db.cartes_cadeaux.update_one(
        {"num_carte": num_carte},
        {"$set": {"carte_bloque": nouveau_statut, "updated_at": _now()}},
    )
    return {"num_carte": num_carte, "carte_bloque": nouveau_statut}


class UtilisationIn(BaseModel):
    montant_utilise: float
    motif: str = ""
    num_facture: Optional[str] = None


@router.post("/api/cartes-cadeaux/{num_carte}/utiliser")
async def utiliser_carte_cadeau(num_carte: str, body: UtilisationIn, request: Request):
    """
    Enregistre une utilisation partielle ou totale de la carte cadeau.
    Miroir de FEN_PAIEMENT_CARTE_CADEAU.wdw.
    """
    db = request.app.state.db
    doc = await db.cartes_cadeaux.find_one({"num_carte": num_carte})
    if not doc:
        raise HTTPException(404, "Carte cadeau introuvable")
    if not doc.get("carte_valide"):
        raise HTTPException(409, "Carte non valide")
    if doc.get("carte_bloque"):
        raise HTTPException(409, "Carte bloquée")
    if doc.get("soldee"):
        raise HTTPException(409, "Carte déjà soldée")

    solde = doc["montant"] - doc.get("montant_utilise", 0.0)
    if body.montant_utilise > solde:
        raise HTTPException(400, f"Montant supérieur au solde disponible ({solde:.2f} €)")

    nouveau_utilise = doc.get("montant_utilise", 0.0) + body.montant_utilise
    soldee = (nouveau_utilise >= doc["montant"])

    utilisation = {
        "montant": body.montant_utilise,
        "motif": body.motif,
        "num_facture": body.num_facture,
        "date": _now().strftime("%Y-%m-%d"),
        "created_at": _now(),
    }

    upd = {
        "montant_utilise": nouveau_utilise,
        "soldee": soldee,
        "date_soldee": _now() if soldee else None,
        "updated_at": _now(),
    }
    await db.cartes_cadeaux.update_one(
        {"num_carte": num_carte},
        {"$set": upd, "$push": {"utilisations": utilisation}},
    )
    doc = await db.cartes_cadeaux.find_one({"num_carte": num_carte})
    return _id(doc)


@router.delete("/api/cartes-cadeaux/{num_carte}", status_code=204)
async def delete_carte_cadeau(num_carte: str, request: Request):
    db = request.app.state.db
    doc = await db.cartes_cadeaux.find_one({"num_carte": num_carte})
    if not doc:
        raise HTTPException(404, "Carte cadeau introuvable")
    if doc.get("soldee"):
        raise HTTPException(409, "Impossible de supprimer une carte soldée")
    await db.cartes_cadeaux.delete_one({"num_carte": num_carte})


# ─── TYPES D'INTERVENTION ────────────────────────────────────────────────────
# Source : LISTE_GRC_TYPE_INTERVENTION.WDW
# Champs : libelle (COL_Libelle), verrouille (COL_Verrouille)

class TypeInterventionIn(BaseModel):
    libelle: str
    verrouille: bool = False


@router.get("/api/grc/types-intervention")
async def list_types_intervention(request: Request, q: Optional[str] = None):
    db = request.app.state.db
    filt: dict = {}
    if q:
        filt["libelle"] = {"$regex": q, "$options": "i"}
    docs = await db.grc_types_intervention.find(filt).sort("libelle", 1).to_list(200)
    return [_id(d) for d in docs]


@router.post("/api/grc/types-intervention", status_code=201)
async def create_type_intervention(body: TypeInterventionIn, request: Request):
    db = request.app.state.db
    doc = body.model_dump()
    doc["created_at"] = _now()
    res = await db.grc_types_intervention.insert_one(doc)
    doc["_id"] = res.inserted_id
    return _id(doc)


@router.put("/api/grc/types-intervention/{tid}")
async def update_type_intervention(tid: str, body: TypeInterventionIn, request: Request):
    db = request.app.state.db
    existing = await db.grc_types_intervention.find_one({"_id": ObjectId(tid)})
    if not existing:
        raise HTTPException(404, "Type d'intervention introuvable")
    if existing.get("verrouille"):
        raise HTTPException(409, "Ce type d'intervention est verrouillé")
    upd = body.model_dump()
    upd["updated_at"] = _now()
    await db.grc_types_intervention.update_one({"_id": ObjectId(tid)}, {"$set": upd})
    doc = await db.grc_types_intervention.find_one({"_id": ObjectId(tid)})
    return _id(doc)


@router.delete("/api/grc/types-intervention/{tid}", status_code=204)
async def delete_type_intervention(tid: str, request: Request):
    db = request.app.state.db
    existing = await db.grc_types_intervention.find_one({"_id": ObjectId(tid)})
    if not existing:
        raise HTTPException(404, "Type d'intervention introuvable")
    if existing.get("verrouille"):
        raise HTTPException(409, "Ce type d'intervention est verrouillé (COL_Verrouille)")
    await db.grc_types_intervention.delete_one({"_id": ObjectId(tid)})


# ─── UTILISATEURS GRC ────────────────────────────────────────────────────────
# Source : LISTE_GRC_UTILISATEURS.WDW, FICHE_GRC_UTILISATEUR.WDW
# Colonnes : COL_NomComplet, COL_NOM, COL_Vendeur, COL_Intervenant, COL_Administrateur, COL_Code

class UtilisateurGRCIn(BaseModel):
    code: str                        # COL_Code
    nom_complet: str                 # COL_NomComplet
    nom: str = ""                    # COL_NOM
    vendeur: bool = False            # COL_Vendeur
    intervenant: bool = True         # COL_Intervenant
    administrateur: bool = False     # COL_Administrateur
    actif: bool = True


@router.get("/api/grc/utilisateurs")
async def list_utilisateurs_grc(
    request: Request,
    q: Optional[str] = None,
    intervenant: Optional[bool] = None,
):
    db = request.app.state.db
    filt: dict = {}
    if q:
        filt["$or"] = [
            {"nom_complet": {"$regex": q, "$options": "i"}},
            {"code": {"$regex": q, "$options": "i"}},
        ]
    if intervenant is not None:
        filt["intervenant"] = intervenant
    docs = await db.grc_utilisateurs.find(filt).sort("nom_complet", 1).to_list(500)
    return [_id(d) for d in docs]


@router.post("/api/grc/utilisateurs", status_code=201)
async def create_utilisateur_grc(body: UtilisateurGRCIn, request: Request):
    db = request.app.state.db
    body.code = body.code.upper()
    existing = await db.grc_utilisateurs.find_one({"code": body.code})
    if existing:
        raise HTTPException(409, f"Code utilisateur GRC '{body.code}' déjà utilisé")
    doc = body.model_dump()
    doc["created_at"] = _now()
    res = await db.grc_utilisateurs.insert_one(doc)
    doc["_id"] = res.inserted_id
    return _id(doc)


@router.put("/api/grc/utilisateurs/{code}")
async def update_utilisateur_grc(code: str, body: UtilisateurGRCIn, request: Request):
    db = request.app.state.db
    existing = await db.grc_utilisateurs.find_one({"code": code.upper()})
    if not existing:
        raise HTTPException(404, "Utilisateur GRC introuvable")
    upd = body.model_dump()
    upd["code"] = code.upper()
    upd["updated_at"] = _now()
    await db.grc_utilisateurs.update_one({"code": code.upper()}, {"$set": upd})
    doc = await db.grc_utilisateurs.find_one({"code": code.upper()})
    return _id(doc)


@router.delete("/api/grc/utilisateurs/{code}", status_code=204)
async def delete_utilisateur_grc(code: str, request: Request):
    db = request.app.state.db
    existing = await db.grc_utilisateurs.find_one({"code": code.upper()})
    if not existing:
        raise HTTPException(404, "Utilisateur GRC introuvable")
    await db.grc_utilisateurs.delete_one({"code": code.upper()})


# ─── ALERTES GRC ─────────────────────────────────────────────────────────────
# Sources : FICHE_GRC_ALERTE.WDW, LISTE_GRC_ALERTES.WDW, FI_GRC_TDB_ALERTE.wdw
# Statuts : en_attente | traite | repoussee
# Priorités : niv1 … niv5
# Multi-clients : TB_ClientsAssocies (COL_Code, COL_Nom, COL_ID)

class AlerteIn(BaseModel):
    titre: str                           # SAI_AlerteTitre
    descriptif: str = ""                 # SAI_AlerteDescriptif
    date_alerte: str = ""                # SAI_AlerteDate  (YYYY-MM-DD)
    heure_alerte: str = ""               # SAI_AlerteHeure (HH:MM)
    priorite: str = "niv3"              # CB_AlertePriorite : niv1 … niv5
    intervenant1: str = ""              # CB_AlerteIntervenant1
    intervenant2: str = ""              # CB_AlerteIntervenant2 / TB_Intervenants2
    client_ids: List[str] = []          # TB_ClientsAssocies — multi-clients
    archivee: bool = False              # INT_FiltreInclureAlerteArchivee


@router.get("/api/grc/alertes")
async def list_alertes(
    request: Request,
    statut: Optional[str] = None,
    priorite: Optional[str] = None,
    client_id: Optional[str] = None,
    archivee: Optional[bool] = None,
    q: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
):
    db = request.app.state.db
    filt: dict = {}
    if statut:
        filt["statut"] = statut
    if priorite:
        filt["priorite"] = priorite
    if client_id:
        filt["client_ids"] = client_id
    if archivee is not None:
        filt["archivee"] = archivee
    else:
        # Par défaut : non archivées seulement (INT_FiltreInclureAlerteNonArchivee)
        filt["archivee"] = False
    if q:
        filt["$or"] = [
            {"titre": {"$regex": q, "$options": "i"}},
            {"descriptif": {"$regex": q, "$options": "i"}},
        ]
    total = await db.grc_alertes.count_documents(filt)
    docs = (
        await db.grc_alertes.find(filt)
        .sort([("priorite", 1), ("date_alerte", 1)])
        .skip(skip)
        .limit(limit)
        .to_list(limit)
    )
    return {"total": total, "items": [_id(d) for d in docs]}


@router.post("/api/grc/alertes", status_code=201)
async def create_alerte(body: AlerteIn, request: Request):
    db = request.app.state.db
    doc = body.model_dump()
    if not doc["date_alerte"]:
        doc["date_alerte"] = _now().strftime("%Y-%m-%d")
    doc["statut"] = "en_attente"
    doc["date_traitement"] = None
    doc["intervenant_traitement"] = ""
    doc["created_at"] = _now()
    res = await db.grc_alertes.insert_one(doc)
    doc["_id"] = res.inserted_id
    return _id(doc)


@router.get("/api/grc/alertes/{aid}")
async def get_alerte(aid: str, request: Request):
    db = request.app.state.db
    doc = await db.grc_alertes.find_one({"_id": ObjectId(aid)})
    if not doc:
        raise HTTPException(404, "Alerte introuvable")
    return _id(doc)


@router.put("/api/grc/alertes/{aid}")
async def update_alerte(aid: str, body: AlerteIn, request: Request):
    db = request.app.state.db
    existing = await db.grc_alertes.find_one({"_id": ObjectId(aid)})
    if not existing:
        raise HTTPException(404, "Alerte introuvable")
    upd = body.model_dump()
    upd["updated_at"] = _now()
    await db.grc_alertes.update_one({"_id": ObjectId(aid)}, {"$set": upd})
    doc = await db.grc_alertes.find_one({"_id": ObjectId(aid)})
    return _id(doc)


@router.post("/api/grc/alertes/{aid}/traiter")
async def traiter_alerte(
    aid: str,
    request: Request,
    intervenant: str = "",
):
    """Marque l'alerte comme traitée — BT_Traiter dans FICHE_GRC_ALERTE.WDW"""
    db = request.app.state.db
    doc = await db.grc_alertes.find_one({"_id": ObjectId(aid)})
    if not doc:
        raise HTTPException(404, "Alerte introuvable")
    if doc.get("statut") == "traite":
        raise HTTPException(409, "Alerte déjà traitée")
    now = _now()
    await db.grc_alertes.update_one(
        {"_id": ObjectId(aid)},
        {"$set": {
            "statut": "traite",
            "date_traitement": now.strftime("%Y-%m-%d"),
            "heure_traitement": now.strftime("%H:%M"),
            "intervenant_traitement": intervenant,
            "updated_at": now,
        }},
    )
    doc = await db.grc_alertes.find_one({"_id": ObjectId(aid)})
    return _id(doc)


@router.post("/api/grc/alertes/{aid}/repousser")
async def repousser_alerte(
    aid: str,
    request: Request,
    nouvelle_date: str = "",
    nouvelle_heure: str = "",
):
    """Repousse l'alerte — BT_Repousser + MENU_Repousser dans FICHE_GRC_ALERTE.WDW"""
    db = request.app.state.db
    doc = await db.grc_alertes.find_one({"_id": ObjectId(aid)})
    if not doc:
        raise HTTPException(404, "Alerte introuvable")
    if doc.get("statut") == "traite":
        raise HTTPException(409, "Impossible de repousser une alerte traitée")
    upd: dict = {"statut": "repoussee", "updated_at": _now()}
    if nouvelle_date:
        upd["date_alerte"] = nouvelle_date
    if nouvelle_heure:
        upd["heure_alerte"] = nouvelle_heure
    await db.grc_alertes.update_one({"_id": ObjectId(aid)}, {"$set": upd})
    doc = await db.grc_alertes.find_one({"_id": ObjectId(aid)})
    return _id(doc)


@router.delete("/api/grc/alertes/{aid}", status_code=204)
async def delete_alerte(aid: str, request: Request):
    db = request.app.state.db
    doc = await db.grc_alertes.find_one({"_id": ObjectId(aid)})
    if not doc:
        raise HTTPException(404, "Alerte introuvable")
    await db.grc_alertes.delete_one({"_id": ObjectId(aid)})


# ─── PUBLIPOSTAGE ─────────────────────────────────────────────────────────────
# Source : FEN_GRC_Publipostage.wdw, FI_GRC_TDB_PUBLIPOSTAGE.wdw
# Simplifié : template texte + liste clients → export CSV destinataires + preview
# (Le publipostage WinDev utilise un template Word — en web on génère CSV + corps mail)

class PublipostageIn(BaseModel):
    titre: str                         # SAI_Titre
    sujet: str = ""                    # SAI_sujet
    corps: str = ""                    # corps du message (remplace TT_WORD)
    cci: str = ""                      # SAI_CCI
    support: str = "MAIL"             # CB_SUPPORT : MAIL | COURRIER | SMS
    type_intervention: str = ""       # CB_EveTypeIntervention
    client_ids: List[str] = []        # TABLE_ListeClient — vide = tous les clients avec email
    filtre_famille: str = ""


@router.get("/api/grc/publipostages")
async def list_publipostages(
    request: Request,
    skip: int = 0,
    limit: int = 50,
):
    db = request.app.state.db
    total = await db.grc_publipostages.count_documents({})
    docs = (
        await db.grc_publipostages.find()
        .sort("created_at", -1)
        .skip(skip)
        .limit(limit)
        .to_list(limit)
    )
    return {"total": total, "items": [_id(d) for d in docs]}


@router.post("/api/grc/publipostages", status_code=201)
async def create_publipostage(body: PublipostageIn, request: Request):
    db = request.app.state.db
    doc = body.model_dump()
    doc["statut"] = "brouillon"
    doc["nb_destinataires"] = 0
    doc["created_at"] = _now()
    res = await db.grc_publipostages.insert_one(doc)
    doc["_id"] = res.inserted_id
    return _id(doc)


@router.post("/api/grc/publipostages/{pid}/envoyer")
async def envoyer_publipostage(pid: str, request: Request):
    """
    Résout la liste des destinataires et crée des événements GRC pour chaque client.
    Miroir de BT_LANCER_MAILING dans FEN_GRC_Publipostage.wdw et FEN_GRC_Historique.wdw.
    """
    db = request.app.state.db
    pub = await db.grc_publipostages.find_one({"_id": ObjectId(pid)})
    if not pub:
        raise HTTPException(404, "Publipostage introuvable")
    if pub.get("statut") not in ("brouillon", "erreur"):
        raise HTTPException(409, "Publipostage déjà lancé")

    # Résolution des destinataires
    if pub.get("client_ids"):
        ids = [ObjectId(x) for x in pub["client_ids"]]
        clients = await db.clients.find(
            {"_id": {"$in": ids}}, {"_id": 1, "nom": 1, "email": 1}
        ).to_list(10000)
    elif pub.get("filtre_famille"):
        clients = await db.clients.find(
            {"famille_code": pub["filtre_famille"]}, {"_id": 1, "nom": 1, "email": 1}
        ).to_list(10000)
    else:
        clients = await db.clients.find({}, {"_id": 1, "nom": 1, "email": 1}).to_list(10000)

    today = _now().strftime("%Y-%m-%d")
    # Créer un événement GRC par client (COL_Eve_ListeEnvoi → référence publipostage)
    evenements = []
    for c in clients:
        cid = str(c["_id"])
        evenements.append({
            "client_id": cid,
            "titre": pub.get("titre", "Publipostage"),
            "description": pub.get("corps", ""),
            "type_event": pub.get("type_intervention", "PUBLIPOSTAGE"),
            "type_intervention_id": "",
            "statut": "mail_transmis" if pub.get("support") == "MAIL" else "termine",
            "priorite": "niv5",
            "moyen_commu": pub.get("support", "MAIL"),
            "date_evenement": today,
            "heure_evenement": _now().strftime("%H:%M"),
            "resolution": "",
            "assigne_a": "",
            "intervenant2": "",
            "publipostage_id": pid,
            "created_at": _now(),
        })
    if evenements:
        await db.grc_evenements.insert_many(evenements)

    nb = len(clients)
    await db.grc_publipostages.update_one(
        {"_id": ObjectId(pid)},
        {"$set": {
            "statut": "envoye",
            "nb_destinataires": nb,
            "date_envoi": today,
            "updated_at": _now(),
        }},
    )
    return {"message": f"Publipostage lancé ({nb} destinataires)", "nb_destinataires": nb}


@router.delete("/api/grc/publipostages/{pid}", status_code=204)
async def delete_publipostage(pid: str, request: Request):
    db = request.app.state.db
    doc = await db.grc_publipostages.find_one({"_id": ObjectId(pid)})
    if not doc:
        raise HTTPException(404, "Publipostage introuvable")
    if doc.get("statut") == "envoye":
        raise HTTPException(409, "Impossible de supprimer un publipostage déjà envoyé")
    await db.grc_publipostages.delete_one({"_id": ObjectId(pid)})
