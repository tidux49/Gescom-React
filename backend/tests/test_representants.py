"""Tests module Représentants & Tables de commission — Phase 10.

Couvre :
  - CRUD /api/representants
  - CRUD /api/tables-commission
  - Blocage suppression représentant si référencé dans des factures
  - Reset table_calcul_code des représentants lors de la suppression d'une table
  - Validation de la table de calcul lors de la création/modification d'un représentant
"""
import pytest


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

TABLE_PAYLOAD = {
    "code": "STANDARD",
    "designation": "Table standard",
    "inclure_transport": False,
    "lignes": [
        {"type": "global", "article_code": "", "article_designation": "",
         "de": 0, "a": 9999999, "pourcentage": 5.0, "fixe": 0, "ligne": 0},
    ],
}

REP_PAYLOAD = {
    "code": "REP01",
    "nom": "Jean Dupont",
    "telephone": "0600000001",
    "email": "jean@example.com",
    "adresse": "1 rue de la Paix, Paris",
    "table_calcul_code": "",
    "actif": True,
}


# ─────────────────────────────────────────────────────────────────────────────
# CRUD — Représentants
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_list_representants_empty(client):
    resp = await client.get("/api/representants")
    assert resp.status_code == 200
    assert resp.json() == []


@pytest.mark.asyncio
async def test_create_representant(client):
    resp = await client.post("/api/representants", json=REP_PAYLOAD)
    assert resp.status_code == 201
    data = resp.json()
    assert data["code"] == "REP01"
    assert data["nom"] == "Jean Dupont"
    assert data["actif"] is True
    assert "id" in data
    assert "created_at" in data


@pytest.mark.asyncio
async def test_create_representant_code_majuscule(client):
    """Le code est automatiquement mis en majuscules."""
    payload = {**REP_PAYLOAD, "code": "rep02"}
    resp = await client.post("/api/representants", json=payload)
    assert resp.status_code == 201
    assert resp.json()["code"] == "REP02"


@pytest.mark.asyncio
async def test_create_representant_duplicate_code(client):
    await client.post("/api/representants", json=REP_PAYLOAD)
    resp = await client.post("/api/representants", json=REP_PAYLOAD)
    assert resp.status_code == 409


@pytest.mark.asyncio
async def test_create_representant_invalid_table(client):
    """Création avec une table de calcul inexistante → 404."""
    payload = {**REP_PAYLOAD, "table_calcul_code": "INEXISTANTE"}
    resp = await client.post("/api/representants", json=payload)
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_create_representant_with_valid_table(client):
    """Création avec une table de calcul existante → 201."""
    await client.post("/api/tables-commission", json=TABLE_PAYLOAD)
    payload = {**REP_PAYLOAD, "table_calcul_code": "STANDARD"}
    resp = await client.post("/api/representants", json=payload)
    assert resp.status_code == 201
    assert resp.json()["table_calcul_code"] == "STANDARD"


@pytest.mark.asyncio
async def test_get_representant(client):
    await client.post("/api/representants", json=REP_PAYLOAD)
    resp = await client.get("/api/representants/REP01")
    assert resp.status_code == 200
    assert resp.json()["nom"] == "Jean Dupont"


@pytest.mark.asyncio
async def test_get_representant_case_insensitive(client):
    """Le code en paramètre est insensible à la casse."""
    await client.post("/api/representants", json=REP_PAYLOAD)
    resp = await client.get("/api/representants/rep01")
    assert resp.status_code == 200
    assert resp.json()["code"] == "REP01"


@pytest.mark.asyncio
async def test_get_representant_not_found(client):
    resp = await client.get("/api/representants/INCONNU")
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_update_representant(client):
    await client.post("/api/representants", json=REP_PAYLOAD)
    resp = await client.put("/api/representants/REP01", json={
        "nom": "Jean Martin",
        "telephone": "0611111111",
    })
    assert resp.status_code == 200
    data = resp.json()
    assert data["nom"] == "Jean Martin"
    assert data["telephone"] == "0611111111"
    # Les autres champs sont inchangés
    assert data["email"] == "jean@example.com"


@pytest.mark.asyncio
async def test_update_representant_actif(client):
    await client.post("/api/representants", json=REP_PAYLOAD)
    resp = await client.put("/api/representants/REP01", json={"actif": False})
    assert resp.status_code == 200
    assert resp.json()["actif"] is False


@pytest.mark.asyncio
async def test_update_representant_table_invalide(client):
    """Mise à jour avec une table inexistante → 404."""
    await client.post("/api/representants", json=REP_PAYLOAD)
    resp = await client.put("/api/representants/REP01", json={"table_calcul_code": "BIDON"})
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_update_representant_not_found(client):
    resp = await client.put("/api/representants/INCONNU", json={"nom": "X"})
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_delete_representant(client):
    await client.post("/api/representants", json=REP_PAYLOAD)
    resp = await client.delete("/api/representants/REP01")
    assert resp.status_code == 204
    # Vérifie que le représentant n'existe plus
    resp2 = await client.get("/api/representants/REP01")
    assert resp2.status_code == 404


@pytest.mark.asyncio
async def test_delete_representant_not_found(client):
    resp = await client.delete("/api/representants/INCONNU")
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_delete_representant_referenced_in_facture(client, mock_db):
    """Suppression bloquée si le représentant est référencé dans une facture."""
    await client.post("/api/representants", json=REP_PAYLOAD)
    # Insérer une facture référençant le représentant
    await mock_db.factures.insert_one({
        "numero": "F2024-0001",
        "code_representant": "REP01",
        "statut": "emise",
        "total_ht": 1000.0,
    })
    resp = await client.delete("/api/representants/REP01")
    assert resp.status_code == 409
    assert "factures" in resp.json()["detail"]


@pytest.mark.asyncio
async def test_delete_representant_referenced_in_commande(client, mock_db):
    """Suppression bloquée si le représentant est référencé dans une commande."""
    await client.post("/api/representants", json=REP_PAYLOAD)
    await mock_db.commandes.insert_one({
        "numero": "C2024-0001",
        "code_representant": "REP01",
    })
    resp = await client.delete("/api/representants/REP01")
    assert resp.status_code == 409


@pytest.mark.asyncio
async def test_list_representants_filtre_q(client):
    await client.post("/api/representants", json=REP_PAYLOAD)
    await client.post("/api/representants", json={**REP_PAYLOAD, "code": "REP02", "nom": "Marie Curie"})
    # Recherche par nom
    resp = await client.get("/api/representants?q=curie")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 1
    assert data[0]["nom"] == "Marie Curie"


@pytest.mark.asyncio
async def test_list_representants_filtre_actif(client):
    await client.post("/api/representants", json=REP_PAYLOAD)
    await client.post("/api/representants", json={**REP_PAYLOAD, "code": "REP02", "nom": "Inactif", "actif": False})
    resp = await client.get("/api/representants?actif=true")
    assert resp.status_code == 200
    data = resp.json()
    assert all(r["actif"] for r in data)
    assert len(data) == 1


@pytest.mark.asyncio
async def test_list_representants_tri_nom(client):
    """Les représentants sont triés par nom."""
    await client.post("/api/representants", json={**REP_PAYLOAD, "code": "REP02", "nom": "Zoro"})
    await client.post("/api/representants", json={**REP_PAYLOAD, "code": "REP01", "nom": "Albert"})
    resp = await client.get("/api/representants")
    assert resp.status_code == 200
    noms = [r["nom"] for r in resp.json()]
    assert noms == sorted(noms)


# ─────────────────────────────────────────────────────────────────────────────
# CRUD — Tables de commission (ENTETE_COMMISSION + LGCOMMISSION)
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_list_tables_commission_empty(client):
    resp = await client.get("/api/tables-commission")
    assert resp.status_code == 200
    assert resp.json() == []


@pytest.mark.asyncio
async def test_create_table_commission(client):
    resp = await client.post("/api/tables-commission", json=TABLE_PAYLOAD)
    assert resp.status_code == 201
    data = resp.json()
    assert data["code"] == "STANDARD"
    assert data["designation"] == "Table standard"
    assert data["inclure_transport"] is False
    assert len(data["lignes"]) == 1
    assert data["lignes"][0]["type"] == "global"
    assert data["lignes"][0]["pourcentage"] == 5.0
    assert "id" in data


@pytest.mark.asyncio
async def test_create_table_commission_code_majuscule(client):
    payload = {**TABLE_PAYLOAD, "code": "premium"}
    resp = await client.post("/api/tables-commission", json=payload)
    assert resp.status_code == 201
    assert resp.json()["code"] == "PREMIUM"


@pytest.mark.asyncio
async def test_create_table_commission_duplicate_code(client):
    await client.post("/api/tables-commission", json=TABLE_PAYLOAD)
    resp = await client.post("/api/tables-commission", json=TABLE_PAYLOAD)
    assert resp.status_code == 409


@pytest.mark.asyncio
async def test_create_table_commission_avec_paliers_article_et_global(client):
    """Table avec paliers article ET global."""
    payload = {
        "code": "MIXTE",
        "designation": "Table mixte",
        "inclure_transport": True,
        "lignes": [
            {"type": "article", "article_code": "ART001", "article_designation": "Produit A",
             "de": 0, "a": 500, "pourcentage": 3.0, "fixe": 0, "ligne": 0},
            {"type": "article", "article_code": "ART001", "article_designation": "Produit A",
             "de": 500.01, "a": 9999999, "pourcentage": 5.0, "fixe": 0, "ligne": 1},
            {"type": "global", "article_code": "", "article_designation": "",
             "de": 0, "a": 9999999, "pourcentage": 2.0, "fixe": 0, "ligne": 2},
        ],
    }
    resp = await client.post("/api/tables-commission", json=payload)
    assert resp.status_code == 201
    data = resp.json()
    assert len(data["lignes"]) == 3
    articles = [l for l in data["lignes"] if l["type"] == "article"]
    globaux  = [l for l in data["lignes"] if l["type"] == "global"]
    assert len(articles) == 2
    assert len(globaux)  == 1


@pytest.mark.asyncio
async def test_get_table_commission(client):
    await client.post("/api/tables-commission", json=TABLE_PAYLOAD)
    resp = await client.get("/api/tables-commission/STANDARD")
    assert resp.status_code == 200
    assert resp.json()["code"] == "STANDARD"


@pytest.mark.asyncio
async def test_get_table_commission_not_found(client):
    resp = await client.get("/api/tables-commission/BIDON")
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_update_table_commission_designation(client):
    await client.post("/api/tables-commission", json=TABLE_PAYLOAD)
    resp = await client.put("/api/tables-commission/STANDARD", json={
        "designation": "Table modifiée",
        "inclure_transport": True,
    })
    assert resp.status_code == 200
    data = resp.json()
    assert data["designation"] == "Table modifiée"
    assert data["inclure_transport"] is True


@pytest.mark.asyncio
async def test_update_table_commission_lignes(client):
    """Mise à jour des lignes de paliers."""
    await client.post("/api/tables-commission", json=TABLE_PAYLOAD)
    nouvelles_lignes = [
        {"type": "global", "article_code": "", "article_designation": "",
         "de": 0, "a": 1000, "pourcentage": 3.0, "fixe": 0, "ligne": 0},
        {"type": "global", "article_code": "", "article_designation": "",
         "de": 1000.01, "a": 9999999, "pourcentage": 6.0, "fixe": 0, "ligne": 1},
    ]
    resp = await client.put("/api/tables-commission/STANDARD", json={"lignes": nouvelles_lignes})
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["lignes"]) == 2
    assert data["lignes"][0]["pourcentage"] == 3.0
    assert data["lignes"][1]["pourcentage"] == 6.0


@pytest.mark.asyncio
async def test_update_table_commission_not_found(client):
    resp = await client.put("/api/tables-commission/BIDON", json={"designation": "X"})
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_delete_table_commission(client):
    await client.post("/api/tables-commission", json=TABLE_PAYLOAD)
    resp = await client.delete("/api/tables-commission/STANDARD")
    assert resp.status_code == 204
    resp2 = await client.get("/api/tables-commission/STANDARD")
    assert resp2.status_code == 404


@pytest.mark.asyncio
async def test_delete_table_commission_not_found(client):
    resp = await client.delete("/api/tables-commission/BIDON")
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_delete_table_commission_reset_representants(client):
    """
    Suppression d'une table → les représentants liés voient leur
    table_calcul_code remis à "" (miroir du BT_SUPPRIMER WLangage).
    """
    await client.post("/api/tables-commission", json=TABLE_PAYLOAD)
    await client.post("/api/representants", json={**REP_PAYLOAD, "table_calcul_code": "STANDARD"})

    # Vérifier l'état avant suppression
    avant = await client.get("/api/representants/REP01")
    assert avant.json()["table_calcul_code"] == "STANDARD"

    # Supprimer la table
    await client.delete("/api/tables-commission/STANDARD")

    # Le représentant doit avoir table_calcul_code = ""
    apres = await client.get("/api/representants/REP01")
    assert apres.status_code == 200
    assert apres.json()["table_calcul_code"] == ""


@pytest.mark.asyncio
async def test_list_tables_commission_filtre_q(client):
    await client.post("/api/tables-commission", json=TABLE_PAYLOAD)
    await client.post("/api/tables-commission", json={**TABLE_PAYLOAD, "code": "PREMIUM", "designation": "Table premium"})
    resp = await client.get("/api/tables-commission?q=premium")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 1
    assert data[0]["code"] == "PREMIUM"


@pytest.mark.asyncio
async def test_list_tables_commission_tri_code(client):
    """Les tables sont triées par code."""
    await client.post("/api/tables-commission", json={**TABLE_PAYLOAD, "code": "ZZZ", "designation": "Z"})
    await client.post("/api/tables-commission", json={**TABLE_PAYLOAD, "code": "AAA", "designation": "A"})
    resp = await client.get("/api/tables-commission")
    codes = [t["code"] for t in resp.json()]
    assert codes == sorted(codes)
