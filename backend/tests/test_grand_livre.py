"""Tests module Grand Livre — Phase 11.

Couvre :
  - GET /api/grand-livre (sans données)
  - Lignes DEBIT : factures (statut != annulee)
  - Lignes CREDIT : encaissements
  - Lignes CREDIT : avoirs (statut != annule)
  - Exclusion des factures annulées
  - Exclusion des avoirs annulés
  - Calcul du solde progressif cumulé
  - Tri chronologique : factures avant encaissements à la même date
  - Filtre client_id
  - Filtres date_debut et date_fin
  - Structure de la réponse (solde_final, nb_lignes, lignes)
"""
import pytest


# ─────────────────────────────────────────────────────────────────────────────
# Données de test
# ─────────────────────────────────────────────────────────────────────────────

FAC_1 = {
    "numero": "F2024-0001",
    "client_id": "CLI01",
    "client_nom": "Acme SA",
    "date_emission": "2024-01-10",
    "total_ttc": 1200.0,
    "statut": "emise",
}

FAC_2 = {
    "numero": "F2024-0002",
    "client_id": "CLI02",
    "client_nom": "Beta SAS",
    "date_emission": "2024-02-05",
    "total_ttc": 800.0,
    "statut": "payee",
}

FAC_ANNULEE = {
    "numero": "F2024-0099",
    "client_id": "CLI01",
    "client_nom": "Acme SA",
    "date_emission": "2024-01-15",
    "total_ttc": 500.0,
    "statut": "annulee",
}

ENC_1 = {
    "reference":         "ENC-2024-0001",
    "client_id":         "CLI01",
    "client_nom":        "Acme SA",
    "date_encaissement": "2024-01-20",
    "mode_paiement":     "CHEQUE",
    "reference_banque":  "CHQ-12345",
    "montant":           600.0,
    "affectations":      [{"facture_numero": "F2024-0001", "montant": 600.0}],
}

AVOIR_1 = {
    "numero": "AV2024-0001",
    "client_id": "CLI02",
    "client_nom": "Beta SAS",
    "date_avoir": "2024-02-10",
    "total_ttc": 200.0,
    "statut": "emis",
}

AVOIR_ANNULE = {
    "numero": "AV2024-0099",
    "client_id": "CLI02",
    "client_nom": "Beta SAS",
    "date_avoir": "2024-02-12",
    "total_ttc": 100.0,
    "statut": "annule",
}


# ─────────────────────────────────────────────────────────────────────────────
# Tests
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_grand_livre_vide(client):
    """Grand livre sans données retourne une structure vide cohérente."""
    resp = await client.get("/api/grand-livre")
    assert resp.status_code == 200
    data = resp.json()
    assert data["nb_lignes"] == 0
    assert data["solde_final"] == 0.0
    assert data["lignes"] == []


@pytest.mark.asyncio
async def test_grand_livre_structure_reponse(client, mock_db):
    """La réponse contient bien les champs attendus."""
    await mock_db.factures.insert_one(FAC_1.copy())
    resp = await client.get("/api/grand-livre")
    assert resp.status_code == 200
    data = resp.json()
    assert "client_id"   in data
    assert "date_debut"  in data
    assert "date_fin"    in data
    assert "solde_final" in data
    assert "nb_lignes"   in data
    assert "lignes"      in data


@pytest.mark.asyncio
async def test_grand_livre_facture_debit(client, mock_db):
    """Une facture active génère une ligne DEBIT avec le montant TTC."""
    await mock_db.factures.insert_one(FAC_1.copy())
    resp = await client.get("/api/grand-livre")
    assert resp.status_code == 200
    lignes = resp.json()["lignes"]
    assert len(lignes) == 1
    lg = lignes[0]
    assert lg["type"]   == "facture"
    assert lg["piece"]  == "F2024-0001"
    assert lg["debit"]  == 1200.0
    assert lg["credit"] == 0.0


@pytest.mark.asyncio
async def test_grand_livre_facture_annulee_exclue(client, mock_db):
    """Les factures avec statut='annulee' ne doivent pas apparaître."""
    await mock_db.factures.insert_one(FAC_ANNULEE.copy())
    resp = await client.get("/api/grand-livre")
    assert resp.status_code == 200
    assert resp.json()["nb_lignes"] == 0


@pytest.mark.asyncio
async def test_grand_livre_encaissement_credit(client, mock_db):
    """Un encaissement génère une ligne CREDIT."""
    await mock_db.encaissements.insert_one(ENC_1.copy())
    resp = await client.get("/api/grand-livre")
    assert resp.status_code == 200
    lignes = resp.json()["lignes"]
    assert len(lignes) == 1
    lg = lignes[0]
    assert lg["type"]           == "encaissement"
    assert lg["credit"]         == 600.0
    assert lg["debit"]          == 0.0
    assert lg["mode_reglement"] == "CHEQUE"


@pytest.mark.asyncio
async def test_grand_livre_avoir_credit(client, mock_db):
    """Un avoir actif génère une ligne CREDIT."""
    await mock_db.avoirs.insert_one(AVOIR_1.copy())
    resp = await client.get("/api/grand-livre")
    assert resp.status_code == 200
    lignes = resp.json()["lignes"]
    assert len(lignes) == 1
    lg = lignes[0]
    assert lg["type"]   == "avoir"
    assert lg["credit"] == 200.0
    assert lg["debit"]  == 0.0


@pytest.mark.asyncio
async def test_grand_livre_avoir_annule_exclu(client, mock_db):
    """Les avoirs avec statut='annule' ne doivent pas apparaître."""
    await mock_db.avoirs.insert_one(AVOIR_ANNULE.copy())
    resp = await client.get("/api/grand-livre")
    assert resp.status_code == 200
    assert resp.json()["nb_lignes"] == 0


@pytest.mark.asyncio
async def test_grand_livre_solde_progressif(client, mock_db):
    """
    Solde courant cumulé : facture 1200 puis encaissement 600.
    Après facture → solde = 1200
    Après encaissement → solde = 1200 - 600 = 600
    """
    await mock_db.factures.insert_one(FAC_1.copy())
    await mock_db.encaissements.insert_one(ENC_1.copy())
    resp = await client.get("/api/grand-livre")
    assert resp.status_code == 200
    data = resp.json()
    lignes = data["lignes"]
    assert len(lignes) == 2
    # Facture (date 2024-01-10) avant encaissement (date 2024-01-20)
    assert lignes[0]["type"]  == "facture"
    assert lignes[0]["solde"] == 1200.0
    assert lignes[1]["type"]  == "encaissement"
    assert lignes[1]["solde"] == 600.0
    assert data["solde_final"] == 600.0


@pytest.mark.asyncio
async def test_grand_livre_solde_final_crediteur(client, mock_db):
    """Solde final négatif (crédit > débit) quand l'encaissement dépasse la facture."""
    fac = {**FAC_1, "total_ttc": 100.0}
    enc = {**ENC_1, "montant": 500.0}
    await mock_db.factures.insert_one(fac)
    await mock_db.encaissements.insert_one(enc)
    resp = await client.get("/api/grand-livre")
    assert resp.status_code == 200
    data = resp.json()
    assert data["solde_final"] == pytest.approx(-400.0)


@pytest.mark.asyncio
async def test_grand_livre_tri_meme_date(client, mock_db):
    """
    À la même date, les factures (DEBIT) apparaissent avant les encaissements
    (CREDIT), miroir du tri WLangage (type_priority=0 pour facture, 1 pour le reste).
    """
    fac = {**FAC_1, "date_emission": "2024-01-10"}
    enc = {**ENC_1, "date_encaissement": "2024-01-10"}
    await mock_db.factures.insert_one(fac)
    await mock_db.encaissements.insert_one(enc)
    resp = await client.get("/api/grand-livre")
    assert resp.status_code == 200
    lignes = resp.json()["lignes"]
    assert lignes[0]["type"] == "facture"
    assert lignes[1]["type"] == "encaissement"


@pytest.mark.asyncio
async def test_grand_livre_filtre_client_id(client, mock_db):
    """Le filtre client_id ne retourne que les lignes du client demandé."""
    await mock_db.factures.insert_one(FAC_1.copy())  # CLI01
    await mock_db.factures.insert_one(FAC_2.copy())  # CLI02
    resp = await client.get("/api/grand-livre?client_id=CLI01")
    assert resp.status_code == 200
    lignes = resp.json()["lignes"]
    assert len(lignes) == 1
    assert lignes[0]["client_id"] == "CLI01"


@pytest.mark.asyncio
async def test_grand_livre_filtre_date_debut(client, mock_db):
    """date_debut exclut les mouvements antérieurs."""
    await mock_db.factures.insert_one(FAC_1.copy())  # 2024-01-10
    await mock_db.factures.insert_one(FAC_2.copy())  # 2024-02-05
    resp = await client.get("/api/grand-livre?date_debut=2024-02-01")
    assert resp.status_code == 200
    lignes = resp.json()["lignes"]
    assert len(lignes) == 1
    assert lignes[0]["piece"] == "F2024-0002"


@pytest.mark.asyncio
async def test_grand_livre_filtre_date_fin(client, mock_db):
    """date_fin exclut les mouvements postérieurs."""
    await mock_db.factures.insert_one(FAC_1.copy())  # 2024-01-10
    await mock_db.factures.insert_one(FAC_2.copy())  # 2024-02-05
    resp = await client.get("/api/grand-livre?date_fin=2024-01-31")
    assert resp.status_code == 200
    lignes = resp.json()["lignes"]
    assert len(lignes) == 1
    assert lignes[0]["piece"] == "F2024-0001"


@pytest.mark.asyncio
async def test_grand_livre_filtre_date_periode(client, mock_db):
    """Combinaison date_debut + date_fin filtre les deux bornes."""
    await mock_db.factures.insert_one(FAC_1.copy())  # 2024-01-10
    await mock_db.factures.insert_one(FAC_2.copy())  # 2024-02-05
    await mock_db.avoirs.insert_one(AVOIR_1.copy())   # 2024-02-10
    resp = await client.get("/api/grand-livre?date_debut=2024-02-01&date_fin=2024-02-28")
    assert resp.status_code == 200
    lignes = resp.json()["lignes"]
    # FAC_2 + AVOIR_1 = 2 lignes
    assert len(lignes) == 2


@pytest.mark.asyncio
async def test_grand_livre_nb_lignes_coherent(client, mock_db):
    """nb_lignes correspond bien à la longueur du tableau lignes."""
    await mock_db.factures.insert_one(FAC_1.copy())
    await mock_db.encaissements.insert_one(ENC_1.copy())
    await mock_db.avoirs.insert_one(AVOIR_1.copy())
    resp = await client.get("/api/grand-livre")
    assert resp.status_code == 200
    data = resp.json()
    assert data["nb_lignes"] == len(data["lignes"])


@pytest.mark.asyncio
async def test_grand_livre_champs_ligne(client, mock_db):
    """Chaque ligne contient tous les champs requis."""
    await mock_db.encaissements.insert_one(ENC_1.copy())
    resp = await client.get("/api/grand-livre")
    assert resp.status_code == 200
    lg = resp.json()["lignes"][0]
    for champ in ("date", "type", "piece", "reference", "mode_reglement",
                  "num_cheque", "debit", "credit", "solde", "document_id",
                  "client_id", "client_nom"):
        assert champ in lg, f"Champ manquant : {champ}"
