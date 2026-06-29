"""
Module Représentants & Tables de commission.
Inspiré de LISTE_REPRESENTANT.wdw, Fiche_REPRESENTANT.wdw,
LISTE_COMMISSIONS.WDW, FICHE_COMMISSION.wdw du source WLangage.

Structure de données (miroir WLangage) :
  REPRESENTANT        → collection representants
  ENTETE_COMMISSION   → collection tables_commission
  LGCOMMISSION        → sous-document « lignes » dans tables_commission
"""
from __future__ import annotations

from datetime import UTC, datetime
from typing import List, Optional

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

router = APIRouter(tags=["representants"])


def _oid(v: str) -> ObjectId:
    try:
        return ObjectId(v)
    except Exception:
        raise HTTPException(400, "Identifiant invalide")


def _ser(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    return doc


# ─────────────────────────────────────────────────────────────────────────────
# Schémas — Représentants
# ─────────────────────────────────────────────────────────────────────────────

class RepresentantCreate(BaseModel):
    """Miroir de REPRESENTANT (Fiche_REPRESENTANT.wdw)."""
    code: str = Field(..., min_length=1, max_length=20)
    nom: str = Field(..., min_length=1, max_length=100)
    telephone: str = ""
    email: str = ""
    adresse: str = ""
    # TableCalcul dans WLangage = EC_CODE d'une ENTETE_COMMISSION
    table_calcul_code: str = ""
    actif: bool = True


class RepresentantUpdate(BaseModel):
    nom: Optional[str] = None
    telephone: Optional[str] = None
    email: Optional[str] = None
    adresse: Optional[str] = None
    table_calcul_code: Optional[str] = None
    actif: Optional[bool] = None


# ─────────────────────────────────────────────────────────────────────────────
# Routes Représentants — /api/representants
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/api/representants")
async def list_representants(
    request: Request,
    q: str = Query(default=""),
    actif: Optional[bool] = Query(default=None),
):
    db = request.app.state.db
    filtre: dict = {}
    if q:
        filtre["$or"] = [
            {"code": {"$regex": q, "$options": "i"}},
            {"nom":  {"$regex": q, "$options": "i"}},
        ]
    if actif is not None:
        filtre["actif"] = actif
    items = []
    async for doc in db.representants.find(filtre).sort("nom", 1):
        items.append(_ser(doc))
    return items


@router.post("/api/representants", status_code=201)
async def create_representant(request: Request, body: RepresentantCreate):
    db = request.app.state.db
    code = body.code.upper()
    if await db.representants.find_one({"code": code}):
        raise HTTPException(409, f"Code représentant '{code}' déjà utilisé")
    # Vérifier que la table de calcul existe si fournie
    if body.table_calcul_code:
        if not await db.tables_commission.find_one({"code": body.table_calcul_code}):
            raise HTTPException(404, f"Table de calcul '{body.table_calcul_code}' introuvable")
    doc = body.model_dump()
    doc["code"] = code
    doc["created_at"] = datetime.now(UTC)
    doc["updated_at"] = datetime.now(UTC)
    res = await db.representants.insert_one(doc)
    created = await db.representants.find_one({"_id": res.inserted_id})
    return _ser(created)


@router.get("/api/representants/{code}")
async def get_representant(request: Request, code: str):
    db = request.app.state.db
    doc = await db.representants.find_one({"code": code.upper()})
    if not doc:
        raise HTTPException(404, "Représentant introuvable")
    return _ser(doc)


@router.put("/api/representants/{code}")
async def update_representant(request: Request, code: str, body: RepresentantUpdate):
    db = request.app.state.db
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(400, "Aucune donnée")
    if "table_calcul_code" in updates and updates["table_calcul_code"]:
        if not await db.tables_commission.find_one({"code": updates["table_calcul_code"]}):
            raise HTTPException(404, f"Table de calcul '{updates['table_calcul_code']}' introuvable")
    updates["updated_at"] = datetime.now(UTC)
    result = await db.representants.update_one({"code": code.upper()}, {"$set": updates})
    if result.matched_count == 0:
        raise HTTPException(404, "Représentant introuvable")
    doc = await db.representants.find_one({"code": code.upper()})
    return _ser(doc)


@router.delete("/api/representants/{code}", status_code=204)
async def delete_representant(request: Request, code: str):
    """
    Suppression bloquée si le représentant est référencé dans des factures,
    BL, commandes ou devis (miroir PL_VERIF_DANS_CHAQUE_FIC du WLangage).
    """
    db = request.app.state.db
    code_up = code.upper()
    doc = await db.representants.find_one({"code": code_up})
    if not doc:
        raise HTTPException(404, "Représentant introuvable")

    for coll, champ in [
        ("factures",        "code_representant"),
        ("bons_livraison",  "code_representant"),
        ("commandes",       "code_representant"),
        ("devis",           "code_representant"),
    ]:
        n = await db[coll].count_documents({champ: code_up})
        if n > 0:
            raise HTTPException(
                409,
                f"Impossible : le représentant est utilisé dans {n} {coll}",
            )
    await db.representants.delete_one({"code": code_up})


# ─────────────────────────────────────────────────────────────────────────────
# Schémas — Tables de commission (ENTETE_COMMISSION + LGCOMMISSION)
# ─────────────────────────────────────────────────────────────────────────────

class LigneCommission(BaseModel):
    """
    Miroir de LGCOMMISSION.
    type = 'article' (LGC_TYPE=C_ARTICLE) ou 'global' (LGC_TYPE=C_GLOBAL).
    Paliers : de (LGC_DE) <= montant_ht <= a (LGC_A)
    Commission = fixe si LGC_FIXE > 0, sinon montant_ht * pourcentage / 100.
    """
    type: str = "global"                # "article" | "global"
    article_code: str = ""              # LGC_ARTICLE — vide si global
    article_designation: str = ""
    de: float = 0.0                     # LGC_DE  (borne basse CA HT)
    a: float = 9_999_999.0             # LGC_A   (borne haute CA HT)
    pourcentage: float = 0.0            # LGC_POURCENTAGE
    fixe: float = 0.0                   # LGC_FIXE (montant fixe)
    ligne: int = 0                      # LGC_LIGNE (ordre)


class TableCommissionCreate(BaseModel):
    """Miroir de ENTETE_COMMISSION (FICHE_COMMISSION.wdw)."""
    code: str = Field(..., min_length=1, max_length=20)
    designation: str = Field(..., min_length=1)
    inclure_transport: bool = False     # EC_TRANSPORT
    lignes: List[LigneCommission] = []


class TableCommissionUpdate(BaseModel):
    designation: Optional[str] = None
    inclure_transport: Optional[bool] = None
    lignes: Optional[List[LigneCommission]] = None


# ─────────────────────────────────────────────────────────────────────────────
# Routes Tables de commission — /api/tables-commission
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/api/tables-commission")
async def list_tables_commission(request: Request, q: str = Query(default="")):
    db = request.app.state.db
    filtre: dict = {}
    if q:
        filtre["$or"] = [
            {"code":        {"$regex": q, "$options": "i"}},
            {"designation": {"$regex": q, "$options": "i"}},
        ]
    items = []
    async for doc in db.tables_commission.find(filtre).sort("code", 1):
        items.append(_ser(doc))
    return items


@router.post("/api/tables-commission", status_code=201)
async def create_table_commission(request: Request, body: TableCommissionCreate):
    db = request.app.state.db
    code = body.code.upper()
    if await db.tables_commission.find_one({"code": code}):
        raise HTTPException(409, f"Code table commission '{code}' déjà utilisé")
    doc = body.model_dump()
    doc["code"] = code
    doc["created_at"] = datetime.now(UTC)
    doc["updated_at"] = datetime.now(UTC)
    res = await db.tables_commission.insert_one(doc)
    created = await db.tables_commission.find_one({"_id": res.inserted_id})
    return _ser(created)


@router.get("/api/tables-commission/{code}")
async def get_table_commission(request: Request, code: str):
    db = request.app.state.db
    doc = await db.tables_commission.find_one({"code": code.upper()})
    if not doc:
        raise HTTPException(404, "Table de commission introuvable")
    return _ser(doc)


@router.put("/api/tables-commission/{code}")
async def update_table_commission(request: Request, code: str, body: TableCommissionUpdate):
    db = request.app.state.db
    updates: dict = {}
    if body.designation is not None:
        updates["designation"] = body.designation
    if body.inclure_transport is not None:
        updates["inclure_transport"] = body.inclure_transport
    if body.lignes is not None:
        updates["lignes"] = [lg.model_dump() for lg in body.lignes]
    if not updates:
        raise HTTPException(400, "Aucune donnée")
    updates["updated_at"] = datetime.now(UTC)
    result = await db.tables_commission.update_one({"code": code.upper()}, {"$set": updates})
    if result.matched_count == 0:
        raise HTTPException(404, "Table de commission introuvable")
    doc = await db.tables_commission.find_one({"code": code.upper()})
    return _ser(doc)


@router.delete("/api/tables-commission/{code}", status_code=204)
async def delete_table_commission(request: Request, code: str):
    """
    Suppression bloquée si la table est utilisée par un représentant.
    Miroir du BT_SUPPRIMER de LISTE_COMMISSIONS.WDW : reset TableCalcul des reps.
    """
    db = request.app.state.db
    code_up = code.upper()
    if not await db.tables_commission.find_one({"code": code_up}):
        raise HTTPException(404, "Table de commission introuvable")
    # Retirer la référence des représentants (REPRESENTANT.TableCalcul = "")
    await db.representants.update_many(
        {"table_calcul_code": code_up},
        {"$set": {"table_calcul_code": "", "updated_at": datetime.now(UTC)}},
    )
    await db.tables_commission.delete_one({"code": code_up})
