"""Tests module Paramètres — Phase 5."""
import pytest


@pytest.mark.asyncio
async def test_taux_tva_crud(client):
    # Créer — champ requis : "designation" (pas "libelle")
    resp = await client.post("/api/taux-tva", json={"code": "TVA20", "taux": 20.0, "designation": "TVA 20%"})
    assert resp.status_code in (200, 201)
    # Lister
    resp2 = await client.get("/api/taux-tva")
    assert resp2.status_code == 200
    codes = [t["code"] for t in resp2.json()]
    assert "TVA20" in codes


@pytest.mark.asyncio
async def test_modes_reglement_crud(client):
    # Champ requis : "designation" (pas "libelle"), pas de champ "actif" dans le schéma
    resp = await client.post("/api/modes-reglement", json={"code": "VIR", "designation": "Virement"})
    assert resp.status_code in (200, 201)
    resp2 = await client.get("/api/modes-reglement")
    assert resp2.status_code == 200


@pytest.mark.asyncio
async def test_societe_get_set(client):
    resp = await client.get("/api/societe")
    assert resp.status_code == 200
    # Le champ s'appelle "raison_sociale" (pas "nom") dans SocieteIn
    resp2 = await client.put("/api/societe", json={"raison_sociale": "Test SARL", "siret": "12345678900010"})
    assert resp2.status_code == 200
    assert resp2.json()["raison_sociale"] == "Test SARL"
