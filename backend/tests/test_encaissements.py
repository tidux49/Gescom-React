"""Tests module Encaissements — Phase 5."""
import pytest


@pytest.mark.asyncio
async def test_list_encaissements_empty(client):
    resp = await client.get("/api/encaissements")
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_balance_clients(client):
    resp = await client.get("/api/encaissements/balance")
    assert resp.status_code == 200
