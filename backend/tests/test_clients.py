"""Tests module Clients — Phase 1."""
import pytest


@pytest.mark.asyncio
async def test_list_clients_empty(client):
    resp = await client.get("/api/clients")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 0
    assert data["items"] == []


@pytest.mark.asyncio
async def test_create_client(client):
    payload = {"nom": "Dupont SA", "email": "contact@dupont.fr", "ville": "Paris", "code_postal": "75001"}
    resp = await client.post("/api/clients", json=payload)
    assert resp.status_code == 201
    data = resp.json()
    assert data["nom"] == "Dupont SA"
    assert "id" in data


@pytest.mark.asyncio
async def test_get_client_not_found(client):
    resp = await client.get("/api/clients/000000000000000000000000")
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_update_client(client):
    # Créer
    r = await client.post("/api/clients", json={"nom": "Client Test"})
    cid = r.json()["id"]
    # Modifier
    resp = await client.patch(f"/api/clients/{cid}", json={"nom": "Client Modifié", "ville": "Lyon"})
    assert resp.status_code == 200
    assert resp.json()["nom"] == "Client Modifié"


@pytest.mark.asyncio
async def test_delete_client(client):
    r = await client.post("/api/clients", json={"nom": "À supprimer"})
    cid = r.json()["id"]
    resp = await client.delete(f"/api/clients/{cid}")
    assert resp.status_code == 204
    resp2 = await client.get(f"/api/clients/{cid}")
    assert resp2.status_code == 404


@pytest.mark.asyncio
async def test_search_clients(client):
    await client.post("/api/clients", json={"nom": "Dupont SA"})
    await client.post("/api/clients", json={"nom": "Martin SARL"})
    resp = await client.get("/api/clients?q=Dupont")
    data = resp.json()
    assert data["total"] == 1
    assert data["items"][0]["nom"] == "Dupont SA"
