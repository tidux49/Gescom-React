"""Tests module Relances — Phase 4."""
import pytest


@pytest.mark.asyncio
async def test_list_relances(client):
    """Vérifie que la liste des factures impayées / en retard est accessible."""
    resp = await client.get("/api/relances/impayes")
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_niveaux_relance(client):
    resp = await client.get("/api/relances/niveaux")
    assert resp.status_code == 200
    data = resp.json()
    # La réponse est {"niveaux": [...]}
    assert "niveaux" in data
    assert isinstance(data["niveaux"], list)
