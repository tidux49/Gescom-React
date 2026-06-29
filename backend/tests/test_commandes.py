"""Tests module Commandes — Phase 2."""
import pytest


async def _make_client(client):
    r = await client.post("/api/clients", json={"nom": "Client Commande"})
    return r.json()["id"]


@pytest.mark.asyncio
async def test_create_commande(client):
    cid = await _make_client(client)
    payload = {
        "client_id": cid,
        "client_nom": "Client Commande",
        "statut": "brouillon",
        "lignes": [{"reference": "ART001", "designation": "Article 1", "quantite": 2, "prix_unitaire_ht": 10.0, "taux_tva": 20.0, "remise_pct": 0, "unite": "kg"}],
    }
    resp = await client.post("/api/commandes", json=payload)
    assert resp.status_code == 201
    data = resp.json()
    assert data["statut"] == "brouillon"
    assert data["total_ht"] == pytest.approx(20.0)
    assert data["total_ttc"] == pytest.approx(24.0)
    assert data["reference"].startswith("CMD-")


@pytest.mark.asyncio
async def test_commande_reference_format(client):
    cid = await _make_client(client)
    r = await client.post("/api/commandes", json={"client_id": cid, "client_nom": "X", "statut": "brouillon", "lignes": []})
    ref = r.json()["reference"]
    parts = ref.split("-")
    assert parts[0] == "CMD"
    assert len(parts[1]) == 6  # YYYYMM


@pytest.mark.asyncio
async def test_commande_statut_transitions(client):
    cid = await _make_client(client)
    r = await client.post("/api/commandes", json={"client_id": cid, "client_nom": "X", "statut": "brouillon", "lignes": []})
    cid_cmd = r.json()["id"]
    # Confirmer
    resp = await client.patch(f"/api/commandes/{cid_cmd}", json={"statut": "confirmee"})
    assert resp.status_code == 200
    assert resp.json()["statut"] == "confirmee"


@pytest.mark.asyncio
async def test_list_commandes_filter_statut(client):
    cid = await _make_client(client)
    await client.post("/api/commandes", json={"client_id": cid, "client_nom": "X", "statut": "brouillon", "lignes": []})
    await client.post("/api/commandes", json={"client_id": cid, "client_nom": "X", "statut": "confirmee", "lignes": []})
    resp = await client.get("/api/commandes?statut=brouillon")
    data = resp.json()
    assert all(c["statut"] == "brouillon" for c in data["items"])
