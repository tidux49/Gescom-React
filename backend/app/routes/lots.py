"""
Module Lots & Traçabilité — Phase 8.
Inspiré de LISTE_LOT.wdw, FICHE_LOT.wdw, FICHE_RECEPTION_LOT.wdw,
FEN_VENTES_PAR_NUMERO_DE_LOT.wdw du source WLangage.
"""
from __future__ import annotations

from datetime import UTC, date, datetime
from typing import Optional

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/lots", tags=["lots"])

STATUTS_LOT = {
    "brut_non_trie",
    "brut_trie",
    "conditionnable",
    "test_en_cours",
    "non_conditionnable",
    "epuise",
}

TYPES_LOT = {"brut", "calibre"}
ORIGINES_LOT = {"producteur", "semencier"}


def _serialize(doc: dict) -> dict:
    if "_id" in doc:
        doc["id"] = str(doc.pop("_id"))
    return doc


# ---------------------------------------------------------------------------
# Schémas
# ---------------------------------------------------------------------------


class CalibreLot(BaseModel):
    calibre: str = ""
    conteneur: str = ""
    pmg: float = 0
    poids_depart: float = 0
    reste_pre_nettoye: float = 0


class LotCreate(BaseModel):
    # Identification
    code_variete: str = ""
    lib_espece: str = ""
    lib_variete: str = ""
    code_fournisseur: str = ""
    lib_producteur: str = ""
    annee_recolte: int = Field(default_factory=lambda: datetime.now(UTC).year)
    ordre_arrivee: int = 1
    type_lot: str = "brut"         # "brut" | "calibre"
    origine: str = "producteur"    # "producteur" | "semencier"
    label: str = ""                # "AB", "Conventionnel", etc.
    rubrique: str = ""
    # Dates
    date_livraison: Optional[date] = None
    date_prelevement_echantillon: Optional[date] = None
    # Poids
    poids_livre_brut: float = 0
    poids_livre_net: float = 0
    poids_restant_brut: float = 0
    poids_vrac: float = 0
    poids_depart: float = 0
    poids_destruction: float = 0
    date_don_destruction: Optional[date] = None
    reste_a_nettoyer: float = 0
    pmg: float = 0
    # Lieux
    lieu_stockage_vrac: str = ""
    lieu_stockage_pre_nettoyage: str = ""
    # Calibres (pour type_lot == "calibre")
    calibres: list[CalibreLot] = []
    # Germination
    germination_taux: float = 0
    germination_date_test: Optional[date] = None
    germination_date_a_prevoir: Optional[date] = None
    germination_a_prevoir: bool = False
    dernier_taux_germi: float = 0
    # Conditionnement
    conditionnement_date_a_prevoir: Optional[date] = None
    conditionnement_a_prevoir: bool = False
    a_retrier: bool = False
    a_detruire: bool = False
    # Culture
    conditions_culture: str = ""
    date_semis: Optional[date] = None
    date_plantation: Optional[date] = None
    date_recolte: Optional[date] = None
    nb_porte_graines: int = 0
    surface: float = 0
    etat_culture: str = ""
    estimation_rendement: float = 0
    purete_varietale: float = 0
    selection: str = ""
    souche_utilisee: str = ""
    # Sachet
    ligne_complement_sachet: str = ""
    imprimer_taux_germination: bool = False
    imprimer_calibre: bool = False
    # Statut
    statut: str = "brut_non_trie"


class LotUpdate(BaseModel):
    code_variete: Optional[str] = None
    lib_espece: Optional[str] = None
    lib_variete: Optional[str] = None
    code_fournisseur: Optional[str] = None
    lib_producteur: Optional[str] = None
    annee_recolte: Optional[int] = None
    ordre_arrivee: Optional[int] = None
    type_lot: Optional[str] = None
    origine: Optional[str] = None
    label: Optional[str] = None
    rubrique: Optional[str] = None
    date_livraison: Optional[date] = None
    date_prelevement_echantillon: Optional[date] = None
    poids_livre_brut: Optional[float] = None
    poids_livre_net: Optional[float] = None
    poids_restant_brut: Optional[float] = None
    poids_vrac: Optional[float] = None
    poids_depart: Optional[float] = None
    poids_destruction: Optional[float] = None
    date_don_destruction: Optional[date] = None
    reste_a_nettoyer: Optional[float] = None
    pmg: Optional[float] = None
    lieu_stockage_vrac: Optional[str] = None
    lieu_stockage_pre_nettoyage: Optional[str] = None
    calibres: Optional[list[CalibreLot]] = None
    germination_taux: Optional[float] = None
    germination_date_test: Optional[date] = None
    germination_date_a_prevoir: Optional[date] = None
    germination_a_prevoir: Optional[bool] = None
    dernier_taux_germi: Optional[float] = None
    conditionnement_date_a_prevoir: Optional[date] = None
    conditionnement_a_prevoir: Optional[bool] = None
    a_retrier: Optional[bool] = None
    a_detruire: Optional[bool] = None
    conditions_culture: Optional[str] = None
    date_semis: Optional[date] = None
    date_plantation: Optional[date] = None
    date_recolte: Optional[date] = None
    nb_porte_graines: Optional[int] = None
    surface: Optional[float] = None
    etat_culture: Optional[str] = None
    estimation_rendement: Optional[float] = None
    purete_varietale: Optional[float] = None
    selection: Optional[str] = None
    souche_utilisee: Optional[str] = None
    ligne_complement_sachet: Optional[str] = None
    imprimer_taux_germination: Optional[bool] = None
    imprimer_calibre: Optional[bool] = None
    statut: Optional[str] = None


# ---------------------------------------------------------------------------
# Helper : génération du code_lot
# ---------------------------------------------------------------------------

def _build_code_lot(body: LotCreate) -> str:
    parts = [
        body.code_variete or "XX",
        body.code_fournisseur or "XX",
        str(body.annee_recolte),
        f"{body.ordre_arrivee:02d}",
    ]
    return "-".join(parts)


def _serialize_dates(doc: dict) -> dict:
    """Convertit les objets date/datetime en ISO string pour MongoDB."""
    date_fields = [
        "date_livraison", "date_prelevement_echantillon", "date_don_destruction",
        "germination_date_test", "germination_date_a_prevoir",
        "conditionnement_date_a_prevoir",
        "date_semis", "date_plantation", "date_recolte",
    ]
    for field in date_fields:
        val = doc.get(field)
        if val is not None and hasattr(val, "isoformat"):
            doc[field] = val.isoformat()
    return doc


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------


@router.get("/stats")
async def stats_lots(request: Request):
    """Statistiques globales : compte par type/statut, total poids, alertes."""
    db = request.app.state.db

    pipeline_type_statut = [
        {"$group": {
            "_id": {"type_lot": "$type_lot", "statut": "$statut"},
            "count": {"$sum": 1},
            "total_poids_depart": {"$sum": "$poids_depart"},
        }},
        {"$sort": {"_id.type_lot": 1, "_id.statut": 1}},
    ]

    par_type_statut = [doc async for doc in db.lots.aggregate(pipeline_type_statut)]

    total_poids = await db.lots.aggregate([
        {"$group": {"_id": None, "total": {"$sum": "$poids_depart"}}}
    ]).to_list(1)

    germi_count = await db.lots.count_documents({"germination_a_prevoir": True, "statut": {"$ne": "epuise"}})
    condi_count = await db.lots.count_documents({"conditionnement_a_prevoir": True, "statut": {"$ne": "epuise"}})
    total_lots = await db.lots.count_documents({})

    return {
        "par_type_statut": par_type_statut,
        "total_poids_depart": total_poids[0]["total"] if total_poids else 0,
        "germination_a_prevoir_count": germi_count,
        "conditionnement_a_prevoir_count": condi_count,
        "total_lots": total_lots,
    }


@router.get("")
async def list_lots(
    request: Request,
    type_lot: str = Query(default=""),
    statut: str = Query(default=""),
    code_variete: str = Query(default=""),
    code_fournisseur: str = Query(default=""),
    annee_recolte: Optional[int] = Query(default=None),
    origine: str = Query(default=""),
    calibre: str = Query(default=""),
    exclure_epuises: bool = Query(default=False),
    q: str = Query(default=""),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
):
    db = request.app.state.db
    filtre: dict = {}

    if type_lot:
        filtre["type_lot"] = type_lot
    if statut:
        filtre["statut"] = statut
    if code_variete:
        filtre["code_variete"] = {"$regex": code_variete, "$options": "i"}
    if code_fournisseur:
        filtre["code_fournisseur"] = {"$regex": code_fournisseur, "$options": "i"}
    if annee_recolte is not None:
        filtre["annee_recolte"] = annee_recolte
    if origine:
        filtre["origine"] = origine
    if calibre:
        filtre["calibres.calibre"] = {"$regex": calibre, "$options": "i"}
    if exclure_epuises:
        filtre["statut"] = {"$ne": "epuise"}
    if q:
        filtre["$or"] = [
            {"code_lot": {"$regex": q, "$options": "i"}},
            {"lib_variete": {"$regex": q, "$options": "i"}},
            {"lib_producteur": {"$regex": q, "$options": "i"}},
            {"code_variete": {"$regex": q, "$options": "i"}},
        ]

    total = await db.lots.count_documents(filtre)
    cursor = db.lots.find(filtre).sort("annee_recolte", -1).skip(skip).limit(limit)
    docs = [_serialize(doc) async for doc in cursor]
    return {"total": total, "skip": skip, "limit": limit, "items": docs}


@router.get("/{code_lot}/ventes")
async def ventes_par_lot(request: Request, code_lot: str):
    """Liste tous les mouvements de stock liés à ce lot."""
    db = request.app.state.db

    # Vérifier que le lot existe
    lot = await db.lots.find_one({"code_lot": code_lot})
    if not lot:
        raise HTTPException(status_code=404, detail="Lot introuvable")

    cursor = db.mouvements_stock.find({"lot_code": code_lot}).sort("created_at", -1)
    result = []
    async for doc in cursor:
        result.append({
            "type_piece": doc.get("origine", ""),
            "num_piece": doc.get("origine_reference", ""),
            "date": doc.get("date_mouvement", ""),
            "client": doc.get("client_nom", ""),
            "designation": doc.get("article_designation", ""),
            "quantite": doc.get("quantite", 0),
            "origine_id": doc.get("origine_id", ""),
        })
    return result


@router.get("/{code_lot}")
async def get_lot(request: Request, code_lot: str):
    db = request.app.state.db
    doc = await db.lots.find_one({"code_lot": code_lot})
    if not doc:
        raise HTTPException(status_code=404, detail="Lot introuvable")
    return _serialize(doc)


@router.post("", status_code=201)
async def create_lot(request: Request, body: LotCreate):
    db = request.app.state.db

    if body.type_lot not in TYPES_LOT:
        raise HTTPException(status_code=400, detail=f"type_lot invalide. Valeurs : {TYPES_LOT}")
    if body.statut not in STATUTS_LOT:
        raise HTTPException(status_code=400, detail=f"statut invalide. Valeurs : {STATUTS_LOT}")

    # Générer le code_lot
    code_lot = _build_code_lot(body)

    # Vérifier unicité
    existing = await db.lots.find_one({"code_lot": code_lot})
    if existing:
        raise HTTPException(
            status_code=409,
            detail=f"Un lot avec le code '{code_lot}' existe déjà. Changez l'ordre d'arrivée."
        )

    now = datetime.now(UTC)
    data = body.model_dump()
    data = _serialize_dates(data)

    # Sérialiser les calibres
    data["calibres"] = [c.model_dump() for c in body.calibres]

    doc = {
        "code_lot": code_lot,
        **data,
        "created_at": now,
        "updated_at": now,
    }

    await db.lots.insert_one(doc)
    created = await db.lots.find_one({"code_lot": code_lot})
    return _serialize(created)


@router.patch("/{code_lot}")
async def update_lot(request: Request, code_lot: str, body: LotUpdate):
    db = request.app.state.db

    doc = await db.lots.find_one({"code_lot": code_lot})
    if not doc:
        raise HTTPException(status_code=404, detail="Lot introuvable")

    updates = body.model_dump(exclude_unset=True)

    if "statut" in updates and updates["statut"] not in STATUTS_LOT:
        raise HTTPException(status_code=400, detail=f"statut invalide. Valeurs : {STATUTS_LOT}")
    if "type_lot" in updates and updates["type_lot"] not in TYPES_LOT:
        raise HTTPException(status_code=400, detail=f"type_lot invalide. Valeurs : {TYPES_LOT}")

    # Sérialiser dates
    updates = _serialize_dates(updates)

    # Sérialiser calibres si présents
    if "calibres" in updates and updates["calibres"] is not None:
        updates["calibres"] = [
            c.model_dump() if hasattr(c, "model_dump") else c
            for c in updates["calibres"]
        ]

    updates["updated_at"] = datetime.now(UTC)

    await db.lots.update_one({"code_lot": code_lot}, {"$set": updates})
    updated = await db.lots.find_one({"code_lot": code_lot})
    return _serialize(updated)


@router.delete("/{code_lot}", status_code=200)
async def delete_lot(request: Request, code_lot: str):
    db = request.app.state.db

    doc = await db.lots.find_one({"code_lot": code_lot})
    if not doc:
        raise HTTPException(status_code=404, detail="Lot introuvable")

    # Interdire suppression si des mouvements stock existent
    nb_mouvements = await db.mouvements_stock.count_documents({"lot_code": code_lot})
    if nb_mouvements > 0:
        raise HTTPException(
            status_code=409,
            detail=f"Impossible de supprimer ce lot : {nb_mouvements} mouvement(s) de stock y sont rattachés."
        )

    await db.lots.delete_one({"code_lot": code_lot})
    return {"detail": f"Lot '{code_lot}' supprimé."}
