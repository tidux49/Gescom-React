"""Tests module Familles clients — Phase 9."""
import pytest


@pytest.mark.asyncio
async def test_create_famille_client(client):
    resp = await client.post("/api/familles-clients", json={
        "code": "PART", "libelle": "Particuliers",
        "relance": True, "releve_facture": False,
    })
    assert resp.status_code == 201
    data = resp.json()
    assert data["code"] == "PART"
    assert data["relance"] is True


@pytest.mark.asyncio
async def test_famille_client_code_unique(client):
    await client.post("/api/familles-clients", json={"code": "PRO", "libelle": "Professionnels"})
    resp = await client.post("/api/familles-clients", json={"code": "PRO", "libelle": "Doublon"})
    assert resp.status_code == 409


@pytest.mark.asyncio
async def test_delete_famille_client_blocked(client):
    r = await client.post("/api/familles-clients", json={"code": "FAM_CLT", "libelle": "Famille liée"})
    fid = r.json()["id"]
    # Créer un client avec cette famille
    await client.post("/api/clients", json={"nom": "Client lié", "code_famille": "FAM_CLT"})
    resp = await client.delete(f"/api/familles-clients/{fid}")
    assert resp.status_code == 409


@pytest.mark.asyncio
async def test_list_familles_clients(client):
    await client.post("/api/familles-clients", json={"code": "A", "libelle": "A"})
    await client.post("/api/familles-clients", json={"code": "B", "libelle": "B"})
    resp = await client.get("/api/familles-clients")
    assert resp.status_code == 200
    assert len(resp.json()) >= 2
