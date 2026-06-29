"""Tests module Devis — Phase 5."""
import pytest


@pytest.mark.asyncio
async def test_create_devis(client):
    rc = await client.post("/api/clients", json={"nom": "Client Devis"})
    cid = rc.json()["id"]
    resp = await client.post("/api/devis", json={
        "client_id": cid, "client_nom": "Client Devis",
        "lignes": [{"reference": "A1", "designation": "Art", "quantite": 3, "prix_unitaire_ht": 50.0, "taux_tva": 20.0, "remise_pct": 0, "unite": "u"}],
    })
    assert resp.status_code == 201
    data = resp.json()
    assert data["reference"].startswith("DEV-")
    assert data["total_ht"] == pytest.approx(150.0)


@pytest.mark.asyncio
async def test_list_devis(client):
    """Vérifie que la liste des devis est accessible et paginée."""
    resp = await client.get("/api/devis")
    assert resp.status_code == 200
    data = resp.json()
    assert "items" in data
    assert "total" in data
