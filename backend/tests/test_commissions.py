"""Tests module Calcul & Paiement des commissions — Phase 10.

Couvre :
  - Logique de calcul pure (_calculer_commission_ligne, _calculer_commission_facture)
  - GET  /api/commissions/calculer  — commissions dues sur les factures non commissionnées
  - GET  /api/commissions           — liste des paiements enregistrés
  - POST /api/commissions           — enregistrement d'un paiement + marquage des factures
  - GET  /api/commissions/{id}      — détail d'un paiement avec les factures liées
  - DELETE /api/commissions/{id}    — suppression + décommissionnement des factures
"""
import pytest
from bson import ObjectId

from app.routes.commissions import _calculer_commission_ligne, _calculer_commission_facture


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

def _palier(de, a, pourcentage=0.0, fixe=0.0, type_="global", article_code=""):
    return {
        "type": type_,
        "article_code": article_code,
        "de": de,
        "a": a,
        "pourcentage": pourcentage,
        "fixe": fixe,
        "ligne": 0,
    }


async def _creer_representant(client, code="REP01", nom="Jean Dupont", table_code=""):
    payload = {
        "code": code, "nom": nom, "telephone": "", "email": "",
        "adresse": "", "table_calcul_code": table_code, "actif": True,
    }
    resp = await client.post("/api/representants", json=payload)
    assert resp.status_code == 201
    return resp.json()


async def _creer_table(client, code="STANDARD", pourcentage=5.0):
    payload = {
        "code": code,
        "designation": f"Table {code}",
        "inclure_transport": False,
        "lignes": [
            {"type": "global", "article_code": "", "article_designation": "",
             "de": 0, "a": 9999999, "pourcentage": pourcentage, "fixe": 0, "ligne": 0},
        ],
    }
    resp = await client.post("/api/tables-commission", json=payload)
    assert resp.status_code == 201
    return resp.json()


async def _inserer_facture(mock_db, code_representant="REP01", table_commission_code="STANDARD",
                           total_ht=1000.0, montant_ht_ligne=1000.0, reference="ART001",
                           statut="emise", id_paiement_commission=None):
    """Insère une facture directement en base pour les tests de calcul de commission."""
    doc = {
        "numero": f"F-{ObjectId()}",
        "date_emission": "2024-06-01",
        "client_nom": "Client Test",
        "code_representant": code_representant,
        "table_commission_code": table_commission_code,
        "statut": statut,
        "total_ht": total_ht,
        "lignes": [
            {
                "reference": reference,
                "designation": "Article test",
                "quantite": 1,
                "prix_unitaire_ht": montant_ht_ligne,
                "montant_ht": montant_ht_ligne,
            }
        ],
    }
    if id_paiement_commission is not None:
        doc["id_paiement_commission"] = id_paiement_commission
    res = await mock_db.factures.insert_one(doc)
    doc["_id"] = res.inserted_id
    return doc


# ─────────────────────────────────────────────────────────────────────────────
# Tests unitaires — logique de calcul pure
# ─────────────────────────────────────────────────────────────────────────────

def test_calculer_commission_ligne_pourcentage():
    """Palier avec pourcentage : montant_ht * pourcentage / 100."""
    paliers = [_palier(0, 9999999, pourcentage=5.0)]
    assert _calculer_commission_ligne(paliers, 1000.0) == pytest.approx(50.0)


def test_calculer_commission_ligne_fixe_prioritaire():
    """Fixe > 0 → montant fixe retourné, le pourcentage est ignoré."""
    paliers = [_palier(0, 9999999, pourcentage=10.0, fixe=25.0)]
    # fixe prend la priorité, peu importe le montant
    assert _calculer_commission_ligne(paliers, 1000.0) == pytest.approx(25.0)
    assert _calculer_commission_ligne(paliers, 5.0)    == pytest.approx(25.0)


def test_calculer_commission_ligne_hors_palier():
    """Montant hors de tous les paliers → commission 0."""
    paliers = [_palier(100, 500, pourcentage=5.0)]
    assert _calculer_commission_ligne(paliers, 50.0)  == 0.0   # en dessous
    assert _calculer_commission_ligne(paliers, 600.0) == 0.0   # au-dessus


def test_calculer_commission_ligne_borne_incluse():
    """Les bornes sont inclusives (de <= montant <= a)."""
    paliers = [_palier(100, 500, pourcentage=10.0)]
    assert _calculer_commission_ligne(paliers, 100.0) == pytest.approx(10.0)
    assert _calculer_commission_ligne(paliers, 500.0) == pytest.approx(50.0)


def test_calculer_commission_ligne_plusieurs_paliers():
    """Le bon palier est sélectionné parmi plusieurs."""
    paliers = [
        _palier(0,       999.99, pourcentage=3.0),
        _palier(1000,    4999.99, pourcentage=5.0),
        _palier(5000, 9999999, pourcentage=8.0),
    ]
    assert _calculer_commission_ligne(paliers,  500.0) == pytest.approx(15.0)    # 500 * 3%
    assert _calculer_commission_ligne(paliers, 2000.0) == pytest.approx(100.0)   # 2000 * 5%
    assert _calculer_commission_ligne(paliers, 6000.0) == pytest.approx(480.0)   # 6000 * 8%


def test_calculer_commission_ligne_paliers_non_tries():
    """Les paliers sont triés automatiquement par borne inférieure."""
    paliers = [
        _palier(1000, 9999999, pourcentage=5.0),
        _palier(0,    999.99,  pourcentage=3.0),
    ]
    assert _calculer_commission_ligne(paliers, 500.0) == pytest.approx(15.0)


def test_calculer_commission_facture_palier_global():
    """Calcul sur une facture avec un palier global."""
    table = {
        "inclure_transport": False,
        "lignes": [{"type": "global", "article_code": "", "de": 0, "a": 9999999,
                    "pourcentage": 5.0, "fixe": 0}],
    }
    facture = {
        "lignes": [
            {"reference": "ART001", "montant_ht": 1000.0},
            {"reference": "ART002", "montant_ht": 500.0},
        ]
    }
    total, details = _calculer_commission_facture(facture, table)
    assert total == pytest.approx(75.0)   # (1000 + 500) * 5%
    assert len(details) == 2


def test_calculer_commission_facture_article_prioritaire():
    """Palier article spécifique prend la priorité sur le palier global."""
    table = {
        "inclure_transport": False,
        "lignes": [
            {"type": "article", "article_code": "ART001", "de": 0, "a": 9999999,
             "pourcentage": 10.0, "fixe": 0},
            {"type": "global",  "article_code": "",       "de": 0, "a": 9999999,
             "pourcentage": 2.0,  "fixe": 0},
        ],
    }
    facture = {
        "lignes": [
            {"reference": "ART001", "montant_ht": 1000.0},   # → 10%
            {"reference": "ART002", "montant_ht": 500.0},    # → 2% (fallback global)
        ]
    }
    total, details = _calculer_commission_facture(facture, table)
    assert total == pytest.approx(110.0)  # 100 + 10


def test_calculer_commission_facture_exclure_transport():
    """Les lignes TRANSPORT et REMISE sont exclues si inclure_transport = False."""
    table = {
        "inclure_transport": False,
        "lignes": [{"type": "global", "article_code": "", "de": 0, "a": 9999999,
                    "pourcentage": 5.0, "fixe": 0}],
    }
    facture = {
        "lignes": [
            {"reference": "ART001",    "montant_ht": 1000.0},
            {"reference": "TRANSPORT", "montant_ht": 50.0},
            {"reference": "REMISE",    "montant_ht": 20.0},
        ]
    }
    total, details = _calculer_commission_facture(facture, table)
    assert total == pytest.approx(50.0)   # seul ART001 compte
    assert len(details) == 1


def test_calculer_commission_facture_inclure_transport():
    """Les lignes TRANSPORT sont incluses si inclure_transport = True."""
    table = {
        "inclure_transport": True,
        "lignes": [{"type": "global", "article_code": "", "de": 0, "a": 9999999,
                    "pourcentage": 5.0, "fixe": 0}],
    }
    facture = {
        "lignes": [
            {"reference": "ART001",    "montant_ht": 1000.0},
            {"reference": "TRANSPORT", "montant_ht": 50.0},
        ]
    }
    total, details = _calculer_commission_facture(facture, table)
    assert total == pytest.approx(52.5)   # (1000 + 50) * 5%


def test_calculer_commission_facture_sans_palier_applicable():
    """Aucun palier ne correspond → commission 0 pour la ligne."""
    table = {
        "inclure_transport": False,
        "lignes": [{"type": "global", "article_code": "", "de": 5000, "a": 9999999,
                    "pourcentage": 5.0, "fixe": 0}],
    }
    facture = {"lignes": [{"reference": "ART001", "montant_ht": 100.0}]}
    total, details = _calculer_commission_facture(facture, table)
    assert total == 0.0
    assert len(details) == 0


# ─────────────────────────────────────────────────────────────────────────────
# Tests d'intégration — endpoint GET /api/commissions/calculer
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_calculer_commissions_empty(client):
    """Sans aucune facture, le résultat est vide."""
    resp = await client.get("/api/commissions/calculer")
    assert resp.status_code == 200
    assert resp.json() == []


@pytest.mark.asyncio
async def test_calculer_commissions_facture_sans_representant_exclue(client, mock_db):
    """Factures sans code_representant sont ignorées."""
    await mock_db.factures.insert_one({
        "numero": "F-0001", "statut": "emise", "total_ht": 1000.0,
        # pas de code_representant
    })
    resp = await client.get("/api/commissions/calculer")
    assert resp.status_code == 200
    assert resp.json() == []


@pytest.mark.asyncio
async def test_calculer_commissions_facture_annulee_exclue(client, mock_db):
    """Factures annulées sont ignorées."""
    await _inserer_facture(mock_db, statut="annulee")
    resp = await client.get("/api/commissions/calculer")
    assert resp.status_code == 200
    assert resp.json() == []


@pytest.mark.asyncio
async def test_calculer_commissions_avec_table(client, mock_db):
    """Calcul effectif : 5% sur 1000 HT = 50."""
    await _creer_table(client, pourcentage=5.0)
    await _creer_representant(client, table_code="STANDARD")
    await _inserer_facture(mock_db, total_ht=1000.0, montant_ht_ligne=1000.0)

    resp = await client.get("/api/commissions/calculer?code_representant=REP01")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 1
    assert data[0]["code_representant"] == "REP01"
    assert data[0]["montant_commission"] == pytest.approx(50.0)
    assert data[0]["total_ht"] == 1000.0


@pytest.mark.asyncio
async def test_calculer_commissions_sans_table_commission_zero(client, mock_db):
    """Facture avec représentant mais sans table → montant_commission = 0."""
    await _creer_representant(client, table_code="")
    await _inserer_facture(mock_db, table_commission_code="")

    resp = await client.get("/api/commissions/calculer")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 1
    assert data[0]["montant_commission"] == 0.0


@pytest.mark.asyncio
async def test_calculer_commissions_filtre_representant(client, mock_db):
    """Le filtre code_representant ne retourne que les factures du représentant."""
    await _creer_table(client, pourcentage=5.0)
    await _creer_representant(client, code="REP01", table_code="STANDARD")
    await _creer_representant(client, code="REP02", table_code="STANDARD")
    await _inserer_facture(mock_db, code_representant="REP01")
    await _inserer_facture(mock_db, code_representant="REP02")

    resp = await client.get("/api/commissions/calculer?code_representant=REP01")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 1
    assert data[0]["code_representant"] == "REP01"


@pytest.mark.asyncio
async def test_calculer_commissions_facture_deja_commissionnee_exclue(client, mock_db):
    """Les factures déjà commissionnées (id_paiement_commission présent) sont exclues."""
    await _creer_table(client, pourcentage=5.0)
    await _creer_representant(client, table_code="STANDARD")
    # Facture déjà commissionnée
    await _inserer_facture(mock_db, id_paiement_commission="PAY123")
    # Facture non commissionnée
    await _inserer_facture(mock_db)

    resp = await client.get("/api/commissions/calculer")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 1  # seulement la facture non commissionnée


@pytest.mark.asyncio
async def test_calculer_commissions_filtre_dates(client, mock_db):
    """Le filtre date_debut/date_fin fonctionne correctement."""
    await _creer_table(client, pourcentage=5.0)
    await _creer_representant(client, table_code="STANDARD")

    # Facture dans la période
    await mock_db.factures.insert_one({
        "numero": "F-JAN", "date_emission": "2024-01-15", "client_nom": "Client",
        "code_representant": "REP01", "table_commission_code": "STANDARD",
        "statut": "emise", "total_ht": 1000.0,
        "lignes": [{"reference": "ART001", "montant_ht": 1000.0}],
    })
    # Facture hors période
    await mock_db.factures.insert_one({
        "numero": "F-DEC", "date_emission": "2024-12-01", "client_nom": "Client",
        "code_representant": "REP01", "table_commission_code": "STANDARD",
        "statut": "emise", "total_ht": 500.0,
        "lignes": [{"reference": "ART001", "montant_ht": 500.0}],
    })

    resp = await client.get("/api/commissions/calculer?date_debut=2024-01-01&date_fin=2024-06-30")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 1
    assert data[0]["total_ht"] == 1000.0


# ─────────────────────────────────────────────────────────────────────────────
# Tests d'intégration — GET /api/commissions (liste paiements)
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_list_paiements_empty(client):
    resp = await client.get("/api/commissions")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 0
    assert data["items"] == []


@pytest.mark.asyncio
async def test_list_paiements_filtre_representant(client, mock_db):
    """Le filtre code_representant fonctionne sur la liste des paiements."""
    await _creer_representant(client, code="REP01")
    await _creer_representant(client, code="REP02")
    fac = await _inserer_facture(mock_db)

    await client.post("/api/commissions", json={
        "code_representant": "REP01",
        "date_paiement": "2024-06-01",
        "designation": "Paiement juin",
        "facture_ids": [str(fac["_id"])],
    })

    resp = await client.get("/api/commissions?code_representant=REP01")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 1
    assert data["items"][0]["code_representant"] == "REP01"

    resp2 = await client.get("/api/commissions?code_representant=REP02")
    assert resp2.json()["total"] == 0


# ─────────────────────────────────────────────────────────────────────────────
# Tests d'intégration — POST /api/commissions (enregistrement paiement)
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_creer_paiement(client, mock_db):
    """Enregistrement d'un paiement : création du document + marquage des factures."""
    await _creer_table(client, pourcentage=5.0)
    await _creer_representant(client, table_code="STANDARD")
    fac = await _inserer_facture(mock_db, total_ht=1000.0, montant_ht_ligne=1000.0)

    payload = {
        "code_representant": "REP01",
        "nom_representant": "Jean Dupont",
        "date_paiement": "2024-06-30",
        "designation": "Commission juin 2024",
        "facture_ids": [str(fac["_id"])],
    }
    resp = await client.post("/api/commissions", json=payload)
    assert resp.status_code == 201
    data = resp.json()
    assert data["code_representant"] == "REP01"
    assert data["montant_total"] == pytest.approx(50.0)   # 1000 * 5%
    assert data["nb_factures"] == 1
    assert "id" in data

    # La facture doit être marquée
    fac_maj = await mock_db.factures.find_one({"_id": fac["_id"]})
    assert fac_maj["id_paiement_commission"] == data["id"]
    assert fac_maj["montant_commission"] == pytest.approx(50.0)


@pytest.mark.asyncio
async def test_creer_paiement_sans_factures(client):
    """Paiement sans factures sélectionnées → 400."""
    await _creer_representant(client)
    resp = await client.post("/api/commissions", json={
        "code_representant": "REP01",
        "date_paiement": "2024-06-30",
        "facture_ids": [],
    })
    assert resp.status_code == 400


@pytest.mark.asyncio
async def test_creer_paiement_representant_inconnu(client, mock_db):
    """Paiement avec un représentant inexistant → 404."""
    fac = await _inserer_facture(mock_db)
    resp = await client.post("/api/commissions", json={
        "code_representant": "INCONNU",
        "date_paiement": "2024-06-30",
        "facture_ids": [str(fac["_id"])],
    })
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_creer_paiement_plusieurs_factures(client, mock_db):
    """Paiement sur plusieurs factures — montant total cumulé."""
    await _creer_table(client, pourcentage=10.0)
    await _creer_representant(client, table_code="STANDARD")
    fac1 = await _inserer_facture(mock_db, total_ht=500.0,  montant_ht_ligne=500.0)
    fac2 = await _inserer_facture(mock_db, total_ht=1000.0, montant_ht_ligne=1000.0)

    resp = await client.post("/api/commissions", json={
        "code_representant": "REP01",
        "date_paiement": "2024-06-30",
        "designation": "Paiement multi-factures",
        "facture_ids": [str(fac1["_id"]), str(fac2["_id"])],
    })
    assert resp.status_code == 201
    data = resp.json()
    assert data["montant_total"] == pytest.approx(150.0)   # (500 + 1000) * 10%
    assert data["nb_factures"] == 2


# ─────────────────────────────────────────────────────────────────────────────
# Tests d'intégration — GET /api/commissions/{id}
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_get_paiement(client, mock_db):
    """Détail d'un paiement avec les factures liées."""
    await _creer_representant(client)
    fac = await _inserer_facture(mock_db)

    resp_post = await client.post("/api/commissions", json={
        "code_representant": "REP01",
        "date_paiement": "2024-06-30",
        "designation": "Commissions Q2",
        "facture_ids": [str(fac["_id"])],
    })
    paiement_id = resp_post.json()["id"]

    resp = await client.get(f"/api/commissions/{paiement_id}")
    assert resp.status_code == 200
    data = resp.json()
    assert data["id"] == paiement_id
    assert data["code_representant"] == "REP01"
    assert data["designation"] == "Commissions Q2"
    assert "factures" in data
    assert len(data["factures"]) == 1
    assert data["factures"][0]["numero"] == fac["numero"]


@pytest.mark.asyncio
async def test_get_paiement_not_found(client):
    fake_id = str(ObjectId())
    resp = await client.get(f"/api/commissions/{fake_id}")
    assert resp.status_code == 404


# ─────────────────────────────────────────────────────────────────────────────
# Tests d'intégration — DELETE /api/commissions/{id}
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_supprimer_paiement(client, mock_db):
    """Suppression d'un paiement : le paiement disparaît et les factures sont démarquées."""
    await _creer_table(client, pourcentage=5.0)
    await _creer_representant(client, table_code="STANDARD")
    fac = await _inserer_facture(mock_db, total_ht=1000.0, montant_ht_ligne=1000.0)

    resp_post = await client.post("/api/commissions", json={
        "code_representant": "REP01",
        "date_paiement": "2024-06-30",
        "facture_ids": [str(fac["_id"])],
    })
    paiement_id = resp_post.json()["id"]

    # Vérifier que la facture est bien marquée
    fac_avant = await mock_db.factures.find_one({"_id": fac["_id"]})
    assert "id_paiement_commission" in fac_avant

    # Supprimer le paiement
    resp_del = await client.delete(f"/api/commissions/{paiement_id}")
    assert resp_del.status_code == 204

    # Le paiement n'existe plus
    resp_get = await client.get(f"/api/commissions/{paiement_id}")
    assert resp_get.status_code == 404

    # La facture est démarquée
    fac_apres = await mock_db.factures.find_one({"_id": fac["_id"]})
    assert "id_paiement_commission" not in fac_apres
    assert "montant_commission"     not in fac_apres


@pytest.mark.asyncio
async def test_supprimer_paiement_not_found(client):
    fake_id = str(ObjectId())
    resp = await client.delete(f"/api/commissions/{fake_id}")
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_supprimer_paiement_refait_apparaitre_facture_dans_calcul(client, mock_db):
    """
    Après suppression du paiement, la facture réapparaît dans /calculer
    (le champ id_paiement_commission est supprimé via $unset).
    """
    await _creer_table(client, pourcentage=5.0)
    await _creer_representant(client, table_code="STANDARD")
    fac = await _inserer_facture(mock_db, total_ht=1000.0, montant_ht_ligne=1000.0)

    # Créer le paiement
    resp_post = await client.post("/api/commissions", json={
        "code_representant": "REP01",
        "date_paiement": "2024-06-30",
        "facture_ids": [str(fac["_id"])],
    })
    paiement_id = resp_post.json()["id"]

    # Vérifier que la facture n'apparaît plus dans /calculer
    resp_calc1 = await client.get("/api/commissions/calculer?code_representant=REP01")
    assert len(resp_calc1.json()) == 0

    # Supprimer le paiement
    await client.delete(f"/api/commissions/{paiement_id}")

    # La facture réapparaît dans /calculer
    resp_calc2 = await client.get("/api/commissions/calculer?code_representant=REP01")
    assert len(resp_calc2.json()) == 1
    assert resp_calc2.json()[0]["montant_commission"] == pytest.approx(50.0)
