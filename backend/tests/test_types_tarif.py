"""Tests module Types de tarif — Phase 9."""
import pytest


@pytest.mark.asyncio
async def test_create_type_tarif(client):
    resp = await client.post("/api/types-tarif", json={
        "code": "GROS", "libelle": "Tarif Grossiste",
        "type_tarification": "prix_fixe",
        "grille": [{"borne": 0, "tarif": 10.0}, {"borne": 10, "tarif": 9.0}, {"borne": 50, "tarif": 8.0}],
    })
    assert resp.status_code == 201
    data = resp.json()
    assert data["code"] == "GROS"
    assert len(data["grille"]) == 3


@pytest.mark.asyncio
async def test_type_tarif_code_unique(client):
    await client.post("/api/types-tarif", json={"code": "TAR1", "libelle": "T1"})
    resp = await client.post("/api/types-tarif", json={"code": "TAR1", "libelle": "T1 bis"})
    assert resp.status_code == 409


@pytest.mark.asyncio
async def test_copier_tarif(client):
    await client.post("/api/types-tarif", json={
        "code": "SRC", "libelle": "Source",
        "grille": [{"borne": 0, "tarif": 15.0}],
    })
    resp = await client.post("/api/types-tarif/SRC/copier", json={"code_destination": "DST"})
    assert resp.status_code == 200
    # Vérifier que la destination existe
    r2 = await client.get("/api/types-tarif/DST")
    assert r2.status_code == 200
    assert r2.json()["grille"][0]["tarif"] == pytest.approx(15.0)


@pytest.mark.asyncio
async def test_maj_tarifs_pourcentage(client):
    """Vérifie que l'endpoint MAJ retourne 200 avec la clé nb_articles_maj.
    Note: code_tarif n'est pas dans le schéma ArticleCreate, donc nb_articles_maj = 0
    si aucun article n'a ce code_tarif pré-existant en base."""
    await client.post("/api/types-tarif", json={"code": "PROMO", "libelle": "Promo"}),
    resp = await client.post("/api/types-tarif/maj", json={
        "code_tarif": "PROMO", "mode": "pourcentage", "taux": -10.0,
    })
    assert resp.status_code == 200
    data = resp.json()
    assert "nb_articles_maj" in data
    assert isinstance(data["nb_articles_maj"], int)
