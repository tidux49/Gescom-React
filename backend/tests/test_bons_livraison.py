"""Tests module Bons de Livraison — Phase 6."""
import pytest


async def _make_commande(client):
    rc = await client.post("/api/clients", json={"nom": "Client BL"})
    cid = rc.json()["id"]
    r = await client.post("/api/commandes", json={
        "client_id": cid, "client_nom": "Client BL", "statut": "confirmee",
        "lignes": [{"reference": "ART", "designation": "Art", "quantite": 5, "prix_unitaire_ht": 20.0, "taux_tva": 20.0, "remise_pct": 0, "unite": "u"}],
    })
    return cid, r.json()["id"]


@pytest.mark.asyncio
async def test_create_bl(client):
    cid, cmd_id = await _make_commande(client)
    resp = await client.post("/api/bons-livraison", json={
        "client_id": cid,
        "client_nom": "Client BL",
        "commande_id": cmd_id,
        "statut": "brouillon",
        "lignes": [],
    })
    assert resp.status_code == 201
    data = resp.json()
    assert data["reference"].startswith("BL-")
    assert data["statut"] in ("brouillon", "emis")


@pytest.mark.asyncio
async def test_list_bls(client):
    resp = await client.get("/api/bons-livraison")
    assert resp.status_code == 200
    data = resp.json()
    assert "items" in data
