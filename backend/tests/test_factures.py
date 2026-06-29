"""Tests module Factures — Phase 3."""
import pytest


async def _create_commande_facturee(client):
    """Crée un client + commande confirmée → retourne commande_id."""
    rc = await client.post("/api/clients", json={"nom": "Client Facture"})
    cid = rc.json()["id"]
    rc2 = await client.post("/api/commandes", json={
        "client_id": cid, "client_nom": "Client Facture", "statut": "confirmee",
        "lignes": [{"reference": "A1", "designation": "Art", "quantite": 1, "prix_unitaire_ht": 100.0, "taux_tva": 20.0, "remise_pct": 0, "unite": "u"}],
    })
    return rc2.json()["id"]


@pytest.mark.asyncio
async def test_create_facture(client):
    cmd_id = await _create_commande_facturee(client)
    resp = await client.post("/api/factures", json={"commande_id": cmd_id})
    assert resp.status_code == 201
    data = resp.json()
    assert data["numero"].startswith("FAC-")
    assert data["total_ht"] == pytest.approx(100.0)
    assert data["total_ttc"] == pytest.approx(120.0)
    assert data["statut"] == "emise"


@pytest.mark.asyncio
async def test_paiement_facture(client):
    cmd_id = await _create_commande_facturee(client)
    rf = await client.post("/api/factures", json={"commande_id": cmd_id})
    fid = rf.json()["id"]
    resp = await client.patch(f"/api/factures/{fid}/paiement", json={"montant_paye": 120.0, "mode_paiement": "Virement"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["statut"] == "payee"
    assert data["montant_paye"] == pytest.approx(120.0)


@pytest.mark.asyncio
async def test_paiement_partiel_facture(client):
    cmd_id = await _create_commande_facturee(client)
    rf = await client.post("/api/factures", json={"commande_id": cmd_id})
    fid = rf.json()["id"]
    resp = await client.patch(f"/api/factures/{fid}/paiement", json={"montant_paye": 60.0})
    data = resp.json()
    assert data["statut"] == "partiellement_payee"


@pytest.mark.asyncio
async def test_facture_stats(client):
    resp = await client.get("/api/factures/stats")
    assert resp.status_code == 200
    data = resp.json()
    assert "par_statut" in data
    assert "par_mois" in data
