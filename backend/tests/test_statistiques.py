"""Tests module Statistiques — Phase 5."""
import pytest


@pytest.mark.asyncio
async def test_statistiques_ca(client):
    resp = await client.get("/api/statistiques/ca")
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_statistiques_articles(client):
    resp = await client.get("/api/statistiques/articles")
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_statistiques_clients(client):
    resp = await client.get("/api/statistiques/clients")
    assert resp.status_code == 200
