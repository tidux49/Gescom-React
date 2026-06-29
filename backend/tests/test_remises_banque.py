"""Tests module Remises en banque — Phase 11.

Couvre :
  - GET /api/remises-banque/disponibles (encaissements sans remise)
  - GET /api/remises-banque (liste avec filtres)
  - POST /api/remises-banque (création, numérotation, marquage encaissements)
  - GET /api/remises-banque/{id} (détail + encaissements liés)
  - DELETE /api/remises-banque/{id} (suppression + dé-marquage)
  - Libellé automatique (chèque vs espèces) — _libelle_auto
  - Blocage doublon (encaissement déjà dans une remise)
  - Blocage date (encaissement postérieur à la date de remise)
  - Blocage suppression si transfert_compta=True
  - Disparition des encaissements marqués de /disponibles
"""
import pytest


# ─────────────────────────────────────────────────────────────────────────────
# Helpers / données de test
# ─────────────────────────────────────────────────────────────────────────────

ENC_BASE = {
    "reference":         "ENC-2024-0001",
    "client_id":         "CLI01",
    "client_nom":        "Acme SA",
    "date_encaissement": "2024-01-15",
    "mode_paiement":     "CHEQUE",
    "reference_banque":  "CHQ-99999",
    "montant":           500.0,
    "affectations":      [{"facture_numero": "F2024-0001", "montant": 500.0}],
}

ENC_ESPECE = {
    "reference":         "ENC-2024-0002",
    "client_id":         "CLI02",
    "client_nom":        "Beta SAS",
    "date_encaissement": "2024-01-20",
    "mode_paiement":     "ESPECE",
    "reference_banque":  "",
    "montant":           250.0,
    "affectations":      [],
}

REMISE_BODY = {
    "banque":           "BNP",
    "mode_paiement":    "CHEQUE",
    "date_remise":      "2024-01-31",
    "libelle":          "",
    "encaissement_ids": [],   # à remplir dans chaque test
}


async def _insert_enc(mock_db, doc=None) -> str:
    """Insère un encaissement et retourne son id (str)."""
    doc = (doc or ENC_BASE).copy()
    res = await mock_db.encaissements.insert_one(doc)
    return str(res.inserted_id)


# ─────────────────────────────────────────────────────────────────────────────
# /disponibles
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_disponibles_vide(client):
    """Sans encaissements, la liste est vide."""
    resp = await client.get("/api/remises-banque/disponibles")
    assert resp.status_code == 200
    assert resp.json() == []


@pytest.mark.asyncio
async def test_disponibles_retourne_encaissements_non_remis(client, mock_db):
    """Les encaissements sans id_remise_banque apparaissent dans /disponibles."""
    await _insert_enc(mock_db)
    resp = await client.get("/api/remises-banque/disponibles")
    assert resp.status_code == 200
    items = resp.json()
    assert len(items) == 1
    assert items[0]["reference"] == "ENC-2024-0001"
    assert items[0]["montant"]   == 500.0


@pytest.mark.asyncio
async def test_disponibles_structure_champs(client, mock_db):
    """Chaque élément de /disponibles contient les champs requis."""
    await _insert_enc(mock_db)
    resp = await client.get("/api/remises-banque/disponibles")
    assert resp.status_code == 200
    item = resp.json()[0]
    for champ in ("id", "reference", "client_id", "client_nom",
                  "date_encaissement", "mode_paiement", "reference_banque",
                  "montant", "factures"):
        assert champ in item, f"Champ manquant : {champ}"


@pytest.mark.asyncio
async def test_disponibles_filtre_mode_paiement(client, mock_db):
    """Le filtre mode_paiement ne retourne que les encaissements correspondants."""
    await _insert_enc(mock_db, ENC_BASE)
    await _insert_enc(mock_db, ENC_ESPECE)
    resp = await client.get("/api/remises-banque/disponibles?mode_paiement=CHEQUE")
    assert resp.status_code == 200
    items = resp.json()
    assert len(items) == 1
    assert items[0]["mode_paiement"] == "CHEQUE"


@pytest.mark.asyncio
async def test_disponibles_filtre_date_debut(client, mock_db):
    """date_debut exclut les encaissements antérieurs."""
    await _insert_enc(mock_db, ENC_BASE)    # 2024-01-15
    await _insert_enc(mock_db, ENC_ESPECE)  # 2024-01-20
    resp = await client.get("/api/remises-banque/disponibles?date_debut=2024-01-18")
    assert resp.status_code == 200
    items = resp.json()
    assert len(items) == 1
    assert items[0]["reference"] == "ENC-2024-0002"


@pytest.mark.asyncio
async def test_disponibles_exclut_encaissements_marques(client, mock_db):
    """Un encaissement avec id_remise_banque n'apparaît plus dans /disponibles."""
    await mock_db.encaissements.insert_one({
        **ENC_BASE, "id_remise_banque": "some-remise-id"
    })
    resp = await client.get("/api/remises-banque/disponibles")
    assert resp.status_code == 200
    assert resp.json() == []


# ─────────────────────────────────────────────────────────────────────────────
# Liste des remises
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_list_remises_vide(client):
    """Sans remises, retourne total=0 et items=[]."""
    resp = await client.get("/api/remises-banque")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 0
    assert data["items"] == []


@pytest.mark.asyncio
async def test_list_remises_structure(client, mock_db):
    """La liste retourne bien les champs attendus pour chaque remise."""
    enc_id = await _insert_enc(mock_db)
    await client.post("/api/remises-banque", json={**REMISE_BODY, "encaissement_ids": [enc_id]})
    resp = await client.get("/api/remises-banque")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 1
    item = data["items"][0]
    for champ in ("id", "numero", "banque", "date_remise", "mode_paiement",
                  "libelle", "montant_total", "nb_encaissements", "transfert_compta"):
        assert champ in item, f"Champ manquant : {champ}"


# ─────────────────────────────────────────────────────────────────────────────
# Création
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_creer_remise(client, mock_db):
    """Création minimale : la remise est créée avec les bons champs."""
    enc_id = await _insert_enc(mock_db)
    resp = await client.post("/api/remises-banque", json={**REMISE_BODY, "encaissement_ids": [enc_id]})
    assert resp.status_code == 201
    data = resp.json()
    assert data["banque"]           == "BNP"
    assert data["mode_paiement"]    == "CHEQUE"
    assert data["date_remise"]      == "2024-01-31"
    assert data["montant_total"]    == 500.0
    assert data["nb_encaissements"] == 1
    assert data["transfert_compta"] is False
    assert "id" in data


@pytest.mark.asyncio
async def test_creer_remise_numerotation(client, mock_db):
    """Le numéro suit le format REM-YYYYMM-XXXX."""
    enc_id = await _insert_enc(mock_db)
    resp = await client.post("/api/remises-banque", json={**REMISE_BODY, "encaissement_ids": [enc_id]})
    assert resp.status_code == 201
    numero = resp.json()["numero"]
    assert numero.startswith("REM-")
    parts = numero.split("-")
    assert len(parts) == 3
    assert len(parts[1]) == 6   # YYYYMM
    assert parts[2].isdigit()   # XXXX


@pytest.mark.asyncio
async def test_creer_remise_numerotation_sequentielle(client, mock_db):
    """Deux remises créées reçoivent des numéros séquentiels."""
    enc1 = await _insert_enc(mock_db, ENC_BASE)
    enc2 = await _insert_enc(mock_db, ENC_ESPECE)
    r1 = await client.post("/api/remises-banque", json={**REMISE_BODY, "encaissement_ids": [enc1]})
    r2 = await client.post("/api/remises-banque", json={
        **REMISE_BODY, "banque": "SG", "mode_paiement": "ESPECE",
        "encaissement_ids": [enc2],
    })
    assert r1.status_code == 201
    assert r2.status_code == 201
    seq1 = int(r1.json()["numero"].split("-")[-1])
    seq2 = int(r2.json()["numero"].split("-")[-1])
    assert seq2 == seq1 + 1


@pytest.mark.asyncio
async def test_creer_remise_libelle_auto_cheque(client, mock_db):
    """Sans libellé, le libellé auto pour un chèque suit le format WLangage."""
    enc_id = await _insert_enc(mock_db)
    resp = await client.post("/api/remises-banque", json={
        **REMISE_BODY, "libelle": "", "encaissement_ids": [enc_id],
    })
    assert resp.status_code == 201
    libelle = resp.json()["libelle"]
    assert "Remise du" in libelle
    assert "BNP" in libelle


@pytest.mark.asyncio
async def test_creer_remise_libelle_auto_especes(client, mock_db):
    """Libellé auto pour espèces : 'Remise d'espèces du … - Banque : …'."""
    enc_id = await _insert_enc(mock_db, ENC_ESPECE)
    resp = await client.post("/api/remises-banque", json={
        "banque": "CAISSE", "mode_paiement": "ESPECE",
        "date_remise": "2024-01-31", "libelle": "",
        "encaissement_ids": [enc_id],
    })
    assert resp.status_code == 201
    libelle = resp.json()["libelle"]
    assert "espèces" in libelle.lower() or "especes" in libelle.lower()
    assert "CAISSE" in libelle


@pytest.mark.asyncio
async def test_creer_remise_libelle_saisi_conserve(client, mock_db):
    """Si le libellé est fourni, il est conservé (pas de libellé auto)."""
    enc_id = await _insert_enc(mock_db)
    resp = await client.post("/api/remises-banque", json={
        **REMISE_BODY, "libelle": "Mon libellé perso", "encaissement_ids": [enc_id],
    })
    assert resp.status_code == 201
    assert resp.json()["libelle"] == "Mon libellé perso"


@pytest.mark.asyncio
async def test_creer_remise_marque_encaissements(client, mock_db):
    """Après création, les encaissements ont id_remise_banque et numero_remise."""
    enc_id = await _insert_enc(mock_db)
    resp = await client.post("/api/remises-banque", json={**REMISE_BODY, "encaissement_ids": [enc_id]})
    assert resp.status_code == 201
    remise_id = resp.json()["id"]
    numero    = resp.json()["numero"]

    from bson import ObjectId
    enc = await mock_db.encaissements.find_one({"_id": ObjectId(enc_id)})
    assert enc["id_remise_banque"] == remise_id
    assert enc["numero_remise"]    == numero


@pytest.mark.asyncio
async def test_creer_remise_encaissements_disparaissent_disponibles(client, mock_db):
    """Les encaissements marqués n'apparaissent plus dans /disponibles."""
    enc_id = await _insert_enc(mock_db)
    await client.post("/api/remises-banque", json={**REMISE_BODY, "encaissement_ids": [enc_id]})
    resp = await client.get("/api/remises-banque/disponibles")
    assert resp.status_code == 200
    assert resp.json() == []


@pytest.mark.asyncio
async def test_creer_remise_sans_encaissements_400(client):
    """Création sans aucun encaissement sélectionné → 400."""
    resp = await client.post("/api/remises-banque", json={**REMISE_BODY, "encaissement_ids": []})
    assert resp.status_code == 400


@pytest.mark.asyncio
async def test_creer_remise_date_invalide_400(client, mock_db):
    """Date de remise invalide → 400."""
    enc_id = await _insert_enc(mock_db)
    resp = await client.post("/api/remises-banque", json={
        **REMISE_BODY, "date_remise": "pas-une-date", "encaissement_ids": [enc_id],
    })
    assert resp.status_code == 400


@pytest.mark.asyncio
async def test_creer_remise_encaissement_deja_remis_409(client, mock_db):
    """Encaissement déjà dans une remise → 409 (doublon interdit)."""
    enc_id = await _insert_enc(mock_db)
    # Première remise
    await client.post("/api/remises-banque", json={**REMISE_BODY, "encaissement_ids": [enc_id]})
    # Deuxième tentative avec le même encaissement
    resp = await client.post("/api/remises-banque", json={**REMISE_BODY, "encaissement_ids": [enc_id]})
    assert resp.status_code == 409


@pytest.mark.asyncio
async def test_creer_remise_encaissement_posterieur_400(client, mock_db):
    """Encaissement postérieur à la date de remise → 400."""
    # encaissement au 2024-02-10, remise au 2024-01-31
    enc = {**ENC_BASE, "date_encaissement": "2024-02-10"}
    enc_id = await _insert_enc(mock_db, enc)
    resp = await client.post("/api/remises-banque", json={**REMISE_BODY, "encaissement_ids": [enc_id]})
    assert resp.status_code == 400


# ─────────────────────────────────────────────────────────────────────────────
# Détail
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_get_remise_detail(client, mock_db):
    """GET /{id} retourne la remise avec ses encaissements."""
    enc_id = await _insert_enc(mock_db)
    create_resp = await client.post("/api/remises-banque", json={**REMISE_BODY, "encaissement_ids": [enc_id]})
    remise_id   = create_resp.json()["id"]

    resp = await client.get(f"/api/remises-banque/{remise_id}")
    assert resp.status_code == 200
    data = resp.json()
    assert data["id"]      == remise_id
    assert data["banque"]  == "BNP"
    assert "encaissements" in data
    assert len(data["encaissements"]) == 1
    enc = data["encaissements"][0]
    assert enc["reference"] == "ENC-2024-0001"
    assert enc["montant"]   == 500.0


@pytest.mark.asyncio
async def test_get_remise_detail_champs_encaissement(client, mock_db):
    """Les encaissements du détail contiennent tous les champs requis."""
    enc_id    = await _insert_enc(mock_db)
    cr        = await client.post("/api/remises-banque", json={**REMISE_BODY, "encaissement_ids": [enc_id]})
    remise_id = cr.json()["id"]

    resp = await client.get(f"/api/remises-banque/{remise_id}")
    assert resp.status_code == 200
    enc = resp.json()["encaissements"][0]
    for champ in ("id", "reference", "client_nom", "date_encaissement",
                  "mode_paiement", "reference_banque", "montant", "factures"):
        assert champ in enc, f"Champ manquant : {champ}"


@pytest.mark.asyncio
async def test_get_remise_introuvable_404(client):
    """GET avec un id inexistant → 404."""
    resp = await client.get("/api/remises-banque/507f1f77bcf86cd799439011")
    assert resp.status_code == 404


# ─────────────────────────────────────────────────────────────────────────────
# Suppression
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_supprimer_remise(client, mock_db):
    """DELETE /{id} supprime la remise (204) et elle n'est plus listée."""
    enc_id    = await _insert_enc(mock_db)
    cr        = await client.post("/api/remises-banque", json={**REMISE_BODY, "encaissement_ids": [enc_id]})
    remise_id = cr.json()["id"]

    del_resp = await client.delete(f"/api/remises-banque/{remise_id}")
    assert del_resp.status_code == 204

    list_resp = await client.get("/api/remises-banque")
    assert list_resp.json()["total"] == 0


@pytest.mark.asyncio
async def test_supprimer_remise_demarque_encaissements(client, mock_db):
    """Après suppression, les encaissements réapparaissent dans /disponibles."""
    enc_id    = await _insert_enc(mock_db)
    cr        = await client.post("/api/remises-banque", json={**REMISE_BODY, "encaissement_ids": [enc_id]})
    remise_id = cr.json()["id"]

    await client.delete(f"/api/remises-banque/{remise_id}")

    disp_resp = await client.get("/api/remises-banque/disponibles")
    assert disp_resp.status_code == 200
    items = disp_resp.json()
    assert len(items) == 1
    assert items[0]["id"] == enc_id


@pytest.mark.asyncio
async def test_supprimer_remise_comptabilisee_409(client, mock_db):
    """Suppression d'une remise avec transfert_compta=True → 409 (RE_TRANSFERT_COMPTA)."""
    enc_id    = await _insert_enc(mock_db)
    cr        = await client.post("/api/remises-banque", json={**REMISE_BODY, "encaissement_ids": [enc_id]})
    remise_id = cr.json()["id"]

    from bson import ObjectId
    await mock_db.remises_banque.update_one(
        {"_id": ObjectId(remise_id)},
        {"$set": {"transfert_compta": True}},
    )

    resp = await client.delete(f"/api/remises-banque/{remise_id}")
    assert resp.status_code == 409


@pytest.mark.asyncio
async def test_supprimer_remise_introuvable_404(client):
    """DELETE avec un id inexistant → 404."""
    resp = await client.delete("/api/remises-banque/507f1f77bcf86cd799439011")
    assert resp.status_code == 404


# ─────────────────────────────────────────────────────────────────────────────
# Filtres liste
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_list_remises_filtre_mode_paiement(client, mock_db):
    """Le filtre mode_paiement sur la liste retourne uniquement les remises correspondantes."""
    enc1 = await _insert_enc(mock_db, ENC_BASE)
    enc2 = await _insert_enc(mock_db, ENC_ESPECE)
    await client.post("/api/remises-banque", json={
        **REMISE_BODY, "encaissement_ids": [enc1],
    })
    await client.post("/api/remises-banque", json={
        "banque": "CAISSE", "mode_paiement": "ESPECE",
        "date_remise": "2024-01-31", "libelle": "",
        "encaissement_ids": [enc2],
    })

    resp = await client.get("/api/remises-banque?mode_paiement=ESPECE")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 1
    assert data["items"][0]["mode_paiement"] == "ESPECE"


@pytest.mark.asyncio
async def test_list_remises_filtre_date_debut(client, mock_db):
    """Le filtre date_debut sur la liste n'inclut que les remises >= date."""
    enc1 = await _insert_enc(mock_db, ENC_BASE)
    enc2 = await _insert_enc(mock_db, ENC_ESPECE)
    await client.post("/api/remises-banque", json={
        **REMISE_BODY, "date_remise": "2024-01-15", "encaissement_ids": [enc1],
    })
    await client.post("/api/remises-banque", json={
        **REMISE_BODY, "date_remise": "2024-03-01", "encaissement_ids": [enc2],
    })

    resp = await client.get("/api/remises-banque?date_debut=2024-02-01")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 1
    assert data["items"][0]["date_remise"] == "2024-03-01"
