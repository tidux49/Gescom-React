"""Tests module Statistiques — Phase 5."""
import pytest


@pytest.mark.asyncio
async def test_statistiques_ca(client):
    resp = await client.get("/api/stats/ca-mensuel")
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_statistiques_articles(client):
    resp = await client.get("/api/stats/top-articles")
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_statistiques_clients(client):
    resp = await client.get("/api/stats/top-clients")
    assert resp.status_code == 200
