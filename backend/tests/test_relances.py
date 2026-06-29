"""Tests module Relances — Phase 4."""
import pytest


@pytest.mark.asyncio
async def test_list_relances(client):
    resp = await client.get("/api/relances")
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_niveaux_relance(client):
    resp = await client.get("/api/relances/niveaux")
    assert resp.status_code == 200
    data = resp.json()
    assert isinstance(data, list)
