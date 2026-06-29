"""
Module Types de tarif / Grilles de prix — Phase 9.
Inspiré de FICHE_TYPETARIF.WDW, LISTE_TYPETARIF.WDW, FEN_MAJ_TARIFS.wdw,
FEN_COPIE_TARIF.wdw du source WLangage.
"""
from __future__ import annotations

from datetime import UTC, datetime
from typing import Optional

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/types-tarif", tags=["types-tarif"])


def _serialize(doc: dict) -> dict:
    if "_id" in doc:
        doc["id"] = str(doc.pop("_id"))
    return doc


# ---------------------------------------------------------------------------
# Schémas
# ---------------------------------------------------------------------------

class BorneTarif(BaseModel):
    borne: float = 0.0    # quantité seuil (0 = prix de base)
    tarif: float = 0.0    # prix HT unitaire


class TypeTarifCreate(BaseModel):
    code: str = Field(..., min_length=1, max_length=20)
    libelle: str = Field(..., min_length=1)
    type_tarification: str = "prix_fixe"   # "prix_fixe" | "remise_pct" | "majoration_pct"
    tarif_reference: bool = False
    grille: list[BorneTarif] = []


class TypeTarifUpdate(BaseModel):
    libelle: Optional[str] = None
    type_tarification: Optional[str] = None
    tarif_reference: Optional[bool] = None
    grille: Optional[list[BorneTarif]] = None


class CopierTarifBody(BaseModel):
    code_destination: str = Field(..., min_length=1)


class MajTarifsBody(BaseModel):
    code_tarif: str
    code_article: Optional[str] = None
    mode: str  # "pourcentage" | "valeur_fixe" | "nouveau_montant"
    taux: Optional[float] = None
    valeur: Optional[float] = None
    nouveau_montant: Optional[float] = None


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@router.get("")
async def list_types_tarif(
    request: Request,
    reference: Optional[bool] = Query(default=None),
):
    db = request.app.state.db
    filtre: dict = {}
    if reference is not None:
        filtre["tarif_reference"] = reference
    cursor = db.types_tarif.find(filtre).sort("code", 1)
    return [_serialize(doc) async for doc in cursor]


@router.post("/maj")
async def maj_tarifs(request: Request, body: MajTarifsBody):
    """Mise à jour en masse des prix articles pour un tarif donné."""
    db = request.app.state.db
    # Valider le mode
    if body.mode not in ("pourcentage", "valeur_fixe", "nouveau_montant"):
        raise HTTPException(status_code=400, detail="Mode invalide")

    # Construire le filtre articles
    filtre: dict = {"code_tarif": body.code_tarif}
    if body.code_article:
        filtre["code"] = body.code_article.upper()

    articles = await db.articles.find(filtre).to_list(None)
    nb_maj = 0

    for article in articles:
        prix_ht = article.get("prix_vente_ht", 0.0)

        if body.mode == "pourcentage":
            if body.taux is None:
                raise HTTPException(status_code=400, detail="Taux requis pour le mode pourcentage")
            nouveau_prix = round(prix_ht * (1 + body.taux / 100), 4)
        elif body.mode == "valeur_fixe":
            if body.valeur is None:
                raise HTTPException(status_code=400, detail="Valeur requise pour le mode valeur_fixe")
            nouveau_prix = round(prix_ht + body.valeur, 4)
        else:  # nouveau_montant
            if body.nouveau_montant is None:
                raise HTTPException(status_code=400, detail="Nouveau montant requis pour le mode nouveau_montant")
            nouveau_prix = round(body.nouveau_montant, 4)

        tva = article.get("taux_tva", 20.0)
        nouveau_ttc = round(nouveau_prix * (1 + tva / 100), 4)

        await db.articles.update_one(
            {"_id": article["_id"]},
            {
                "$set": {
                    "prix_vente_ht": nouveau_prix,
                    "prix_vente_ttc": nouveau_ttc,
                    "updated_at": datetime.now(UTC),
                }
            },
        )
        nb_maj += 1

    return {"nb_articles_maj": nb_maj}


@router.get("/{code}")
async def get_type_tarif(request: Request, code: str):
    db = request.app.state.db
    doc = await db.types_tarif.find_one({"code": code.upper()})
    if not doc:
        raise HTTPException(status_code=404, detail="Type de tarif introuvable")
    return _serialize(doc)


@router.post("", status_code=201)
async def create_type_tarif(request: Request, body: TypeTarifCreate):
    db = request.app.state.db
    code = body.code.upper()
    existing = await db.types_tarif.find_one({"code": code})
    if existing:
        raise HTTPException(status_code=409, detail="Code tarif déjà utilisé")

    # Si ce tarif est marqué référence, enlever le flag des autres
    if body.tarif_reference:
        await db.types_tarif.update_many(
            {"tarif_reference": True}, {"$set": {"tarif_reference": False}}
        )

    doc = body.model_dump()
    doc["code"] = code
    doc["created_at"] = datetime.now(UTC)
    doc["updated_at"] = datetime.now(UTC)
    result = await db.types_tarif.insert_one(doc)
    created = await db.types_tarif.find_one({"_id": result.inserted_id})
    return _serialize(created)


@router.put("/{code}")
async def update_type_tarif(request: Request, code: str, body: TypeTarifUpdate):
    db = request.app.state.db
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="Aucune donnée à mettre à jour")

    # Si on marque ce tarif comme référence, enlever le flag des autres
    if updates.get("tarif_reference") is True:
        await db.types_tarif.update_many(
            {"tarif_reference": True, "code": {"$ne": code.upper()}},
            {"$set": {"tarif_reference": False}},
        )

    updates["updated_at"] = datetime.now(UTC)
    result = await db.types_tarif.update_one(
        {"code": code.upper()}, {"$set": updates}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Type de tarif introuvable")
    doc = await db.types_tarif.find_one({"code": code.upper()})
    return _serialize(doc)


@router.delete("/{code}", status_code=204)
async def delete_type_tarif(request: Request, code: str):
    db = request.app.state.db
    tarif = await db.types_tarif.find_one({"code": code.upper()})
    if not tarif:
        raise HTTPException(status_code=404, detail="Type de tarif introuvable")
    # Vérifier qu'aucun article n'utilise ce tarif
    count = await db.articles.count_documents({"code_tarif": code.upper()})
    if count > 0:
        raise HTTPException(
            status_code=409,
            detail=f"Tarif utilisé par {count} article(s), impossible de supprimer"
        )
    await db.types_tarif.delete_one({"code": code.upper()})


@router.post("/{code}/copier")
async def copier_tarif(request: Request, code: str, body: CopierTarifBody):
    """Copie la grille du tarif source vers le tarif destination."""
    db = request.app.state.db
    source = await db.types_tarif.find_one({"code": code.upper()})
    if not source:
        raise HTTPException(status_code=404, detail="Tarif source introuvable")

    dest_code = body.code_destination.upper()
    grille = source.get("grille", [])

    dest = await db.types_tarif.find_one({"code": dest_code})
    if dest:
        # Mettre à jour la grille en conservant le libellé et les autres champs
        await db.types_tarif.update_one(
            {"code": dest_code},
            {"$set": {"grille": grille, "updated_at": datetime.now(UTC)}},
        )
    else:
        # Créer le tarif destination avec la grille copiée
        await db.types_tarif.insert_one({
            "code": dest_code,
            "libelle": f"Copie de {code.upper()}",
            "type_tarification": source.get("type_tarification", "prix_fixe"),
            "tarif_reference": False,
            "grille": grille,
            "created_at": datetime.now(UTC),
            "updated_at": datetime.now(UTC),
        })

    return {"nb_bornes_copiees": len(grille)}
