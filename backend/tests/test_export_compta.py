"""Tests module Export Comptable — Phase 12.

Couvre :
  - GET /api/export-compta/preview (type ventes, encaissements, remises, tout)
  - GET /api/export-compta/controle-tva
  - POST /api/export-compta/transfert (création archive, marquage docs, CSV)
  - GET /api/export-compta (liste archives)
  - GET /api/export-compta/{id} (détail + écritures)
  - GET /api/export-compta/{id}/download (fichier CSV)
  - Numérotation EXP-YYYYMM-XXXX
  - Marquage transfert_compta=True après transfert
  - Erreurs : pas d'écritures, date invalide, date_debut > date_fin
"""
from datetime import datetime, UTC
import pytest
from bson import ObjectId


# ─────────────────────────────────────────────────────────────────────────────
# Données de test
# ─────────────────────────────────────────────────────────────────────────────

FAC_BASE = {
    "numero":         "F2024-0001",
    "client_id":      "CLI01",
    "client_nom":     "Acme SA",
    "date_emission":  "2024-01-15",
    "statut":         "emise",
    "total_ht":       1000.0,
    "total_tva":      200.0,
    "total_ttc":      1200.0,
    "transfert_compta": False,
    "lignes": [
        {
            "reference":       "ART01",
            "designation":     "Article test",
            "quantite":        1,
            "prix_unitaire_ht": 1000.0,
            "taux_tva":        20,
            "montant_ht":      1000.0,
            "montant_tva":     200.0,
            "montant_ttc":     1200.0,
        }
    ],
}

FAC_ANNULEE = {
    **FAC_BASE,
    "numero":  "F2024-0099",
    "statut":  "annulee",
    "total_ttc": 500.0,
    "total_ht":  416.67,
}

FAC_DEJA_TRANSFERE = {
    **FAC_BASE,
    "numero":           "F2024-0002",
    "transfert_compta": True,
}

ENC_BASE = {
    "reference":         "ENC-2024-0001",
    "client_id":         "CLI01",
    "client_nom":        "Acme SA",
    "date_encaissement": "2024-01-20",
    "mode_paiement":     "CHEQUE",
    "montant":           600.0,
    "transfert_compta":  False,
}

ENC_DEJA = {
    **ENC_BASE,
    "reference":        "ENC-2024-DEJA",
    "transfert_compta": True,
}

REMISE_BASE = {
    "numero":          "REM-202401-0001",
    "banque":          "BNP",
    "mode_paiement":   "CHEQUE",
    "date_remise":     "2024-01-31",
    "montant_total":   600.0,
    "transfert_compta": False,
}

AVOIR_BASE = {
    "numero":       "AV2024-0001",
    "client_id":    "CLI01",
    "client_nom":   "Acme SA",
    "date_avoir":   "2024-01-25",
    "statut":       "emis",
    "total_ht":     100.0,
    "total_tva":    20.0,
    "total_ttc":    120.0,
    "transfert_compta": False,
}


async def _insert_fac(mock_db, doc=None) -> str:
    d = (doc or FAC_BASE).copy()
    r = await mock_db.factures.insert_one(d)
    return str(r.inserted_id)


async def _insert_enc(mock_db, doc=None) -> str:
    d = (doc or ENC_BASE).copy()
    r = await mock_db.encaissements.insert_one(d)
    return str(r.inserted_id)


async def _insert_remise(mock_db, doc=None) -> str:
    d = (doc or REMISE_BASE).copy()
    r = await mock_db.remises_banque.insert_one(d)
    return str(r.inserted_id)


async def _insert_avoir(mock_db, doc=None) -> str:
    d = (doc or AVOIR_BASE).copy()
    r = await mock_db.avoirs.insert_one(d)
    return str(r.inserted_id)


# ─────────────────────────────────────────────────────────────────────────────
# Tests GET /api/export-compta/preview
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_preview_vide(client):
    """Sans données la prévisualisation retourne 0 écriture."""
    resp = await client.get("/api/export-compta/preview?date_debut=2024-01-01&date_fin=2024-01-31")
    assert resp.status_code == 200
    data = resp.json()
    assert data["nb_ecritures"]  == 0
    assert data["total_debit"]   == 0.0
    assert data["total_credit"]  == 0.0
    assert data["ecritures"]     == []


@pytest.mark.asyncio
async def test_preview_structure_reponse(client, mock_db):
    """La réponse contient les champs attendus."""
    await _insert_fac(mock_db)
    resp = await client.get("/api/export-compta/preview?type_export=ventes&date_debut=2024-01-01&date_fin=2024-01-31")
    assert resp.status_code == 200
    data = resp.json()
    for champ in ("date_debut", "date_fin", "type_export", "nb_ecritures",
                  "total_debit", "total_credit", "equilibre", "ecritures"):
        assert champ in data, f"Champ manquant : {champ}"


@pytest.mark.asyncio
async def test_preview_ventes_genere_ecritures(client, mock_db):
    """Une facture génère des écritures DEBIT 411 + CREDIT 706 + CREDIT TVA."""
    await _insert_fac(mock_db)
    resp = await client.get("/api/export-compta/preview?type_export=ventes&date_debut=2024-01-01&date_fin=2024-01-31")
    assert resp.status_code == 200
    data  = resp.json()
    types = {e["type_ecriture"] for e in data["ecritures"]}
    assert "VENTE"    in types   # débit client
    assert "VENTE_HT" in types   # crédit vente HT
    assert "TVA"      in types   # crédit TVA


@pytest.mark.asyncio
async def test_preview_ventes_comptes(client, mock_db):
    """Les comptes comptables sont corrects (411, 706, 445711)."""
    await _insert_fac(mock_db)
    resp = await client.get("/api/export-compta/preview?type_export=ventes&date_debut=2024-01-01&date_fin=2024-01-31")
    assert resp.status_code == 200
    ecritures = resp.json()["ecritures"]
    comptes = {e["compte"] for e in ecritures}
    assert "411000" in comptes   # compte client
    assert "706000" in comptes   # compte vente
    assert "445711" in comptes   # TVA 20 %


@pytest.mark.asyncio
async def test_preview_exclut_factures_annulees(client, mock_db):
    """Les factures annulées ne génèrent pas d'écritures."""
    await _insert_fac(mock_db, FAC_ANNULEE)
    resp = await client.get("/api/export-compta/preview?type_export=ventes&date_debut=2024-01-01&date_fin=2024-01-31")
    assert resp.status_code == 200
    assert resp.json()["nb_ecritures"] == 0


@pytest.mark.asyncio
async def test_preview_exclut_deja_transferes_par_defaut(client, mock_db):
    """Les factures déjà transférées sont exclues (INT_DejaTransfere=False par défaut)."""
    await _insert_fac(mock_db, FAC_DEJA_TRANSFERE)
    resp = await client.get("/api/export-compta/preview?type_export=ventes&date_debut=2024-01-01&date_fin=2024-01-31")
    assert resp.status_code == 200
    assert resp.json()["nb_ecritures"] == 0


@pytest.mark.asyncio
async def test_preview_inclut_deja_transferes_si_param(client, mock_db):
    """Avec deja_transfere=true les docs déjà transférés sont inclus."""
    await _insert_fac(mock_db, FAC_DEJA_TRANSFERE)
    resp = await client.get(
        "/api/export-compta/preview?type_export=ventes&date_debut=2024-01-01&date_fin=2024-01-31&deja_transfere=true"
    )
    assert resp.status_code == 200
    assert resp.json()["nb_ecritures"] > 0


@pytest.mark.asyncio
async def test_preview_encaissements(client, mock_db):
    """type_export=encaissements génère DEBIT 512 + CREDIT 411."""
    await _insert_enc(mock_db)
    resp = await client.get("/api/export-compta/preview?type_export=encaissements&date_debut=2024-01-01&date_fin=2024-01-31")
    assert resp.status_code == 200
    data  = resp.json()
    types = {e["type_ecriture"] for e in data["ecritures"]}
    assert "ENCAISSEMENT" in types
    comptes = {e["compte"] for e in data["ecritures"]}
    assert "512000" in comptes   # banque
    assert "411000" in comptes   # client


@pytest.mark.asyncio
async def test_preview_remises_banque(client, mock_db):
    """type_export=remises_banque génère DEBIT 512 + CREDIT 511."""
    await _insert_remise(mock_db)
    resp = await client.get("/api/export-compta/preview?type_export=remises_banque&date_debut=2024-01-01&date_fin=2024-01-31")
    assert resp.status_code == 200
    data  = resp.json()
    types = {e["type_ecriture"] for e in data["ecritures"]}
    assert "REMISE_BANQUE" in types
    comptes = {e["compte"] for e in data["ecritures"]}
    assert "512000" in comptes   # banque
    assert "511000" in comptes   # valeurs à l'encaissement


@pytest.mark.asyncio
async def test_preview_avoirs(client, mock_db):
    """type_export=avoirs génère des écritures de type AVOIR."""
    await _insert_avoir(mock_db)
    resp = await client.get("/api/export-compta/preview?type_export=avoirs&date_debut=2024-01-01&date_fin=2024-01-31")
    assert resp.status_code == 200
    types = {e["type_ecriture"] for e in resp.json()["ecritures"]}
    assert "AVOIR" in types


@pytest.mark.asyncio
async def test_preview_type_tout(client, mock_db):
    """type_export=tout cumule ventes + encaissements + remises + avoirs."""
    await _insert_fac(mock_db)
    await _insert_enc(mock_db)
    await _insert_remise(mock_db)
    await _insert_avoir(mock_db)
    resp = await client.get("/api/export-compta/preview?type_export=tout&date_debut=2024-01-01&date_fin=2024-01-31")
    assert resp.status_code == 200
    types = {e["type_ecriture"] for e in resp.json()["ecritures"]}
    assert "VENTE"         in types
    assert "ENCAISSEMENT"  in types
    assert "REMISE_BANQUE" in types
    assert "AVOIR"         in types


@pytest.mark.asyncio
async def test_preview_equilibre_ventes(client, mock_db):
    """Les écritures de vente sont équilibrées (débit = crédit)."""
    await _insert_fac(mock_db)
    resp = await client.get("/api/export-compta/preview?type_export=ventes&date_debut=2024-01-01&date_fin=2024-01-31")
    assert resp.status_code == 200
    data = resp.json()
    assert abs(data["total_debit"] - data["total_credit"]) < 0.02, (
        f"Déséquilibre : débit={data['total_debit']} crédit={data['total_credit']}"
    )


@pytest.mark.asyncio
async def test_preview_filtre_date_debut(client, mock_db):
    """Les factures antérieures à date_debut sont exclues."""
    await _insert_fac(mock_db, {**FAC_BASE, "date_emission": "2023-12-31"})
    resp = await client.get("/api/export-compta/preview?type_export=ventes&date_debut=2024-01-01&date_fin=2024-01-31")
    assert resp.status_code == 200
    assert resp.json()["nb_ecritures"] == 0


@pytest.mark.asyncio
async def test_preview_champs_ecriture(client, mock_db):
    """Chaque écriture contient tous les champs requis (TABLE_TRANSFERT)."""
    await _insert_fac(mock_db)
    resp = await client.get("/api/export-compta/preview?type_export=ventes&date_debut=2024-01-01&date_fin=2024-01-31")
    assert resp.status_code == 200
    e = resp.json()["ecritures"][0]
    for champ in ("journal", "date", "compte", "contrepartie", "libelle",
                  "num_piece", "type_ecriture", "taux_tva", "mode_paiement",
                  "debit", "credit", "montant_ht", "document_id"):
        assert champ in e, f"Champ manquant dans l'écriture : {champ}"


# ─────────────────────────────────────────────────────────────────────────────
# Tests GET /api/export-compta/controle-tva
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_controle_tva_vide(client):
    """Sans factures le contrôle TVA retourne 0 alerte."""
    resp = await client.get("/api/export-compta/controle-tva?date_debut=2024-01-01&date_fin=2024-01-31")
    assert resp.status_code == 200
    data = resp.json()
    assert data["nb_alertes"] == 0
    assert data["alertes"]    == []


@pytest.mark.asyncio
async def test_controle_tva_structure(client, mock_db):
    """La réponse contient les champs attendus."""
    await _insert_fac(mock_db)
    resp = await client.get("/api/export-compta/controle-tva?date_debut=2024-01-01&date_fin=2024-01-31")
    assert resp.status_code == 200
    data = resp.json()
    for champ in ("date_debut", "date_fin", "nb_alertes", "alertes", "resume_taux"):
        assert champ in data, f"Champ manquant : {champ}"


@pytest.mark.asyncio
async def test_controle_tva_sans_alerte(client, mock_db):
    """Une facture cohérente (total_ttc = total_ht + TVA ligne) ne génère pas d'alerte."""
    await _insert_fac(mock_db)   # FAC_BASE est cohérente
    resp = await client.get("/api/export-compta/controle-tva?date_debut=2024-01-01&date_fin=2024-01-31")
    assert resp.status_code == 200
    assert resp.json()["nb_alertes"] == 0


# ─────────────────────────────────────────────────────────────────────────────
# Tests POST /api/export-compta/transfert
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_transfert_cree_archive(client, mock_db):
    """Le transfert crée un document d'archive dans export_compta."""
    await _insert_fac(mock_db)
    resp = await client.post("/api/export-compta/transfert", json={
        "date_debut":  "2024-01-01",
        "date_fin":    "2024-01-31",
        "type_export": "ventes",
    })
    assert resp.status_code == 201
    data = resp.json()
    assert "id"     in data
    assert "numero" in data
    assert data["type_export"] == "ventes"


@pytest.mark.asyncio
async def test_transfert_numerotation(client, mock_db):
    """Le numéro suit le format EXP-YYYYMM-XXXX."""
    await _insert_fac(mock_db)
    resp = await client.post("/api/export-compta/transfert", json={
        "date_debut":  "2024-01-01",
        "date_fin":    "2024-01-31",
        "type_export": "ventes",
    })
    assert resp.status_code == 201
    numero = resp.json()["numero"]
    import re
    assert re.match(r"^EXP-\d{6}-\d{4}$", numero), f"Format inattendu : {numero}"


@pytest.mark.asyncio
async def test_transfert_numerotation_sequentielle(client, mock_db):
    """Deux transferts sur la même période ont des numéros séquentiels."""
    for _ in range(2):
        await mock_db.factures.insert_one({
            **FAC_BASE,
            "numero": f"F2024-{_:04d}",
            "transfert_compta": False,
        })
    # Premier transfert
    resp1 = await client.post("/api/export-compta/transfert", json={
        "date_debut":   "2024-01-01",
        "date_fin":     "2024-01-31",
        "type_export":  "ventes",
        "deja_transfere": True,   # permet de re-transférer pour tester la séquence
    })
    assert resp1.status_code == 201
    # Deuxième transfert (on force deja_transfere car les docs sont déjà marqués)
    resp2 = await client.post("/api/export-compta/transfert", json={
        "date_debut":   "2024-01-01",
        "date_fin":     "2024-01-31",
        "type_export":  "ventes",
        "deja_transfere": True,
    })
    assert resp2.status_code == 201
    seq1 = int(resp1.json()["numero"].split("-")[-1])
    seq2 = int(resp2.json()["numero"].split("-")[-1])
    assert seq2 == seq1 + 1


@pytest.mark.asyncio
async def test_transfert_marque_factures(client, mock_db):
    """Après transfert, les factures concernées ont transfert_compta=True."""
    fac_id = await _insert_fac(mock_db)
    await client.post("/api/export-compta/transfert", json={
        "date_debut":  "2024-01-01",
        "date_fin":    "2024-01-31",
        "type_export": "ventes",
    })
    fac = await mock_db.factures.find_one({"_id": ObjectId(fac_id)})
    assert fac["transfert_compta"] is True


@pytest.mark.asyncio
async def test_transfert_marque_encaissements(client, mock_db):
    """Après transfert, les encaissements concernés ont transfert_compta=True."""
    enc_id = await _insert_enc(mock_db)
    await client.post("/api/export-compta/transfert", json={
        "date_debut":  "2024-01-01",
        "date_fin":    "2024-01-31",
        "type_export": "encaissements",
    })
    enc = await mock_db.encaissements.find_one({"_id": ObjectId(enc_id)})
    assert enc["transfert_compta"] is True


@pytest.mark.asyncio
async def test_transfert_marque_remises(client, mock_db):
    """Après transfert, les remises en banque concernées ont transfert_compta=True."""
    rem_id = await _insert_remise(mock_db)
    await client.post("/api/export-compta/transfert", json={
        "date_debut":  "2024-01-01",
        "date_fin":    "2024-01-31",
        "type_export": "remises_banque",
    })
    rem = await mock_db.remises_banque.find_one({"_id": ObjectId(rem_id)})
    assert rem["transfert_compta"] is True


@pytest.mark.asyncio
async def test_transfert_400_sans_ecritures(client):
    """Sans données le transfert retourne 400."""
    resp = await client.post("/api/export-compta/transfert", json={
        "date_debut":  "2024-01-01",
        "date_fin":    "2024-01-31",
        "type_export": "ventes",
    })
    assert resp.status_code == 400


@pytest.mark.asyncio
async def test_transfert_400_date_invalide(client, mock_db):
    """Une date mal formatée retourne 400."""
    await _insert_fac(mock_db)
    resp = await client.post("/api/export-compta/transfert", json={
        "date_debut":  "2024/01/01",   # format incorrect
        "date_fin":    "2024-01-31",
        "type_export": "ventes",
    })
    assert resp.status_code == 400


@pytest.mark.asyncio
async def test_transfert_400_date_debut_apres_fin(client, mock_db):
    """date_debut > date_fin retourne 400."""
    await _insert_fac(mock_db)
    resp = await client.post("/api/export-compta/transfert", json={
        "date_debut":  "2024-01-31",
        "date_fin":    "2024-01-01",
        "type_export": "ventes",
    })
    assert resp.status_code == 400


@pytest.mark.asyncio
async def test_transfert_contenu_archive(client, mock_db):
    """L'archive contient nb_ecritures, total_debit, total_credit."""
    await _insert_fac(mock_db)
    resp = await client.post("/api/export-compta/transfert", json={
        "date_debut":  "2024-01-01",
        "date_fin":    "2024-01-31",
        "type_export": "ventes",
    })
    assert resp.status_code == 201
    data = resp.json()
    assert data["nb_ecritures"]  > 0
    assert data["total_debit"]   > 0
    assert data["total_credit"]  > 0


# ─────────────────────────────────────────────────────────────────────────────
# Tests GET /api/export-compta (liste)
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_liste_vide(client):
    """Sans archives la liste retourne total=0."""
    resp = await client.get("/api/export-compta")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 0
    assert data["items"] == []


@pytest.mark.asyncio
async def test_liste_structure(client, mock_db):
    """La liste retourne total et items."""
    await _insert_fac(mock_db)
    await client.post("/api/export-compta/transfert", json={
        "date_debut":  "2024-01-01",
        "date_fin":    "2024-01-31",
        "type_export": "ventes",
    })
    resp = await client.get("/api/export-compta")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 1
    assert len(data["items"]) == 1


@pytest.mark.asyncio
async def test_liste_pas_de_csv(client, mock_db):
    """Le contenu CSV n'est pas retourné dans la liste (trop volumineux)."""
    await _insert_fac(mock_db)
    await client.post("/api/export-compta/transfert", json={
        "date_debut":  "2024-01-01",
        "date_fin":    "2024-01-31",
        "type_export": "ventes",
    })
    resp = await client.get("/api/export-compta")
    assert resp.status_code == 200
    item = resp.json()["items"][0]
    assert "contenu_csv" not in item


# ─────────────────────────────────────────────────────────────────────────────
# Tests GET /api/export-compta/{id}
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_detail_404(client):
    """Un id inexistant retourne 404."""
    fake_id = str(ObjectId())
    resp = await client.get(f"/api/export-compta/{fake_id}")
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_detail_contient_ecritures(client, mock_db):
    """Le détail contient les écritures reconstituées depuis le CSV."""
    await _insert_fac(mock_db)
    cr = await client.post("/api/export-compta/transfert", json={
        "date_debut":  "2024-01-01",
        "date_fin":    "2024-01-31",
        "type_export": "ventes",
    })
    exp_id = cr.json()["id"]
    resp = await client.get(f"/api/export-compta/{exp_id}")
    assert resp.status_code == 200
    data = resp.json()
    assert "ecritures" in data
    assert len(data["ecritures"]) > 0


@pytest.mark.asyncio
async def test_detail_champs_ecriture_csv(client, mock_db):
    """Les écritures du détail contiennent les champs attendus (miroir CSV)."""
    await _insert_fac(mock_db)
    cr = await client.post("/api/export-compta/transfert", json={
        "date_debut":  "2024-01-01",
        "date_fin":    "2024-01-31",
        "type_export": "ventes",
    })
    exp_id = cr.json()["id"]
    resp = await client.get(f"/api/export-compta/{exp_id}")
    assert resp.status_code == 200
    e = resp.json()["ecritures"][0]
    for champ in ("journal", "date", "compte", "contrepartie", "libelle",
                  "num_piece", "type_ecriture", "taux_tva", "mode_paiement",
                  "debit", "credit", "montant_ht"):
        assert champ in e, f"Champ manquant dans l'écriture du détail : {champ}"


# ─────────────────────────────────────────────────────────────────────────────
# Tests GET /api/export-compta/{id}/download
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_download_404(client):
    """Un id inexistant pour le download retourne 404."""
    fake_id = str(ObjectId())
    resp = await client.get(f"/api/export-compta/{fake_id}/download")
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_download_csv(client, mock_db):
    """Le download retourne un fichier CSV avec l'en-tête correct."""
    await _insert_fac(mock_db)
    cr = await client.post("/api/export-compta/transfert", json={
        "date_debut":  "2024-01-01",
        "date_fin":    "2024-01-31",
        "type_export": "ventes",
    })
    exp_id = cr.json()["id"]
    resp = await client.get(f"/api/export-compta/{exp_id}/download")
    assert resp.status_code == 200
    assert "text/csv" in resp.headers.get("content-type", "")
    content = resp.text
    # L'en-tête CSV doit contenir les colonnes du journal
    assert "Journal" in content
    assert "Compte"  in content
    assert "Débit"   in content


@pytest.mark.asyncio
async def test_download_content_disposition(client, mock_db):
    """Le download a un Content-Disposition avec le nom du fichier."""
    await _insert_fac(mock_db)
    cr = await client.post("/api/export-compta/transfert", json={
        "date_debut":  "2024-01-01",
        "date_fin":    "2024-01-31",
        "type_export": "ventes",
    })
    exp_id = cr.json()["id"]
    resp = await client.get(f"/api/export-compta/{exp_id}/download")
    assert resp.status_code == 200
    cd = resp.headers.get("content-disposition", "")
    assert "attachment" in cd
    assert ".csv" in cd
