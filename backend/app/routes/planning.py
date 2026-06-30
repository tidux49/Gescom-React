"""
Module Planning & Tournées de livraison — Phase 14.
Inspiré de :
  FEN_CHAUFFEUR_ET_IMMATRICULATION.wdw → /api/chauffeurs  + /api/vehicules
  FI_TOURNEE.wdw                       → /api/tournees
  FI_PLANNING.wdw                      → /api/planning
  FEN_PREP_PLANNING.wdw                → /api/planning/preparer

Structure WLangage préservée :
  CHAUFFEUR  : Code, Nom, Prenom, Telephone, NumPermis, Actif
  VEHICULE   : Immatriculation, Type, CapaciteKg, Actif
  TOURNEE    : Numero, DateTournee, CodeChauffeur, Immatriculation,
               Statut (brouillon|confirmee|en_cours|livree|annulee),
               BL_Ids[], PoidsTotal, NbBL, Note
  PLANNING   : vue agrégée par date → tournées du jour
"""
from __future__ import annotations

from datetime import UTC, datetime, date, timedelta
from typing import List, Optional

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

router = APIRouter(tags=["planning"])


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


def _today() -> str:
    return datetime.now(UTC).date().isoformat()


async def _next_tournee_num(db) -> str:
    now = datetime.now(UTC)
    prefix = f"TRN-{now.strftime('%Y%m')}-"
    last = await db.tournees.find_one(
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
# Schémas Pydantic
# ─────────────────────────────────────────────────────────────────────────────

class ChauffeurIn(BaseModel):
    code:         str
    nom:          str
    prenom:       str = ""
    telephone:    str = ""
    num_permis:   str = ""
    actif:        bool = True


class VehiculeIn(BaseModel):
    immatriculation: str
    type_vehicule:   str = ""
    capacite_kg:     float = 0.0
    actif:           bool = True


class TourneeIn(BaseModel):
    date_tournee:    str               # YYYY-MM-DD
    chauffeur_code:  str
    immatriculation: str = ""
    bl_ids:          List[str] = []
    note:            str = ""


class TourneeUpdate(BaseModel):
    date_tournee:    Optional[str]   = None
    chauffeur_code:  Optional[str]   = None
    immatriculation: Optional[str]   = None
    bl_ids:          Optional[List[str]] = None
    statut:          Optional[str]   = None
    note:            Optional[str]   = None


class PrepPlanningIn(BaseModel):
    """Miroir FEN_PREP_PLANNING — sélection des BL à affecter à une tournée."""
    date_debut:      str
    date_fin:        str
    chauffeur_code:  str
    immatriculation: str = ""
    bl_ids:          List[str]
    note:            str = ""


# ─────────────────────────────────────────────────────────────────────────────
# CHAUFFEURS — /api/chauffeurs
# Miroir FEN_CHAUFFEUR_ET_IMMATRICULATION.wdw (partie chauffeurs)
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/api/chauffeurs")
async def list_chauffeurs(
    request: Request,
    actif: Optional[bool] = Query(default=None),
    q:     str            = Query(default=""),
):
    """Liste des chauffeurs. Miroir TABLE_CHAUFFEUR de FEN_CHAUFFEUR_ET_IMMATRICULATION."""
    db = request.app.state.db
    filtre: dict = {}
    if actif is not None:
        filtre["actif"] = actif
    if q:
        filtre["$or"] = [
            {"nom":    {"$regex": q, "$options": "i"}},
            {"prenom": {"$regex": q, "$options": "i"}},
            {"code":   {"$regex": q, "$options": "i"}},
        ]
    items = []
    async for doc in db.chauffeurs.find(filtre).sort("nom", 1):
        items.append(_ser(doc))
    return items


@router.post("/api/chauffeurs", status_code=201)
async def create_chauffeur(request: Request, body: ChauffeurIn):
    """Crée un chauffeur. Miroir BT_VALIDER de FEN_CHAUFFEUR_ET_IMMATRICULATION."""
    db = request.app.state.db
    if await db.chauffeurs.find_one({"code": body.code}):
        raise HTTPException(409, f"Code chauffeur '{body.code}' déjà utilisé")
    now = datetime.now(UTC).isoformat()
    doc = {**body.model_dump(), "created_at": now, "updated_at": now}
    res = await db.chauffeurs.insert_one(doc)
    created = await db.chauffeurs.find_one({"_id": res.inserted_id})
    return _ser(created)


@router.get("/api/chauffeurs/{code}")
async def get_chauffeur(request: Request, code: str):
    db = request.app.state.db
    doc = await db.chauffeurs.find_one({"code": code})
    if not doc:
        raise HTTPException(404, "Chauffeur introuvable")
    return _ser(doc)


@router.put("/api/chauffeurs/{code}")
async def update_chauffeur(request: Request, code: str, body: ChauffeurIn):
    db = request.app.state.db
    doc = await db.chauffeurs.find_one({"code": code})
    if not doc:
        raise HTTPException(404, "Chauffeur introuvable")
    now = datetime.now(UTC).isoformat()
    upd = {**body.model_dump(), "updated_at": now}
    await db.chauffeurs.update_one({"code": code}, {"$set": upd})
    updated = await db.chauffeurs.find_one({"code": code})
    return _ser(updated)


@router.delete("/api/chauffeurs/{code}", status_code=204)
async def delete_chauffeur(request: Request, code: str):
    db = request.app.state.db
    # Vérifie qu'aucune tournée active n'utilise ce chauffeur
    active = await db.tournees.find_one({
        "chauffeur_code": code,
        "statut": {"$in": ["confirmee", "en_cours"]},
    })
    if active:
        raise HTTPException(409, "Chauffeur affecté à une tournée active — suppression impossible")
    res = await db.chauffeurs.delete_one({"code": code})
    if res.deleted_count == 0:
        raise HTTPException(404, "Chauffeur introuvable")


# ─────────────────────────────────────────────────────────────────────────────
# VÉHICULES — /api/vehicules
# Miroir FEN_CHAUFFEUR_ET_IMMATRICULATION.wdw (partie immatriculations)
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/api/vehicules")
async def list_vehicules(
    request: Request,
    actif: Optional[bool] = Query(default=None),
):
    """Liste des véhicules (immatriculations). Miroir TABLE_VEHICULE."""
    db = request.app.state.db
    filtre: dict = {}
    if actif is not None:
        filtre["actif"] = actif
    items = []
    async for doc in db.vehicules.find(filtre).sort("immatriculation", 1):
        items.append(_ser(doc))
    return items


@router.post("/api/vehicules", status_code=201)
async def create_vehicule(request: Request, body: VehiculeIn):
    db = request.app.state.db
    if await db.vehicules.find_one({"immatriculation": body.immatriculation}):
        raise HTTPException(409, f"Immatriculation '{body.immatriculation}' déjà enregistrée")
    now = datetime.now(UTC).isoformat()
    doc = {**body.model_dump(), "created_at": now, "updated_at": now}
    res = await db.vehicules.insert_one(doc)
    created = await db.vehicules.find_one({"_id": res.inserted_id})
    return _ser(created)


@router.put("/api/vehicules/{immat}")
async def update_vehicule(request: Request, immat: str, body: VehiculeIn):
    db = request.app.state.db
    if not await db.vehicules.find_one({"immatriculation": immat}):
        raise HTTPException(404, "Véhicule introuvable")
    now = datetime.now(UTC).isoformat()
    await db.vehicules.update_one(
        {"immatriculation": immat},
        {"$set": {**body.model_dump(), "updated_at": now}},
    )
    updated = await db.vehicules.find_one({"immatriculation": immat})
    return _ser(updated)


@router.delete("/api/vehicules/{immat}", status_code=204)
async def delete_vehicule(request: Request, immat: str):
    db = request.app.state.db
    active = await db.tournees.find_one({
        "immatriculation": immat,
        "statut": {"$in": ["confirmee", "en_cours"]},
    })
    if active:
        raise HTTPException(409, "Véhicule affecté à une tournée active")
    res = await db.vehicules.delete_one({"immatriculation": immat})
    if res.deleted_count == 0:
        raise HTTPException(404, "Véhicule introuvable")


# ─────────────────────────────────────────────────────────────────────────────
# TOURNÉES — /api/tournees
# Miroir FI_TOURNEE.wdw
# ─────────────────────────────────────────────────────────────────────────────

async def _enrich_tournee(db, doc: dict) -> dict:
    """Enrichit une tournée avec les infos des BL associés."""
    bl_ids = doc.get("bl_ids", [])
    bls = []
    poids_total = 0.0
    for bid in bl_ids:
        try:
            bl = await db.bons_livraison.find_one({"_id": _oid(bid)})
            if bl:
                poids = float(bl.get("poids_total", 0) or 0)
                poids_total += poids
                bls.append({
                    "id":        bid,
                    "reference": bl.get("reference", ""),
                    "client_nom": bl.get("client_nom", ""),
                    "adresse":   bl.get("adresse_livraison", {}).get("ville", "") if bl.get("adresse_livraison") else "",
                    "poids":     poids,
                    "statut":    bl.get("statut", ""),
                })
        except Exception:
            pass
    doc["bls"]         = bls
    doc["nb_bls"]      = len(bl_ids)
    doc["poids_total"] = round(poids_total, 2)
    return doc


@router.get("/api/tournees")
async def list_tournees(
    request:     Request,
    date_debut:  str  = Query(default=""),
    date_fin:    str  = Query(default=""),
    chauffeur:   str  = Query(default=""),
    statut:      str  = Query(default=""),
    skip:        int  = Query(default=0, ge=0),
    limit:       int  = Query(default=50, ge=1, le=200),
):
    """
    Liste des tournées. Miroir TABLE_TOURNEE de FI_TOURNEE.wdw.
    COL_NUMERO, COL_DATE, COL_CHAUFFEUR, COL_VEHICULE, COL_STATUT, COL_NB_BL
    """
    db = request.app.state.db
    filtre: dict = {}
    if date_debut:
        filtre.setdefault("date_tournee", {})["$gte"] = date_debut
    if date_fin:
        filtre.setdefault("date_tournee", {})["$lte"] = date_fin
    if chauffeur:
        filtre["chauffeur_code"] = chauffeur
    if statut:
        filtre["statut"] = statut

    total = await db.tournees.count_documents(filtre)
    items = []
    async for doc in db.tournees.find(filtre).sort("date_tournee", -1).skip(skip).limit(limit):
        d = _ser(doc)
        d["nb_bls"] = len(d.get("bl_ids", []))
        items.append(d)
    return {"total": total, "items": items}


@router.post("/api/tournees", status_code=201)
async def create_tournee(request: Request, body: TourneeIn):
    """
    Crée une tournée. Miroir BT_VALIDER de FI_TOURNEE.wdw.
    Validation : chauffeur doit exister, date obligatoire.
    """
    db = request.app.state.db

    if not body.date_tournee:
        raise HTTPException(400, "La date de tournée est obligatoire")
    try:
        datetime.fromisoformat(body.date_tournee)
    except ValueError:
        raise HTTPException(400, "Format de date invalide (YYYY-MM-DD)")

    if not await db.chauffeurs.find_one({"code": body.chauffeur_code}):
        raise HTTPException(404, f"Chauffeur '{body.chauffeur_code}' introuvable")

    numero = await _next_tournee_num(db)
    now    = datetime.now(UTC).isoformat()
    doc    = {
        "numero":          numero,
        "date_tournee":    body.date_tournee,
        "chauffeur_code":  body.chauffeur_code,
        "immatriculation": body.immatriculation,
        "bl_ids":          body.bl_ids,
        "statut":          "brouillon",
        "note":            body.note,
        "created_at":      now,
        "updated_at":      now,
    }
    res = await db.tournees.insert_one(doc)
    created = await db.tournees.find_one({"_id": res.inserted_id})
    return _ser(await _enrich_tournee(db, created))


@router.get("/api/tournees/{tournee_id}")
async def get_tournee(request: Request, tournee_id: str):
    """Détail d'une tournée avec ses BL. Miroir FEN détail FI_TOURNEE."""
    db  = request.app.state.db
    doc = await db.tournees.find_one({"_id": _oid(tournee_id)})
    if not doc:
        raise HTTPException(404, "Tournée introuvable")
    return _ser(await _enrich_tournee(db, doc))


@router.patch("/api/tournees/{tournee_id}")
async def update_tournee(request: Request, tournee_id: str, body: TourneeUpdate):
    """Mise à jour partielle d'une tournée (statut, BL, chauffeur…)."""
    db  = request.app.state.db
    doc = await db.tournees.find_one({"_id": _oid(tournee_id)})
    if not doc:
        raise HTTPException(404, "Tournée introuvable")
    if doc.get("statut") == "livree":
        raise HTTPException(409, "Tournée livrée — modification impossible")

    upd: dict = {"updated_at": datetime.now(UTC).isoformat()}
    for field, val in body.model_dump(exclude_none=True).items():
        upd[field] = val

    # Validation chauffeur si modifié
    if "chauffeur_code" in upd:
        if not await db.chauffeurs.find_one({"code": upd["chauffeur_code"]}):
            raise HTTPException(404, f"Chauffeur '{upd['chauffeur_code']}' introuvable")

    await db.tournees.update_one({"_id": _oid(tournee_id)}, {"$set": upd})
    updated = await db.tournees.find_one({"_id": _oid(tournee_id)})
    return _ser(await _enrich_tournee(db, updated))


@router.delete("/api/tournees/{tournee_id}", status_code=204)
async def delete_tournee(request: Request, tournee_id: str):
    """Suppression d'une tournée (brouillon uniquement)."""
    db  = request.app.state.db
    doc = await db.tournees.find_one({"_id": _oid(tournee_id)})
    if not doc:
        raise HTTPException(404, "Tournée introuvable")
    if doc.get("statut") not in ("brouillon", "annulee"):
        raise HTTPException(409, "Seules les tournées en brouillon ou annulées peuvent être supprimées")
    await db.tournees.delete_one({"_id": _oid(tournee_id)})


# ─────────────────────────────────────────────────────────────────────────────
# PLANNING — /api/planning
# Miroir FI_PLANNING.wdw — vue calendrier
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/api/planning")
async def get_planning(
    request:    Request,
    date_debut: str = Query(default=""),
    date_fin:   str = Query(default=""),
):
    """
    Vue planning (calendrier des livraisons).
    Miroir de FI_PLANNING.wdw — agrège les tournées par date.
    Retourne une entrée par date avec la liste des tournées du jour.

    Par défaut : semaine courante (lundi→dimanche).
    """
    db = request.app.state.db

    if not date_debut:
        today = datetime.now(UTC).date()
        # Début de semaine (lundi)
        date_debut = (today - timedelta(days=today.weekday())).isoformat()
    if not date_fin:
        debut = date.fromisoformat(date_debut)
        date_fin = (debut + timedelta(days=6)).isoformat()

    filtre = {
        "date_tournee": {"$gte": date_debut, "$lte": date_fin},
    }

    # Groupement par date
    jours: dict = {}
    async for doc in db.tournees.find(filtre).sort("date_tournee", 1):
        d = doc["date_tournee"]
        if d not in jours:
            jours[d] = {"date": d, "tournees": [], "nb_bls": 0, "nb_tournees": 0}
        nb = len(doc.get("bl_ids", []))
        jours[d]["tournees"].append({
            "id":              str(doc["_id"]),
            "numero":          doc.get("numero", ""),
            "chauffeur_code":  doc.get("chauffeur_code", ""),
            "immatriculation": doc.get("immatriculation", ""),
            "statut":          doc.get("statut", "brouillon"),
            "nb_bls":          nb,
        })
        jours[d]["nb_bls"]      += nb
        jours[d]["nb_tournees"] += 1

    # BL disponibles (non affectés à une tournée) pour la période
    bl_filtre = {
        "statut":      {"$in": ["valide", "en_cours"]},
        "date_bl":     {"$gte": date_debut, "$lte": date_fin},
        "tournee_id":  {"$exists": False},
    }
    nb_bl_disponibles = await db.bons_livraison.count_documents(bl_filtre)

    return {
        "date_debut":        date_debut,
        "date_fin":          date_fin,
        "jours":             list(jours.values()),
        "nb_bl_disponibles": nb_bl_disponibles,
    }


# ─────────────────────────────────────────────────────────────────────────────
# PRÉPARATION PLANNING — /api/planning/preparer
# Miroir FEN_PREP_PLANNING.wdw
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/api/planning/bls-disponibles")
async def bls_disponibles(
    request:    Request,
    date_debut: str = Query(default=""),
    date_fin:   str = Query(default=""),
):
    """
    BL disponibles pour affectation à une tournée.
    Miroir de la liste FEN_PREP_PLANNING — BL non encore affectés.
    Filtre : statut valide/en_cours, non encore dans une tournée.
    """
    db = request.app.state.db
    filtre: dict = {
        "statut":     {"$in": ["valide", "en_cours"]},
        "tournee_id": {"$exists": False},
    }
    if date_debut:
        filtre.setdefault("date_bl", {})["$gte"] = date_debut
    if date_fin:
        filtre.setdefault("date_bl", {})["$lte"] = date_fin

    items = []
    async for bl in db.bons_livraison.find(filtre).sort("date_bl", 1):
        items.append({
            "id":         str(bl["_id"]),
            "reference":  bl.get("reference", ""),
            "client_nom": bl.get("client_nom", ""),
            "date_bl":    bl.get("date_bl", ""),
            "ville":      (bl.get("adresse_livraison") or {}).get("ville", ""),
            "poids":      float(bl.get("poids_total", 0) or 0),
            "statut":     bl.get("statut", ""),
        })
    return items


@router.post("/api/planning/preparer", status_code=201)
async def preparer_planning(request: Request, body: PrepPlanningIn):
    """
    Crée une tournée depuis la préparation planning.
    Miroir BT_VALIDER de FEN_PREP_PLANNING.wdw.
    Marque les BL sélectionnés avec tournee_id.
    """
    db = request.app.state.db

    if not body.bl_ids:
        raise HTTPException(400, "Sélectionnez au moins un bon de livraison")

    if not await db.chauffeurs.find_one({"code": body.chauffeur_code}):
        raise HTTPException(404, f"Chauffeur '{body.chauffeur_code}' introuvable")

    # Création de la tournée
    numero = await _next_tournee_num(db)
    now    = datetime.now(UTC).isoformat()
    doc    = {
        "numero":          numero,
        "date_tournee":    body.date_debut,
        "date_fin":        body.date_fin,
        "chauffeur_code":  body.chauffeur_code,
        "immatriculation": body.immatriculation,
        "bl_ids":          body.bl_ids,
        "statut":          "confirmee",
        "note":            body.note,
        "created_at":      now,
        "updated_at":      now,
    }
    res = await db.tournees.insert_one(doc)
    tournee_id = str(res.inserted_id)

    # Marquage des BL (miroir lien TOURNEE_BL)
    for bl_id in body.bl_ids:
        try:
            await db.bons_livraison.update_one(
                {"_id": _oid(bl_id)},
                {"$set": {"tournee_id": tournee_id, "tournee_numero": numero}},
            )
        except Exception:
            pass

    created = await db.tournees.find_one({"_id": res.inserted_id})
    return _ser(await _enrich_tournee(db, created))
