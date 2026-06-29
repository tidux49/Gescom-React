"""Tests module Paramètres — Phase 5."""
import pytest


@pytest.mark.asyncio
async def test_taux_tva_crud(client):
    # Créer
    resp = await client.post("/api/parametres/tva", json={"code": "TVA20", "taux": 20.0, "libelle": "TVA 20%", "actif": True})
    assert resp.status_code in (200, 201)
    # Lister
    resp2 = await client.get("/api/parametres/tva")
    assert resp2.status_code == 200
    codes = [t["code"] for t in resp2.json()]
    assert "TVA20" in codes


@pytest.mark.asyncio
async def test_modes_reglement_crud(client):
    resp = await client.post("/api/parametres/modes-reglement", json={"code": "VIR", "libelle": "Virement", "actif": True})
    assert resp.status_code in (200, 201)
    resp2 = await client.get("/api/parametres/modes-reglement")
    assert resp2.status_code == 200


@pytest.mark.asyncio
async def test_societe_get_set(client):
    resp = await client.get("/api/parametres/societe")
    assert resp.status_code == 200
    resp2 = await client.put("/api/parametres/societe", json={"nom": "Test SARL", "siret": "12345678900010"})
    assert resp2.status_code == 200
    assert resp2.json()["nom"] == "Test SARL"
