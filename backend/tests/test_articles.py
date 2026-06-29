"""Tests module Articles — Phase 4."""
import pytest


@pytest.mark.asyncio
async def test_create_famille_article(client):
    resp = await client.post("/api/familles-articles", json={"code": "SEM", "libelle": "Semences", "taux_tva_defaut": 5.5})
    assert resp.status_code == 201
    data = resp.json()
    assert data["code"] == "SEM"


@pytest.mark.asyncio
async def test_create_article(client):
    await client.post("/api/familles-articles", json={"code": "SEM", "libelle": "Semences", "taux_tva_defaut": 5.5})
    resp = await client.post("/api/articles", json={
        "code": "TOM001", "designation": "Tomate Marmande", "famille_code": "SEM",
        "prix_vente_ht": 12.50, "taux_tva": 5.5, "unite": "kg",
    })
    assert resp.status_code == 201
    data = resp.json()
    assert data["code"] == "TOM001"
    assert data["prix_vente_ht"] == pytest.approx(12.50)


@pytest.mark.asyncio
async def test_article_code_unique(client):
    await client.post("/api/articles", json={"code": "ART001", "designation": "Art 1"})
    resp = await client.post("/api/articles", json={"code": "ART001", "designation": "Art Doublon"})
    assert resp.status_code == 409


@pytest.mark.asyncio
async def test_delete_famille_blocked_by_article(client):
    r = await client.post("/api/familles-articles", json={"code": "FAM1", "libelle": "Famille 1", "taux_tva_defaut": 20.0})
    fam_id = r.json()["id"]
    await client.post("/api/articles", json={"code": "ART_FAM", "designation": "Art", "famille_code": "FAM1"})
    resp = await client.delete(f"/api/familles-articles/{fam_id}")
    assert resp.status_code == 409
