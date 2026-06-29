"""Tests module Fournisseurs — Phase 4."""
import pytest


@pytest.mark.asyncio
async def test_create_fournisseur(client):
    resp = await client.post("/api/fournisseurs", json={"code": "FOUR001", "nom": "Semencier Dupont"})
    assert resp.status_code == 201
    data = resp.json()
    assert data["code"] == "FOUR001"


@pytest.mark.asyncio
async def test_fournisseur_code_unique(client):
    await client.post("/api/fournisseurs", json={"code": "FOUR_DUP", "nom": "F1"})
    resp = await client.post("/api/fournisseurs", json={"code": "FOUR_DUP", "nom": "F2"})
    assert resp.status_code in (409, 422)


@pytest.mark.asyncio
async def test_list_fournisseurs(client):
    await client.post("/api/fournisseurs", json={"code": "FA", "nom": "Fourni A"})
    resp = await client.get("/api/fournisseurs")
    assert resp.status_code == 200
    assert resp.json()["total"] >= 1
