"""Tests module Lots — Phase 8."""
import pytest


@pytest.mark.asyncio
async def test_create_lot_auto_code(client):
    resp = await client.post("/api/lots", json={
        "code_variete": "TOM", "code_fournisseur": "FERME01",
        "annee_recolte": 2024, "ordre_arrivee": 1,
        "type_lot": "brut", "statut": "brut_non_trie",
    })
    assert resp.status_code == 201
    data = resp.json()
    assert "TOM" in data["code_lot"]
    assert "2024" in data["code_lot"]


@pytest.mark.asyncio
async def test_create_lot_code_unique(client):
    payload = {"code_lot": "TOM-TEST-2024-01", "code_variete": "TOM", "code_fournisseur": "F", "annee_recolte": 2024}
    await client.post("/api/lots", json=payload)
    resp = await client.post("/api/lots", json=payload)
    assert resp.status_code == 409


@pytest.mark.asyncio
async def test_get_lot_not_found(client):
    resp = await client.get("/api/lots/INCONNU-LOT")
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_update_lot(client):
    r = await client.post("/api/lots", json={"code_variete": "BLE", "code_fournisseur": "PROD1", "annee_recolte": 2024})
    code = r.json()["code_lot"]
    resp = await client.patch(f"/api/lots/{code}", json={"statut": "conditionnable", "germination_taux": 92.5})
    assert resp.status_code == 200
    assert resp.json()["germination_taux"] == pytest.approx(92.5)


@pytest.mark.asyncio
async def test_list_lots_filter_type(client):
    await client.post("/api/lots", json={"code_variete": "TOM", "code_fournisseur": "F1", "annee_recolte": 2024, "type_lot": "brut"})
    await client.post("/api/lots", json={"code_variete": "BLE", "code_fournisseur": "F2", "annee_recolte": 2024, "ordre_arrivee": 2, "type_lot": "calibre"})
    resp = await client.get("/api/lots?type_lot=brut")
    data = resp.json()
    assert all(lot["type_lot"] == "brut" for lot in data["items"])


@pytest.mark.asyncio
async def test_lot_stats(client):
    resp = await client.get("/api/lots/stats")
    assert resp.status_code == 200
    data = resp.json()
    assert "total_lots" in data
    assert "germination_a_prevoir_count" in data
    assert "conditionnement_a_prevoir_count" in data


@pytest.mark.asyncio
async def test_ventes_par_lot_empty(client):
    r = await client.post("/api/lots", json={"code_variete": "SRG", "code_fournisseur": "PROD", "annee_recolte": 2024})
    code = r.json()["code_lot"]
    resp = await client.get(f"/api/lots/{code}/ventes")
    assert resp.status_code == 200
    assert resp.json() == []
