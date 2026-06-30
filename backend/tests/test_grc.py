"""Tests Phase 15 — GRC & Campagnes.

Couvre :
  Événements GRC
    - CRUD complet (POST/GET list/GET detail/PUT/DELETE)
    - Filtres : statut, recherche texte (q)
    - Champs nouveaux : heure_evenement, intervenant2, type_intervention_id
  Types d'intervention
    - CRUD complet
    - Protection contre la suppression des types verrouillés
  Utilisateurs GRC
    - CRUD complet (clé : code unique)
    - Rôles : vendeur, intervenant, administrateur, actif
  Alertes GRC
    - CRUD + filtres (statut, priorite, archivee)
    - Actions : traiter, repousser
    - Multi-clients : client_ids (liste)
  Publipostages
    - CRUD + action /envoyer (crée un événement GRC par client)
"""
import pytest

# ─── Données de base ──────────────────────────────────────────────────────────

EVE_BASE = {
    "client_id": "CLI001",
    "titre": "Réclamation livraison",
    "description": "Colis abîmé",
    "type_event": "Réclamation",
    "type_intervention_id": "",
    "statut": "en_cours",
    "priorite": "niv2",
    "moyen_commu": "MAIL",
    "date_evenement": "2025-01-15",
    "heure_evenement": "09:30",
    "resolution": "",
    "assigne_a": "Alice Martin",
    "intervenant2": "Bob Dupont",
}

TI_BASE = {"libelle": "Appel téléphonique", "verrouille": False}
TI_LOCKED = {"libelle": "Visite terrain", "verrouille": True}

USR_BASE = {
    "code": "USR01",
    "nom_complet": "Alice Martin",
    "nom": "Martin",
    "vendeur": True,
    "intervenant": True,
    "administrateur": False,
    "actif": True,
}

ALERTE_BASE = {
    "client_ids": ["CLI001", "CLI002"],
    "titre": "Retard de paiement",
    "description": "Facture F2025-0042 en retard",
    "priorite": "niv1",
    "date_alerte": "2025-01-20",
    "heure_alerte": "08:00",
    "intervenant1": "Alice Martin",
    "intervenant2": "",
    "statut": "en_attente",
    "archivee": False,
}

PUBLI_BASE = {
    "titre": "Campagne printemps 2025",
    "objet": "Nouveautés printemps",
    "corps": "Chers clients, découvrez nos nouveaux produits…",
    "client_ids": ["CLI001", "CLI002", "CLI003"],
    "type_event": "MAIL",
    "statut": "brouillon",
}


# ─── Helpers ──────────────────────────────────────────────────────────────────

async def _create_eve(client, data=None):
    r = await client.post("/api/grc/evenements", json=data or EVE_BASE)
    assert r.status_code == 201, r.text
    return r.json()


async def _create_ti(client, data=None):
    r = await client.post("/api/grc/types-intervention", json=data or TI_BASE)
    assert r.status_code == 201, r.text
    return r.json()


async def _create_usr(client, data=None):
    r = await client.post("/api/grc/utilisateurs", json=data or USR_BASE)
    assert r.status_code == 201, r.text
    return r.json()


async def _create_alerte(client, data=None):
    r = await client.post("/api/grc/alertes", json=data or ALERTE_BASE)
    assert r.status_code == 201, r.text
    return r.json()


async def _create_publi(client, data=None):
    r = await client.post("/api/grc/publipostages", json=data or PUBLI_BASE)
    assert r.status_code == 201, r.text
    return r.json()


# ─────────────────────────────────────────────────────────────────────────────
# ÉVÉNEMENTS GRC
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_eve_create(client):
    """POST /api/grc/evenements retourne 201 avec tous les champs."""
    eve = await _create_eve(client)
    assert "id" in eve
    assert eve["titre"] == EVE_BASE["titre"]
    assert eve["statut"] == "en_cours"
    assert eve["heure_evenement"] == "09:30"
    assert eve["intervenant2"] == "Bob Dupont"


@pytest.mark.asyncio
async def test_eve_list_empty(client):
    """GET /api/grc/evenements retourne items=[] et total=0 sans données."""
    r = await client.get("/api/grc/evenements")
    assert r.status_code == 200
    data = r.json()
    assert data["total"] == 0
    assert data["items"] == []


@pytest.mark.asyncio
async def test_eve_list_returns_created(client):
    """Après création, la liste contient l'événement."""
    await _create_eve(client)
    r = await client.get("/api/grc/evenements")
    assert r.status_code == 200
    data = r.json()
    assert data["total"] == 1
    assert data["items"][0]["titre"] == EVE_BASE["titre"]


@pytest.mark.asyncio
async def test_eve_filter_statut(client):
    """Filtre ?statut= n'retourne que les événements correspondants."""
    await _create_eve(client)
    await _create_eve(client, {**EVE_BASE, "titre": "Événement terminé", "statut": "termine"})
    r = await client.get("/api/grc/evenements?statut=en_cours")
    assert r.status_code == 200
    data = r.json()
    assert data["total"] == 1
    assert data["items"][0]["statut"] == "en_cours"


@pytest.mark.asyncio
async def test_eve_filter_search(client):
    """Filtre ?q= cherche dans titre et description."""
    await _create_eve(client)
    await _create_eve(client, {**EVE_BASE, "titre": "Demande de devis", "description": "Demande catalogue"})
    r = await client.get("/api/grc/evenements?q=Réclamation")
    assert r.status_code == 200
    data = r.json()
    assert data["total"] == 1
    assert "Réclamation" in data["items"][0]["titre"]


@pytest.mark.asyncio
async def test_eve_get_detail(client):
    """GET /api/grc/evenements/{id} retourne le bon document."""
    eve = await _create_eve(client)
    r = await client.get(f"/api/grc/evenements/{eve['id']}")
    assert r.status_code == 200
    assert r.json()["id"] == eve["id"]


@pytest.mark.asyncio
async def test_eve_get_notfound(client):
    """GET avec un id inexistant retourne 404."""
    from bson import ObjectId
    fake_id = str(ObjectId())
    r = await client.get(f"/api/grc/evenements/{fake_id}")
    assert r.status_code == 404


@pytest.mark.asyncio
async def test_eve_update(client):
    """PUT modifie les champs et retourne le document mis à jour."""
    eve = await _create_eve(client)
    updated = {**EVE_BASE, "statut": "termine", "resolution": "Remboursement effectué", "heure_evenement": "14:00"}
    r = await client.put(f"/api/grc/evenements/{eve['id']}", json=updated)
    assert r.status_code == 200
    data = r.json()
    assert data["statut"] == "termine"
    assert data["resolution"] == "Remboursement effectué"
    assert data["heure_evenement"] == "14:00"


@pytest.mark.asyncio
async def test_eve_delete(client):
    """DELETE supprime l'événement (plus trouvable ensuite)."""
    eve = await _create_eve(client)
    r = await client.delete(f"/api/grc/evenements/{eve['id']}")
    assert r.status_code == 204
    r2 = await client.get(f"/api/grc/evenements/{eve['id']}")
    assert r2.status_code == 404


@pytest.mark.asyncio
async def test_eve_type_intervention_id(client):
    """type_intervention_id est conservé dans l'événement."""
    ti = await _create_ti(client)
    eve = await _create_eve(client, {**EVE_BASE, "type_intervention_id": ti["id"]})
    assert eve["type_intervention_id"] == ti["id"]


# ─────────────────────────────────────────────────────────────────────────────
# TYPES D'INTERVENTION
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_ti_create(client):
    """POST /api/grc/types-intervention retourne 201 avec libelle."""
    ti = await _create_ti(client)
    assert ti["libelle"] == TI_BASE["libelle"]
    assert ti["verrouille"] is False


@pytest.mark.asyncio
async def test_ti_list(client):
    """La liste retourne tous les types créés."""
    await _create_ti(client, TI_BASE)
    await _create_ti(client, TI_LOCKED)
    r = await client.get("/api/grc/types-intervention")
    assert r.status_code == 200
    data = r.json()
    assert len(data) == 2


@pytest.mark.asyncio
async def test_ti_update(client):
    """PUT modifie le libellé."""
    ti = await _create_ti(client)
    r = await client.put(f"/api/grc/types-intervention/{ti['id']}", json={"libelle": "Visio-conférence", "verrouille": False})
    assert r.status_code == 200
    assert r.json()["libelle"] == "Visio-conférence"


@pytest.mark.asyncio
async def test_ti_delete_unlocked(client):
    """DELETE supprime un type non verrouillé."""
    ti = await _create_ti(client)
    r = await client.delete(f"/api/grc/types-intervention/{ti['id']}")
    assert r.status_code == 204


@pytest.mark.asyncio
async def test_ti_delete_locked_refused(client):
    """DELETE refusé (400) pour un type verrouillé (COL_Verrouille)."""
    ti = await _create_ti(client, TI_LOCKED)
    r = await client.delete(f"/api/grc/types-intervention/{ti['id']}")
    assert r.status_code == 400
    assert "verrouillé" in r.json()["detail"].lower()


# ─────────────────────────────────────────────────────────────────────────────
# UTILISATEURS GRC
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_usr_create(client):
    """POST /api/grc/utilisateurs retourne 201 avec tous les champs."""
    usr = await _create_usr(client)
    assert usr["code"] == "USR01"
    assert usr["vendeur"] is True
    assert usr["intervenant"] is True
    assert usr["actif"] is True


@pytest.mark.asyncio
async def test_usr_list(client):
    """La liste retourne les utilisateurs créés."""
    await _create_usr(client)
    r = await client.get("/api/grc/utilisateurs")
    assert r.status_code == 200
    assert len(r.json()) == 1


@pytest.mark.asyncio
async def test_usr_duplicate_code_refused(client):
    """Un code déjà existant retourne 400."""
    await _create_usr(client)
    r = await client.post("/api/grc/utilisateurs", json=USR_BASE)
    assert r.status_code == 400


@pytest.mark.asyncio
async def test_usr_update(client):
    """PUT modifie les rôles."""
    await _create_usr(client)
    r = await client.put("/api/grc/utilisateurs/USR01", json={**USR_BASE, "administrateur": True, "actif": False})
    assert r.status_code == 200
    data = r.json()
    assert data["administrateur"] is True
    assert data["actif"] is False


@pytest.mark.asyncio
async def test_usr_delete(client):
    """DELETE supprime l'utilisateur."""
    await _create_usr(client)
    r = await client.delete("/api/grc/utilisateurs/USR01")
    assert r.status_code == 204
    r2 = await client.get("/api/grc/utilisateurs")
    assert len(r2.json()) == 0


# ─────────────────────────────────────────────────────────────────────────────
# ALERTES GRC
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_alerte_create(client):
    """POST /api/grc/alertes retourne 201 avec statut=en_attente et client_ids."""
    alerte = await _create_alerte(client)
    assert "id" in alerte
    assert alerte["statut"] == "en_attente"
    assert alerte["client_ids"] == ["CLI001", "CLI002"]
    assert alerte["priorite"] == "niv1"


@pytest.mark.asyncio
async def test_alerte_list_default_non_archivees(client):
    """Par défaut la liste n'inclut pas les alertes archivées."""
    await _create_alerte(client)
    await _create_alerte(client, {**ALERTE_BASE, "titre": "Archivée", "archivee": True})
    r = await client.get("/api/grc/alertes")
    assert r.status_code == 200
    data = r.json()
    for a in data["items"]:
        assert a["archivee"] is False


@pytest.mark.asyncio
async def test_alerte_filter_archivees(client):
    """?archivee=true retourne les alertes archivées."""
    await _create_alerte(client, {**ALERTE_BASE, "archivee": True})
    r = await client.get("/api/grc/alertes?archivee=true")
    assert r.status_code == 200
    data = r.json()
    assert data["total"] >= 1
    assert data["items"][0]["archivee"] is True


@pytest.mark.asyncio
async def test_alerte_filter_priorite(client):
    """Filtre ?priorite= ne retourne que les alertes de cette priorité."""
    await _create_alerte(client)
    await _create_alerte(client, {**ALERTE_BASE, "titre": "Basse priorité", "priorite": "niv5"})
    r = await client.get("/api/grc/alertes?priorite=niv1")
    assert r.status_code == 200
    items = r.json()["items"]
    assert all(a["priorite"] == "niv1" for a in items)


@pytest.mark.asyncio
async def test_alerte_traiter(client):
    """POST /traiter passe le statut à 'traite'."""
    alerte = await _create_alerte(client)
    r = await client.post(f"/api/grc/alertes/{alerte['id']}/traiter",
                          json={"intervenant": "Alice Martin", "commentaire": "Résolu"})
    assert r.status_code == 200
    data = r.json()
    assert data["statut"] == "traite"


@pytest.mark.asyncio
async def test_alerte_repousser(client):
    """POST /repousser passe le statut à 'repoussee' et met à jour la date."""
    alerte = await _create_alerte(client)
    r = await client.post(f"/api/grc/alertes/{alerte['id']}/repousser",
                          json={"nouvelle_date": "2025-02-01", "nouvelle_heure": "10:00"})
    assert r.status_code == 200
    data = r.json()
    assert data["statut"] == "repoussee"
    assert data["date_alerte"] == "2025-02-01"


@pytest.mark.asyncio
async def test_alerte_update(client):
    """PUT modifie la description et la priorité."""
    alerte = await _create_alerte(client)
    r = await client.put(f"/api/grc/alertes/{alerte['id']}",
                         json={**ALERTE_BASE, "description": "Mise à jour", "priorite": "niv3"})
    assert r.status_code == 200
    data = r.json()
    assert data["description"] == "Mise à jour"
    assert data["priorite"] == "niv3"


@pytest.mark.asyncio
async def test_alerte_delete(client):
    """DELETE supprime l'alerte."""
    alerte = await _create_alerte(client)
    r = await client.delete(f"/api/grc/alertes/{alerte['id']}")
    assert r.status_code == 204


@pytest.mark.asyncio
async def test_alerte_multi_clients(client):
    """Une alerte peut être associée à plusieurs clients (TB_ClientsAssocies)."""
    alerte = await _create_alerte(client, {**ALERTE_BASE, "client_ids": ["A", "B", "C", "D"]})
    assert len(alerte["client_ids"]) == 4


# ─────────────────────────────────────────────────────────────────────────────
# PUBLIPOSTAGES
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_publi_create(client):
    """POST /api/grc/publipostages retourne 201 avec statut=brouillon."""
    publi = await _create_publi(client)
    assert "id" in publi
    assert publi["statut"] == "brouillon"
    assert publi["titre"] == PUBLI_BASE["titre"]


@pytest.mark.asyncio
async def test_publi_list(client):
    """La liste des publipostages contient le document créé."""
    await _create_publi(client)
    r = await client.get("/api/grc/publipostages")
    assert r.status_code == 200
    data = r.json()
    assert len(data) >= 1


@pytest.mark.asyncio
async def test_publi_envoyer_cree_evenements(client, mock_db):
    """POST /envoyer crée un événement GRC par client (BT_LANCER_MAILING)."""
    publi = await _create_publi(client)
    nb_clients = len(PUBLI_BASE["client_ids"])
    r = await client.post(f"/api/grc/publipostages/{publi['id']}/envoyer")
    assert r.status_code == 200
    # Vérification directe en base : nb_clients événements créés
    count = await mock_db.grc_evenements.count_documents({"type_event": PUBLI_BASE["type_event"]})
    assert count == nb_clients


@pytest.mark.asyncio
async def test_publi_envoyer_change_statut(client):
    """Après /envoyer le statut passe à 'envoye'."""
    publi = await _create_publi(client)
    r = await client.post(f"/api/grc/publipostages/{publi['id']}/envoyer")
    assert r.status_code == 200
    data = r.json()
    assert data["statut"] == "envoye"


@pytest.mark.asyncio
async def test_publi_envoyer_deux_fois_refuse(client):
    """Renvoyer un publipostage déjà envoyé retourne 400."""
    publi = await _create_publi(client)
    await client.post(f"/api/grc/publipostages/{publi['id']}/envoyer")
    r2 = await client.post(f"/api/grc/publipostages/{publi['id']}/envoyer")
    assert r2.status_code == 400


@pytest.mark.asyncio
async def test_publi_delete(client):
    """DELETE supprime le publipostage."""
    publi = await _create_publi(client)
    r = await client.delete(f"/api/grc/publipostages/{publi['id']}")
    assert r.status_code == 204
