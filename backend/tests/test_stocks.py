"""Tests module Stocks — Phase 6."""
import pytest


@pytest.mark.asyncio
async def test_list_stocks(client):
    resp = await client.get("/api/stocks")
    assert resp.status_code == 200
    data = resp.json()
    assert "items" in data or isinstance(data, list)
