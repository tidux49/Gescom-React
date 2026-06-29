"""Tests module Import/Export — Phase 13.

Couvre :
  POST /api/import/clients  (import CSV clients)
  POST /api/import/articles (import CSV articles)
  POST /api/import/commandes (import Excel/CSV commandes)
  GET  /api/import/modeles/{type}

Miroir de :
  FEN_IMPORTATION_CLIENT.wdw   → PL_VALIDE_ECRAN, PL_COPIE_DONNEES_FAMILLE_EN_CREATION
  FEN_IMPORT_ARTICLES.wdw      → PL_TARIF, HLitRecherchePremier(ARTICLE, Code)
  FEN_IMPORTATION_COMMANDES_EXCEL.wdw → PL_RECUP_FICHIER, PL_ENREG_ENTETE, pl_trt_Client
"""
import io
import csv
import pytest


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

def _make_csv(rows: list[dict], sep=";") -> bytes:
    """Génère un CSV en mémoire à partir d'une liste de dicts."""
    if not rows:
        return b""
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=list(rows[0].keys()), delimiter=sep)
    writer.writeheader()
    writer.writerows(rows)
    return buf.getvalue().encode("utf-8")


def _csv_file(rows: list[dict], sep=";", filename="test.csv"):
    """Retourne un tuple (nom, contenu, content-type) pour un upload multipart."""
    return (filename, _make_csv(rows, sep), "text/csv")


CLIENT_ROW = {
    "code":  "CLI-TEST-01",
    "nom":   "Dupont SA",
    "email": "dupont@example.com",
    "ville": "Paris",
    "pays":  "France",
}

ARTICLE_ROW = {
    "code":       "ART-TEST-01",
    "libelle":    "Article test",
    "taux_tva":   "20",
    "prix_unitaire_ht": "15.50",
}

ARTICLE_TARIF_ROW = {
    **ARTICLE_ROW,
    "tarif_TF1": "15.50",
    "tarif_TF2": "14.00",
}

# CSV minimal commandes (lignes 1-20 vides sauf ligne 19 = email, ligne 21+ = articles)
def _make_commande_csv(email="cmd@example.com", code_art="ART-CMD-01", qte="2"):
    """Construit un CSV commandes format 1 : col.1=article, col.6=qté."""
    lines = []
    for i in range(1, 22):       # lignes 1 à 21
        if i == 19:
            # ligne 19 col.4 = email client
            row = ["", "", "", email, "", ""]
        elif i == 21:
            # ligne 21 = première ligne article (col.1=code, col.6=qté)
            row = [code_art, "", "", "", "", qte]
        else:
            row = ["", "", "", "", "", ""]
        lines.append(";".join(row))
    return "\n".join(lines).encode("utf-8")


# ─────────────────────────────────────────────────────────────────────────────
# Tests POST /api/import/clients
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_import_clients_cree_client(client):
    """Un CSV valide crée le client en base."""
    content = _make_csv([CLIENT_ROW])
    resp = await client.post(
        "/api/import/clients",
        files={"fichier": ("clients.csv", content, "text/csv")},
        data={"ignorer_doublons": "true"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["nb_crees"] == 1
    assert data["nb_erreurs"] == 0


@pytest.mark.asyncio
async def test_import_clients_structure_reponse(client):
    """La réponse contient nb_crees, nb_maj, nb_ignores, nb_erreurs, erreurs."""
    content = _make_csv([CLIENT_ROW])
    resp = await client.post(
        "/api/import/clients",
        files={"fichier": ("clients.csv", content, "text/csv")},
        data={},
    )
    assert resp.status_code == 200
    data = resp.json()
    for champ in ("nb_crees", "nb_maj", "nb_ignores", "nb_erreurs", "erreurs"):
        assert champ in data, f"Champ manquant : {champ}"


@pytest.mark.asyncio
async def test_import_clients_doublon_ignore(client, mock_db):
    """Un doublon (même email) est ignoré quand ignorer_doublons=true."""
    # Pré-insertion du client
    await mock_db.clients.insert_one({"email": CLIENT_ROW["email"], "nom": "Existant"})
    content = _make_csv([CLIENT_ROW])
    resp = await client.post(
        "/api/import/clients",
        files={"fichier": ("clients.csv", content, "text/csv")},
        data={"ignorer_doublons": "true"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["nb_ignores"] == 1
    assert data["nb_crees"]   == 0


@pytest.mark.asyncio
async def test_import_clients_maj_si_doublon_non_ignore(client, mock_db):
    """Un doublon avec ignorer_doublons=false est mis à jour (nb_maj=1)."""
    await mock_db.clients.insert_one({"email": CLIENT_ROW["email"], "nom": "Ancien"})
    content = _make_csv([CLIENT_ROW])
    resp = await client.post(
        "/api/import/clients",
        files={"fichier": ("clients.csv", content, "text/csv")},
        data={"ignorer_doublons": "false"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["nb_maj"]    == 1
    assert data["nb_crees"]  == 0
    assert data["nb_ignores"] == 0


@pytest.mark.asyncio
async def test_import_clients_sans_nom_erreur(client):
    """Une ligne sans nom génère une erreur (nom obligatoire)."""
    row_sans_nom = {**CLIENT_ROW, "nom": ""}
    content = _make_csv([row_sans_nom])
    resp = await client.post(
        "/api/import/clients",
        files={"fichier": ("clients.csv", content, "text/csv")},
        data={},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["nb_erreurs"] == 1
    assert data["nb_crees"]   == 0


@pytest.mark.asyncio
async def test_import_clients_famille_invalide_erreur(client):
    """Si la famille est renseignée mais n'existe pas → erreur bloquante."""
    row = {**CLIENT_ROW, "email": "autre@example.com", "famille": "FAM_INEXISTANTE"}
    content = _make_csv([row])
    resp = await client.post(
        "/api/import/clients",
        files={"fichier": ("clients.csv", content, "text/csv")},
        data={},
    )
    assert resp.status_code == 200
    data = resp.json()
    # La ligne doit être rejetée (famille introuvable)
    assert data["nb_erreurs"] >= 1


@pytest.mark.asyncio
async def test_import_clients_famille_valide(client, mock_db):
    """Avec une famille existante, le client est créé sans erreur."""
    await mock_db.familles_clients.insert_one({"code": "GRAND", "libelle": "Grands comptes"})
    row = {**CLIENT_ROW, "email": "valide@example.com", "famille": "GRAND"}
    content = _make_csv([row])
    resp = await client.post(
        "/api/import/clients",
        files={"fichier": ("clients.csv", content, "text/csv")},
        data={},
    )
    assert resp.status_code == 200
    assert resp.json()["nb_crees"] == 1


@pytest.mark.asyncio
async def test_import_clients_plusieurs_lignes(client):
    """Plusieurs clients dans un même CSV sont tous créés."""
    rows = [
        {**CLIENT_ROW, "code": f"CLI-{i:03d}", "email": f"c{i}@example.com", "nom": f"Client {i}"}
        for i in range(1, 6)
    ]
    content = _make_csv(rows)
    resp = await client.post(
        "/api/import/clients",
        files={"fichier": ("clients.csv", content, "text/csv")},
        data={},
    )
    assert resp.status_code == 200
    assert resp.json()["nb_crees"] == 5


@pytest.mark.asyncio
async def test_import_clients_separateur_virgule(client):
    """Le CSV avec séparateur virgule est aussi accepté."""
    content = _make_csv([CLIENT_ROW], sep=",")
    resp = await client.post(
        "/api/import/clients",
        files={"fichier": ("clients.csv", content, "text/csv")},
        data={},
    )
    assert resp.status_code == 200
    assert resp.json()["nb_crees"] == 1


# ─────────────────────────────────────────────────────────────────────────────
# Tests POST /api/import/articles
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_import_articles_cree_article(client):
    """Un CSV valide crée l'article en base."""
    content = _make_csv([ARTICLE_ROW])
    resp = await client.post(
        "/api/import/articles",
        files={"fichier": ("articles.csv", content, "text/csv")},
        data={},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["nb_crees"] == 1


@pytest.mark.asyncio
async def test_import_articles_structure_reponse(client):
    """La réponse contient nb_crees, nb_maj, nb_ignores, nb_erreurs, erreurs."""
    content = _make_csv([ARTICLE_ROW])
    resp = await client.post(
        "/api/import/articles",
        files={"fichier": ("articles.csv", content, "text/csv")},
        data={},
    )
    assert resp.status_code == 200
    for champ in ("nb_crees", "nb_maj", "nb_ignores", "nb_erreurs", "erreurs"):
        assert champ in resp.json(), f"Champ manquant : {champ}"


@pytest.mark.asyncio
async def test_import_articles_sans_code_erreur(client):
    """Une ligne sans code article génère une erreur."""
    row = {**ARTICLE_ROW, "code": ""}
    content = _make_csv([row])
    resp = await client.post(
        "/api/import/articles",
        files={"fichier": ("articles.csv", content, "text/csv")},
        data={},
    )
    assert resp.status_code == 200
    assert resp.json()["nb_erreurs"] == 1


@pytest.mark.asyncio
async def test_import_articles_mise_a_jour(client, mock_db):
    """Un article existant (même code) est mis à jour."""
    await mock_db.articles.insert_one({
        "code": ARTICLE_ROW["code"], "designation": "Ancien libellé",
        "prix_unitaire_ht": 10.0,
    })
    content = _make_csv([ARTICLE_ROW])
    resp = await client.post(
        "/api/import/articles",
        files={"fichier": ("articles.csv", content, "text/csv")},
        data={"ignorer_doublons": "false"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["nb_maj"]   == 1
    assert data["nb_crees"] == 0


@pytest.mark.asyncio
async def test_import_articles_ignore_doublon(client, mock_db):
    """Un article existant est ignoré avec ignorer_doublons=true."""
    await mock_db.articles.insert_one({
        "code": ARTICLE_ROW["code"], "designation": "Existant",
    })
    content = _make_csv([ARTICLE_ROW])
    resp = await client.post(
        "/api/import/articles",
        files={"fichier": ("articles.csv", content, "text/csv")},
        data={"ignorer_doublons": "true"},
    )
    assert resp.status_code == 200
    assert resp.json()["nb_ignores"] == 1


@pytest.mark.asyncio
async def test_import_articles_tarifs_pl_tarif(client, mock_db):
    """Les colonnes tarif_XXX alimentent la collection articles_tarifs (PL_TARIF)."""
    content = _make_csv([ARTICLE_TARIF_ROW])
    resp = await client.post(
        "/api/import/articles",
        files={"fichier": ("articles.csv", content, "text/csv")},
        data={},
    )
    assert resp.status_code == 200
    assert resp.json()["nb_crees"] == 1
    # Vérifie que les tarifs ont bien été créés
    tarifs = await mock_db.articles_tarifs.find(
        {"code_article": ARTICLE_TARIF_ROW["code"]}
    ).to_list(length=10)
    assert len(tarifs) == 2
    codes_tarif = {t["code_tarif"] for t in tarifs}
    assert "TF1" in codes_tarif
    assert "TF2" in codes_tarif


@pytest.mark.asyncio
async def test_import_articles_plusieurs(client):
    """Plusieurs articles dans un CSV sont tous créés."""
    rows = [
        {**ARTICLE_ROW, "code": f"ART-{i:03d}", "libelle": f"Article {i}"}
        for i in range(1, 4)
    ]
    content = _make_csv(rows)
    resp = await client.post(
        "/api/import/articles",
        files={"fichier": ("articles.csv", content, "text/csv")},
        data={},
    )
    assert resp.status_code == 200
    assert resp.json()["nb_crees"] == 3


# ─────────────────────────────────────────────────────────────────────────────
# Tests POST /api/import/commandes
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_import_commandes_client_existant(client, mock_db):
    """Commande importée avec un client existant (recherche par email)."""
    # Préparer le client et l'article
    await mock_db.clients.insert_one({
        "email": "cmd@example.com", "nom": "Test Client",
        "code_famille": "PART", "mode_reglement": "", "transporteur": "",
        "code_tarif": "", "code": "CLI-CMD",
    })
    await mock_db.articles.insert_one({
        "code": "ART-CMD-01", "designation": "Article commande",
        "prix_unitaire_ht": 10.0, "taux_tva": 20.0,
    })
    content = _make_commande_csv()
    resp = await client.post(
        "/api/import/commandes",
        files={"fichier": ("cmd.csv", content, "text/csv")},
        data={"format_colonnes": "1"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "commande_id" in data
    assert data["nb_lignes"] >= 1
    assert data["client_cree"] is False


@pytest.mark.asyncio
async def test_import_commandes_cree_client_si_absent(client, mock_db):
    """Si le client est introuvable par email, il est créé (famille PART)."""
    await mock_db.articles.insert_one({
        "code": "ART-CMD-01", "designation": "Article commande",
        "prix_unitaire_ht": 10.0, "taux_tva": 20.0,
    })
    content = _make_commande_csv(email="nouveau@example.com")
    resp = await client.post(
        "/api/import/commandes",
        files={"fichier": ("cmd.csv", content, "text/csv")},
        data={"format_colonnes": "1"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["client_cree"] is True
    # Vérifie que le client a été créé en base avec famille PART
    cli = await mock_db.clients.find_one({"email": "nouveau@example.com"})
    assert cli is not None
    assert cli.get("code_famille") == "PART"


@pytest.mark.asyncio
async def test_import_commandes_400_email_vide(client):
    """Si l'email est vide (ligne 19, col.4) → HTTP 400."""
    content = _make_commande_csv(email="")
    resp = await client.post(
        "/api/import/commandes",
        files={"fichier": ("cmd.csv", content, "text/csv")},
        data={"format_colonnes": "1"},
    )
    assert resp.status_code == 400
    assert "mail" in resp.json()["detail"].lower()


@pytest.mark.asyncio
async def test_import_commandes_400_aucune_ligne_article(client, mock_db):
    """Sans lignes articles valides → HTTP 400."""
    await mock_db.clients.insert_one({
        "email": "cmd@example.com", "nom": "Test",
        "code_famille": "PART", "code": "CLI-X",
    })
    # Commande sans article valide (code inexistant)
    content = _make_commande_csv(code_art="ART_INEXISTANT")
    resp = await client.post(
        "/api/import/commandes",
        files={"fichier": ("cmd.csv", content, "text/csv")},
        data={"format_colonnes": "1"},
    )
    assert resp.status_code == 400


@pytest.mark.asyncio
async def test_import_commandes_structure_reponse(client, mock_db):
    """La réponse contient commande_id, reference, client_id, nb_lignes, total_ttc."""
    await mock_db.clients.insert_one({
        "email": "cmd@example.com", "nom": "Test",
        "code_famille": "PART", "code": "CLI-Y",
    })
    await mock_db.articles.insert_one({
        "code": "ART-CMD-01", "designation": "Art",
        "prix_unitaire_ht": 10.0, "taux_tva": 20.0,
    })
    content = _make_commande_csv()
    resp = await client.post(
        "/api/import/commandes",
        files={"fichier": ("cmd.csv", content, "text/csv")},
        data={"format_colonnes": "1"},
    )
    assert resp.status_code == 200
    data = resp.json()
    for champ in ("commande_id", "reference", "client_id", "client_nom",
                  "nb_lignes", "total_ttc", "erreurs_lignes"):
        assert champ in data, f"Champ manquant : {champ}"


@pytest.mark.asyncio
async def test_import_commandes_numerotation(client, mock_db):
    """La commande créée a une référence au format CMD-YYYYMM-XXXX."""
    await mock_db.clients.insert_one({
        "email": "cmd@example.com", "nom": "Test",
        "code_famille": "PART", "code": "CLI-Z",
    })
    await mock_db.articles.insert_one({
        "code": "ART-CMD-01", "designation": "Art",
        "prix_unitaire_ht": 5.0, "taux_tva": 20.0,
    })
    content = _make_commande_csv()
    resp = await client.post(
        "/api/import/commandes",
        files={"fichier": ("cmd.csv", content, "text/csv")},
        data={"format_colonnes": "1"},
    )
    assert resp.status_code == 200
    import re
    assert re.match(r"^CMD-\d{6}-\d{4}$", resp.json()["reference"])


@pytest.mark.asyncio
async def test_import_commandes_article_inconnu_avertissement(client, mock_db):
    """Un code article inconnu génère un avertissement dans erreurs_lignes."""
    await mock_db.clients.insert_one({
        "email": "cmd@example.com", "nom": "Test",
        "code_famille": "PART", "code": "CLI-W",
    })
    await mock_db.articles.insert_one({
        "code": "ART-CMD-01", "designation": "Art connu",
        "prix_unitaire_ht": 5.0, "taux_tva": 20.0,
    })
    # CSV avec 2 lignes : une connue + une inconnue
    lines = []
    for i in range(1, 23):
        if i == 19:
            lines.append(f";;; cmd@example.com;;")
        elif i == 21:
            lines.append("ART-CMD-01;;;;;2")   # article connu, format 1
        elif i == 22:
            lines.append("ART-INCONNU;;;;;1")  # article inconnu
        else:
            lines.append(";;;;;;")
    content = "\n".join(lines).encode("utf-8")
    resp = await client.post(
        "/api/import/commandes",
        files={"fichier": ("cmd.csv", content, "text/csv")},
        data={"format_colonnes": "1"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["nb_lignes"] == 1           # seul l'article connu est importé
    assert len(data["erreurs_lignes"]) >= 1  # avertissement pour l'article inconnu


# ─────────────────────────────────────────────────────────────────────────────
# Tests GET /api/import/modeles/{type}
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_modele_clients(client):
    """Le modèle clients retourne un CSV avec les colonnes attendues."""
    resp = await client.get("/api/import/modeles/clients")
    assert resp.status_code == 200
    assert "text/csv" in resp.headers.get("content-type", "")
    assert "nom" in resp.text
    assert "email" in resp.text


@pytest.mark.asyncio
async def test_modele_articles(client):
    """Le modèle articles retourne un CSV avec les colonnes attendues."""
    resp = await client.get("/api/import/modeles/articles")
    assert resp.status_code == 200
    assert "code" in resp.text
    assert "libelle" in resp.text


@pytest.mark.asyncio
async def test_modele_commandes(client):
    """Le modèle commandes retourne un fichier avec la documentation du format."""
    resp = await client.get("/api/import/modeles/commandes")
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_modele_inconnu_404(client):
    """Un type de modèle inconnu retourne 404."""
    resp = await client.get("/api/import/modeles/inexistant")
    assert resp.status_code == 404
