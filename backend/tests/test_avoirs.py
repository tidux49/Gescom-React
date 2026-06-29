"""Tests module Avoirs — Phase 7."""
import pytest


async def _create_facture(client):
    rc = await client.post("/api/clients", json={"nom": "Client Avoir"})
    cid = rc.json()["id"]
    rc2 = await client.post("/api/commandes", json={
        "client_id": cid, "client_nom": "Client Avoir", "statut": "confirmee",
        "lignes": [{"reference": "A1", "designation": "Art", "quantite": 2, "prix_unitaire_ht": 50.0, "taux_tva": 20.0, "remise_pct": 0, "unite": "u"}],
    })
    rf = await client.post("/api/factures", json={"commande_id": rc2.json()["id"]})
    return rf.json()["id"]


@pytest.mark.asyncio
async def test_create_avoir(client):
    fid = await _create_facture(client)
    resp = await client.post(f"/api/factures/{fid}/avoir", json={"motif": "Retour marchandise"})
    assert resp.status_code == 201
    data = resp.json()
    assert data["numero"].startswith("AV-")
    assert data["statut"] == "emis"
    assert data["total_ttc"] == pytest.approx(120.0)


@pytest.mark.asyncio
async def test_list_avoirs(client):
    resp = await client.get("/api/avoirs")
    assert resp.status_code == 200
    data = resp.json()
    assert "items" in data
    assert "total" in data
