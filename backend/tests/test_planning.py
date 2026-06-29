"""Tests module Planning & Tournées de livraison — Phase 14.

Couvre :
  Chauffeurs  : GET /api/chauffeurs, POST, GET /{code}, PUT, DELETE
  Véhicules   : GET /api/vehicules, POST, PUT, DELETE
  Tournées    : GET /api/tournees, POST, GET /{id}, PATCH, DELETE
  Planning    : GET /api/planning
  Prep.       : GET /api/planning/bls-disponibles, POST /api/planning/preparer

Miroir de :
  FEN_CHAUFFEUR_ET_IMMATRICULATION.wdw
  FI_TOURNEE.wdw
  FI_PLANNING.wdw
  FEN_PREP_PLANNING.wdw
"""
import pytest


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

async def _create_chauffeur(client, code="CH001", nom="Dupont", prenom="Jean"):
    resp = await client.post("/api/chauffeurs", json={
        "code": code, "nom": nom, "prenom": prenom,
        "telephone": "0600000001", "num_permis": "123456AB", "actif": True,
    })
    assert resp.status_code == 201, resp.text
    return resp.json()


async def _create_vehicule(client, immat="AB-123-CD", type_v="Fourgon", capacite=1500.0):
    resp = await client.post("/api/vehicules", json={
        "immatriculation": immat,
        "type_vehicule": type_v,
        "capacite_kg": capacite,
        "actif": True,
    })
    assert resp.status_code == 201, resp.text
    return resp.json()


async def _create_tournee(client, code_ch="CH001", date="2025-06-01", bl_ids=None):
    if bl_ids is None:
        bl_ids = []
    resp = await client.post("/api/tournees", json={
        "date_tournee": date,
        "chauffeur_code": code_ch,
        "immatriculation": "AB-123-CD",
        "bl_ids": bl_ids,
        "note": "test",
    })
    assert resp.status_code == 201, resp.text
    return resp.json()


# ═══════════════════════════════════════════════════════════════════════════
# CHAUFFEURS — FEN_CHAUFFEUR_ET_IMMATRICULATION (partie chauffeur)
# ═══════════════════════════════════════════════════════════════════════════

# 245
@pytest.mark.asyncio
async def test_chauffeurs_liste_vide(client):
    """Sans chauffeur, GET /api/chauffeurs retourne une liste vide."""
    resp = await client.get("/api/chauffeurs")
    assert resp.status_code == 200
    assert resp.json() == []


# 246
@pytest.mark.asyncio
async def test_chauffeur_creation(client):
    """POST /api/chauffeurs crée un chauffeur avec code unique."""
    c = await _create_chauffeur(client)
    assert c["code"] == "CH001"
    assert c["nom"] == "Dupont"
    assert c["actif"] is True
    assert "id" in c


# 247
@pytest.mark.asyncio
async def test_chauffeur_creation_champs_obligatoires(client):
    """POST sans code ou nom retourne 422."""
    resp = await client.post("/api/chauffeurs", json={"nom": "Martin"})
    assert resp.status_code == 422


# 248
@pytest.mark.asyncio
async def test_chauffeur_code_unique(client):
    """Deux chauffeurs avec le même code → 409."""
    await _create_chauffeur(client, code="CH001")
    resp = await client.post("/api/chauffeurs", json={
        "code": "CH001", "nom": "Autre", "actif": True,
    })
    assert resp.status_code == 409


# 249
@pytest.mark.asyncio
async def test_chauffeur_get_par_code(client):
    """GET /api/chauffeurs/{code} retourne le chauffeur."""
    await _create_chauffeur(client, code="CH002")
    resp = await client.get("/api/chauffeurs/CH002")
    assert resp.status_code == 200
    assert resp.json()["code"] == "CH002"


# 250
@pytest.mark.asyncio
async def test_chauffeur_get_inconnu(client):
    """GET /api/chauffeurs/INCONNU → 404."""
    resp = await client.get("/api/chauffeurs/INCONNU")
    assert resp.status_code == 404


# 251
@pytest.mark.asyncio
async def test_chauffeur_mise_a_jour(client):
    """PUT /api/chauffeurs/{code} met à jour les informations."""
    await _create_chauffeur(client, code="CH003")
    resp = await client.put("/api/chauffeurs/CH003", json={
        "code": "CH003", "nom": "Martin", "prenom": "Paul",
        "telephone": "0611111111", "num_permis": "NEWPERMIS", "actif": True,
    })
    assert resp.status_code == 200
    assert resp.json()["nom"] == "Martin"
    assert resp.json()["num_permis"] == "NEWPERMIS"


# 252
@pytest.mark.asyncio
async def test_chauffeur_filtre_actif(client):
    """?actif=true ne retourne que les chauffeurs actifs."""
    await _create_chauffeur(client, code="CH004")
    await client.put("/api/chauffeurs/CH004", json={
        "code": "CH004", "nom": "Inactif", "actif": False,
    })
    await _create_chauffeur(client, code="CH005")
    resp = await client.get("/api/chauffeurs?actif=true")
    assert resp.status_code == 200
    codes = [c["code"] for c in resp.json()]
    assert "CH004" not in codes
    assert "CH005" in codes


# 253
@pytest.mark.asyncio
async def test_chauffeur_suppression(client):
    """DELETE /api/chauffeurs/{code} supprime le chauffeur (204)."""
    await _create_chauffeur(client, code="CH006")
    resp = await client.delete("/api/chauffeurs/CH006")
    assert resp.status_code == 204
    assert (await client.get("/api/chauffeurs/CH006")).status_code == 404


# 254
@pytest.mark.asyncio
async def test_chauffeur_suppression_inconnu(client):
    """DELETE sur un code inexistant → 404."""
    resp = await client.delete("/api/chauffeurs/INCONNU")
    assert resp.status_code == 404


# ═══════════════════════════════════════════════════════════════════════════
# VÉHICULES — FEN_CHAUFFEUR_ET_IMMATRICULATION (partie immatriculations)
# ═══════════════════════════════════════════════════════════════════════════

# 255
@pytest.mark.asyncio
async def test_vehicules_liste_vide(client):
    """Sans véhicule, GET /api/vehicules retourne une liste vide."""
    resp = await client.get("/api/vehicules")
    assert resp.status_code == 200
    assert resp.json() == []


# 256
@pytest.mark.asyncio
async def test_vehicule_creation(client):
    """POST /api/vehicules crée un véhicule."""
    v = await _create_vehicule(client)
    assert v["immatriculation"] == "AB-123-CD"
    assert v["capacite_kg"] == 1500.0
    assert "id" in v


# 257
@pytest.mark.asyncio
async def test_vehicule_immat_unique(client):
    """Deux véhicules avec la même immatriculation → 409."""
    await _create_vehicule(client, immat="XY-456-ZW")
    resp = await client.post("/api/vehicules", json={
        "immatriculation": "XY-456-ZW", "actif": True,
    })
    assert resp.status_code == 409


# 258
@pytest.mark.asyncio
async def test_vehicule_mise_a_jour(client):
    """PUT /api/vehicules/{immat} met à jour les données."""
    await _create_vehicule(client, immat="BB-111-CC")
    resp = await client.put("/api/vehicules/BB-111-CC", json={
        "immatriculation": "BB-111-CC",
        "type_vehicule": "Camion",
        "capacite_kg": 5000.0,
        "actif": True,
    })
    assert resp.status_code == 200
    assert resp.json()["type_vehicule"] == "Camion"
    assert resp.json()["capacite_kg"] == 5000.0


# 259
@pytest.mark.asyncio
async def test_vehicule_suppression(client):
    """DELETE /api/vehicules/{immat} → 204."""
    await _create_vehicule(client, immat="DD-222-EE")
    resp = await client.delete("/api/vehicules/DD-222-EE")
    assert resp.status_code == 204


# 260
@pytest.mark.asyncio
async def test_vehicule_suppression_inconnu(client):
    """DELETE sur immatriculation inexistante → 404."""
    resp = await client.delete("/api/vehicules/INCONNU")
    assert resp.status_code == 404


# ═══════════════════════════════════════════════════════════════════════════
# TOURNÉES — FI_TOURNEE.wdw
# ═══════════════════════════════════════════════════════════════════════════

# 261
@pytest.mark.asyncio
async def test_tournees_liste_vide(client):
    """Sans tournée, la liste retourne total=0."""
    resp = await client.get("/api/tournees")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 0
    assert data["items"] == []


# 262
@pytest.mark.asyncio
async def test_tournee_creation(client):
    """POST /api/tournees crée une tournée avec numéro auto."""
    await _create_chauffeur(client)
    t = await _create_tournee(client)
    assert "numero" in t
    assert t["numero"].startswith("TRN-")
    assert t["statut"] == "brouillon"
    assert "id" in t


# 263
@pytest.mark.asyncio
async def test_tournee_creation_chauffeur_inconnu(client):
    """Créer une tournée avec un chauffeur inexistant → 404."""
    resp = await client.post("/api/tournees", json={
        "date_tournee": "2025-06-01",
        "chauffeur_code": "INCONNU",
        "bl_ids": [],
    })
    assert resp.status_code == 404


# 264
@pytest.mark.asyncio
async def test_tournee_creation_sans_date(client):
    """Créer une tournée sans date → 400 ou 422."""
    await _create_chauffeur(client)
    resp = await client.post("/api/tournees", json={
        "date_tournee": "",
        "chauffeur_code": "CH001",
        "bl_ids": [],
    })
    assert resp.status_code in (400, 422)


# 265
@pytest.mark.asyncio
async def test_tournee_numerotation_sequentielle(client):
    """Deux tournées dans le même mois ont des numéros séquentiels."""
    await _create_chauffeur(client)
    t1 = await _create_tournee(client, date="2025-06-01")
    t2 = await _create_tournee(client, date="2025-06-02")
    n1 = int(t1["numero"].split("-")[-1])
    n2 = int(t2["numero"].split("-")[-1])
    assert n2 == n1 + 1


# 266
@pytest.mark.asyncio
async def test_tournee_get(client):
    """GET /api/tournees/{id} retourne la tournée."""
    await _create_chauffeur(client)
    t = await _create_tournee(client)
    resp = await client.get(f"/api/tournees/{t['id']}")
    assert resp.status_code == 200
    assert resp.json()["id"] == t["id"]


# 267
@pytest.mark.asyncio
async def test_tournee_get_inconnu(client):
    """GET sur un id inexistant → 400 ou 404."""
    resp = await client.get("/api/tournees/000000000000000000000000")
    assert resp.status_code in (400, 404)


# 268
@pytest.mark.asyncio
async def test_tournee_patch_statut(client):
    """PATCH /api/tournees/{id} peut changer le statut."""
    await _create_chauffeur(client)
    t = await _create_tournee(client)
    resp = await client.patch(f"/api/tournees/{t['id']}", json={"statut": "confirmee"})
    assert resp.status_code == 200
    assert resp.json()["statut"] == "confirmee"


# 269
@pytest.mark.asyncio
async def test_tournee_patch_livree_bloque(client):
    """Une tournée livrée ne peut plus être modifiée → 409."""
    await _create_chauffeur(client)
    t = await _create_tournee(client)
    await client.patch(f"/api/tournees/{t['id']}", json={"statut": "livree"})
    resp = await client.patch(f"/api/tournees/{t['id']}", json={"statut": "confirmee"})
    assert resp.status_code == 409


# 270
@pytest.mark.asyncio
async def test_tournee_suppression_brouillon(client):
    """Supprimer une tournée en brouillon → 204."""
    await _create_chauffeur(client)
    t = await _create_tournee(client)
    resp = await client.delete(f"/api/tournees/{t['id']}")
    assert resp.status_code == 204


# 271
@pytest.mark.asyncio
async def test_tournee_suppression_confirmee_bloque(client):
    """Supprimer une tournée confirmée → 409."""
    await _create_chauffeur(client)
    t = await _create_tournee(client)
    await client.patch(f"/api/tournees/{t['id']}", json={"statut": "confirmee"})
    resp = await client.delete(f"/api/tournees/{t['id']}")
    assert resp.status_code == 409


# 272
@pytest.mark.asyncio
async def test_tournees_filtre_statut(client):
    """?statut= filtre les tournées par statut."""
    await _create_chauffeur(client)
    t = await _create_tournee(client, date="2025-07-01")
    await client.patch(f"/api/tournees/{t['id']}", json={"statut": "confirmee"})
    await _create_tournee(client, date="2025-07-02")  # reste brouillon
    resp = await client.get("/api/tournees?statut=confirmee")
    assert resp.status_code == 200
    assert resp.json()["total"] == 1
    assert resp.json()["items"][0]["statut"] == "confirmee"


# 273
@pytest.mark.asyncio
async def test_tournees_filtre_date(client):
    """?date_debut=&date_fin= filtre les tournées par période."""
    await _create_chauffeur(client)
    await _create_tournee(client, date="2025-01-10")
    await _create_tournee(client, date="2025-06-15")
    resp = await client.get("/api/tournees?date_debut=2025-06-01&date_fin=2025-06-30")
    assert resp.status_code == 200
    assert resp.json()["total"] == 1


# 274
@pytest.mark.asyncio
async def test_tournee_bl_ids_enregistres(client):
    """Les bl_ids passés à la création sont persistés."""
    await _create_chauffeur(client)
    t = await _create_tournee(client, bl_ids=["aabbccddeeff001122334455"])
    assert "aabbccddeeff001122334455" in t["bl_ids"]


# 275
@pytest.mark.asyncio
async def test_tournee_nb_bls_calcule(client):
    """nb_bls reflète le nombre de bl_ids."""
    await _create_chauffeur(client)
    t = await _create_tournee(client, bl_ids=["aabbcc001122334455667788", "aabbcc998877665544332211"])
    assert t["nb_bls"] == 2


# ═══════════════════════════════════════════════════════════════════════════
# PLANNING — FI_PLANNING.wdw
# ═══════════════════════════════════════════════════════════════════════════

# 276
@pytest.mark.asyncio
async def test_planning_semaine_courante(client):
    """GET /api/planning sans paramètre retourne la semaine courante."""
    resp = await client.get("/api/planning")
    assert resp.status_code == 200
    data = resp.json()
    assert "date_debut" in data
    assert "date_fin" in data
    assert "jours" in data
    assert "nb_bl_disponibles" in data


# 277
@pytest.mark.asyncio
async def test_planning_avec_dates(client):
    """GET /api/planning?date_debut=&date_fin= respecte la période."""
    resp = await client.get("/api/planning?date_debut=2025-06-01&date_fin=2025-06-07")
    assert resp.status_code == 200
    data = resp.json()
    assert data["date_debut"] == "2025-06-01"
    assert data["date_fin"] == "2025-06-07"


# 278
@pytest.mark.asyncio
async def test_planning_agregation_par_jour(client):
    """Les tournées sont regroupées par date dans la réponse planning."""
    await _create_chauffeur(client)
    await _create_tournee(client, date="2025-08-01")
    await _create_tournee(client, date="2025-08-01")
    await _create_tournee(client, date="2025-08-02")
    resp = await client.get("/api/planning?date_debut=2025-08-01&date_fin=2025-08-02")
    assert resp.status_code == 200
    jours = {j["date"]: j for j in resp.json()["jours"]}
    assert jours["2025-08-01"]["nb_tournees"] == 2
    assert jours["2025-08-02"]["nb_tournees"] == 1


# ═══════════════════════════════════════════════════════════════════════════
# PRÉPARATION PLANNING — FEN_PREP_PLANNING.wdw
# ═══════════════════════════════════════════════════════════════════════════

# 279
@pytest.mark.asyncio
async def test_bls_disponibles_liste(client):
    """GET /api/planning/bls-disponibles retourne une liste."""
    resp = await client.get("/api/planning/bls-disponibles")
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)


# 280
@pytest.mark.asyncio
async def test_preparer_planning_sans_bl(client):
    """POST /api/planning/preparer sans BL → 400."""
    await _create_chauffeur(client)
    resp = await client.post("/api/planning/preparer", json={
        "date_debut": "2025-06-01",
        "date_fin": "2025-06-07",
        "chauffeur_code": "CH001",
        "bl_ids": [],
    })
    assert resp.status_code == 400


# 281
@pytest.mark.asyncio
async def test_preparer_planning_chauffeur_inconnu(client):
    """POST /api/planning/preparer avec chauffeur inconnu → 404."""
    resp = await client.post("/api/planning/preparer", json={
        "date_debut": "2025-06-01",
        "date_fin": "2025-06-07",
        "chauffeur_code": "INCONNU",
        "bl_ids": ["aabb001122334455667788cc"],
    })
    assert resp.status_code == 404


# 282
@pytest.mark.asyncio
async def test_preparer_planning_cree_tournee(client):
    """POST /api/planning/preparer crée une tournée confirmée."""
    await _create_chauffeur(client)
    resp = await client.post("/api/planning/preparer", json={
        "date_debut": "2025-09-01",
        "date_fin": "2025-09-07",
        "chauffeur_code": "CH001",
        "immatriculation": "AB-123-CD",
        "bl_ids": ["aabb001122334455667788cc"],
        "note": "Tournée test",
    })
    assert resp.status_code == 201
    data = resp.json()
    assert data["statut"] == "confirmee"
    assert data["numero"].startswith("TRN-")
    assert "aabb001122334455667788cc" in data["bl_ids"]
