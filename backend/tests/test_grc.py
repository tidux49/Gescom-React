"""Tests Phase 15 — GRC & Campagnes.

Couvre :
  Moyens de communication
    - CRUD complet
    - 404 sur update/delete inexistant

  Événements GRC
    - CRUD complet (POST/GET list/GET detail/PUT/DELETE)
    - Filtres : client_id, statut, recherche texte (q), pagination
    - Champs : heure_evenement, intervenant2, type_intervention_id
    - Historique par client

  Types d'intervention
    - CRUD complet
    - Protection verrouillé (409)

  Utilisateurs GRC
    - CRUD complet (clé : code unique)
    - Rôles : vendeur, intervenant, administrateur, actif
    - Filtre ?intervenant=

  Alertes GRC
    - CRUD + filtres (statut, priorite, archivee, client_id)
    - Actions : traiter (query param), repousser (query param)
    - Multi-clients : client_ids (liste)
    - Alerte déjà traitée = 409 sur re-traitement

  Publipostages
    - CRUD + action /envoyer (crée un événement GRC par client)
    - Double envoi refusé (409)

  Campagnes mail
    - CRUD complet
    - Envoi → statut termine, nb_envoyes
    - Modification/suppression d'une campagne non brouillon = 409
    - Envoyer avec filtre famille

  Campagnes SMS
    - CRUD complet + validations champs obligatoires
    - Envoi → statut termine
    - Suppression d'une campagne terminée = 409

  Programme de fidélité
    - GET/PUT config
    - Crédit CA, Point, Passage
    - Reset compteurs
    - Historique des opérations
    - Classement top clients

  Cartes cadeaux
    - CRUD complet
    - Numérotation séquentielle CC-XXXXXX
    - Validité 3 ans par défaut
    - Bloquer / Débloquer
    - Utiliser (partiel + total → soldée)
    - Erreurs : montant négatif, montant > solde, carte bloquée, carte soldée
"""
import pytest
from bson import ObjectId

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
    "archivee": False,
}

PUBLI_BASE = {
    "titre": "Campagne printemps 2025",
    "objet": "Nouveautés printemps",
    "corps": "Chers clients, découvrez nos nouveaux produits…",
    "client_ids": ["CLI001", "CLI002", "CLI003"],
    "type_event": "MAIL",
    "support": "MAIL",
    "statut": "brouillon",
}

CAMP_MAIL_BASE = {
    "nom": "Newsletter été 2025",
    "sujet": "Nos vins de l'été",
    "corps_html": "<p>Chers clients, découvrez...</p>",
    "expediteur_nom": "Domaine du Soleil",
    "expediteur_email": "contact@domaine.fr",
    "client_ids": [],
    "filtre_famille": "",
}

CAMP_SMS_BASE = {
    "nom": "Promo Rosé Été",
    "expediteur": "DomaineSoleil",
    "contenu_sms": "Profitez de -15% sur nos rosés ce week-end ! Code ROSE15",
    "client_ids": ["CLI001", "CLI002"],
    "filtre_famille": "",
}

MOYEN_BASE = {
    "libelle": "Email",
    "couleur": "#0000FF",
    "image": "",
    "verrouille": False,
}

CARTE_BASE = {
    "montant": 100.0,
    "donateur": "Marie Dupont",
    "code_client": "CLI001",
    "message": "Bon anniversaire !",
    "date_debut_validite": "",
    "date_fin_validite": "",
    "num_commande": None,
    "num_facture": None,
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


async def _create_camp_mail(client, data=None):
    r = await client.post("/api/campagnes-mail", json=data or CAMP_MAIL_BASE)
    assert r.status_code == 201, r.text
    return r.json()


async def _create_camp_sms(client, data=None):
    r = await client.post("/api/campagnes-sms", json=data or CAMP_SMS_BASE)
    assert r.status_code == 201, r.text
    return r.json()


async def _create_moyen(client, data=None):
    r = await client.post("/api/grc/moyens-commu", json=data or MOYEN_BASE)
    assert r.status_code == 201, r.text
    return r.json()


async def _create_carte(client, data=None):
    r = await client.post("/api/cartes-cadeaux", json=data or CARTE_BASE)
    assert r.status_code == 201, r.text
    return r.json()


# ─────────────────────────────────────────────────────────────────────────────
# MOYENS DE COMMUNICATION
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_moyen_create(client):
    """POST /api/grc/moyens-commu retourne 201 avec les champs."""
    m = await _create_moyen(client)
    assert "id" in m
    assert m["libelle"] == "Email"
    assert m["couleur"] == "#0000FF"
    assert m["verrouille"] is False


@pytest.mark.asyncio
async def test_moyen_list_empty(client):
    """GET /api/grc/moyens-commu retourne [] sans données."""
    r = await client.get("/api/grc/moyens-commu")
    assert r.status_code == 200
    assert r.json() == []


@pytest.mark.asyncio
async def test_moyen_list_returns_created(client):
    """La liste retourne le moyen créé."""
    await _create_moyen(client)
    r = await client.get("/api/grc/moyens-commu")
    assert r.status_code == 200
    assert len(r.json()) == 1
    assert r.json()[0]["libelle"] == "Email"


@pytest.mark.asyncio
async def test_moyen_update(client):
    """PUT modifie le libellé et la couleur."""
    m = await _create_moyen(client)
    r = await client.put(f"/api/grc/moyens-commu/{m['id']}",
                         json={"libelle": "Téléphone", "couleur": "#FF0000", "image": "", "verrouille": False})
    assert r.status_code == 200
    data = r.json()
    assert data["libelle"] == "Téléphone"
    assert data["couleur"] == "#FF0000"


@pytest.mark.asyncio
async def test_moyen_update_notfound(client):
    """PUT avec id inexistant retourne 404."""
    r = await client.put(f"/api/grc/moyens-commu/{str(ObjectId())}",
                         json={"libelle": "X", "couleur": "#000", "image": "", "verrouille": False})
    assert r.status_code == 404


@pytest.mark.asyncio
async def test_moyen_delete(client):
    """DELETE supprime le moyen de communication."""
    m = await _create_moyen(client)
    r = await client.delete(f"/api/grc/moyens-commu/{m['id']}")
    assert r.status_code == 204
    r2 = await client.get("/api/grc/moyens-commu")
    assert len(r2.json()) == 0


@pytest.mark.asyncio
async def test_moyen_delete_notfound(client):
    """DELETE avec id inexistant retourne 404."""
    r = await client.delete(f"/api/grc/moyens-commu/{str(ObjectId())}")
    assert r.status_code == 404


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
    """Filtre ?statut= ne retourne que les événements correspondants."""
    await _create_eve(client)
    await _create_eve(client, {**EVE_BASE, "titre": "Événement terminé", "statut": "termine"})
    r = await client.get("/api/grc/evenements?statut=en_cours")
    assert r.status_code == 200
    data = r.json()
    assert data["total"] == 1
    assert data["items"][0]["statut"] == "en_cours"


@pytest.mark.asyncio
async def test_eve_filter_client_id(client):
    """Filtre ?client_id= ne retourne que les événements de ce client."""
    await _create_eve(client)
    await _create_eve(client, {**EVE_BASE, "client_id": "CLI999", "titre": "Autre client"})
    r = await client.get("/api/grc/evenements?client_id=CLI001")
    data = r.json()
    assert data["total"] == 1
    assert data["items"][0]["client_id"] == "CLI001"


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
    r = await client.get(f"/api/grc/evenements/{str(ObjectId())}")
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
async def test_eve_date_auto_si_vide(client):
    """Si date_evenement est vide, la date du jour est assignée automatiquement."""
    eve = await _create_eve(client, {**EVE_BASE, "date_evenement": ""})
    assert eve["date_evenement"] != ""


@pytest.mark.asyncio
async def test_eve_type_intervention_id(client):
    """type_intervention_id est conservé dans l'événement."""
    ti = await _create_ti(client)
    eve = await _create_eve(client, {**EVE_BASE, "type_intervention_id": ti["id"]})
    assert eve["type_intervention_id"] == ti["id"]


@pytest.mark.asyncio
async def test_historique_client(client):
    """GET /api/grc/historique/{client_id} retourne les événements du client."""
    await _create_eve(client, {**EVE_BASE, "client_id": "CLI100"})
    await _create_eve(client, {**EVE_BASE, "client_id": "CLI100", "titre": "Deuxième contact"})
    await _create_eve(client, {**EVE_BASE, "client_id": "CLI999"})  # autre client
    r = await client.get("/api/grc/historique/CLI100")
    assert r.status_code == 200
    data = r.json()
    assert data["client_id"] == "CLI100"
    assert data["nb_evenements"] == 2
    assert len(data["evenements"]) == 2


@pytest.mark.asyncio
async def test_historique_client_vide(client):
    """Historique d'un client sans événements retourne nb_evenements=0."""
    r = await client.get("/api/grc/historique/CLI_NOUVEAU")
    assert r.status_code == 200
    data = r.json()
    assert data["nb_evenements"] == 0
    assert data["evenements"] == []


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
async def test_ti_list_search(client):
    """Filtre ?q= cherche dans le libellé."""
    await _create_ti(client, TI_BASE)
    await _create_ti(client, {"libelle": "Email automatique", "verrouille": False})
    r = await client.get("/api/grc/types-intervention?q=Appel")
    assert r.status_code == 200
    data = r.json()
    assert len(data) == 1
    assert "Appel" in data[0]["libelle"]


@pytest.mark.asyncio
async def test_ti_update(client):
    """PUT modifie le libellé."""
    ti = await _create_ti(client)
    r = await client.put(f"/api/grc/types-intervention/{ti['id']}",
                         json={"libelle": "Visio-conférence", "verrouille": False})
    assert r.status_code == 200
    assert r.json()["libelle"] == "Visio-conférence"


@pytest.mark.asyncio
async def test_ti_update_locked_refused(client):
    """PUT refusé (409) pour un type verrouillé."""
    ti = await _create_ti(client, TI_LOCKED)
    r = await client.put(f"/api/grc/types-intervention/{ti['id']}",
                         json={"libelle": "Modifié", "verrouille": True})
    assert r.status_code == 409


@pytest.mark.asyncio
async def test_ti_delete_unlocked(client):
    """DELETE supprime un type non verrouillé."""
    ti = await _create_ti(client)
    r = await client.delete(f"/api/grc/types-intervention/{ti['id']}")
    assert r.status_code == 204


@pytest.mark.asyncio
async def test_ti_delete_locked_refused(client):
    """DELETE refusé (409) pour un type verrouillé (COL_Verrouille)."""
    ti = await _create_ti(client, TI_LOCKED)
    r = await client.delete(f"/api/grc/types-intervention/{ti['id']}")
    assert r.status_code == 409
    assert "verrouillé" in r.json()["detail"].lower()


@pytest.mark.asyncio
async def test_ti_delete_notfound(client):
    """DELETE avec id inexistant retourne 404."""
    r = await client.delete(f"/api/grc/types-intervention/{str(ObjectId())}")
    assert r.status_code == 404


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
async def test_usr_code_uppercase(client):
    """Le code est normalisé en majuscules."""
    r = await client.post("/api/grc/utilisateurs", json={**USR_BASE, "code": "usr99"})
    assert r.status_code == 201
    assert r.json()["code"] == "USR99"


@pytest.mark.asyncio
async def test_usr_list(client):
    """La liste retourne les utilisateurs créés."""
    await _create_usr(client)
    r = await client.get("/api/grc/utilisateurs")
    assert r.status_code == 200
    assert len(r.json()) == 1


@pytest.mark.asyncio
async def test_usr_filter_intervenant(client):
    """Filtre ?intervenant=true ne retourne que les intervenants."""
    await _create_usr(client, {**USR_BASE, "code": "I01", "intervenant": True})
    await _create_usr(client, {**USR_BASE, "code": "V01", "intervenant": False})
    r = await client.get("/api/grc/utilisateurs?intervenant=true")
    items = r.json()
    assert all(u["intervenant"] is True for u in items)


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
    r = await client.put("/api/grc/utilisateurs/USR01",
                         json={**USR_BASE, "administrateur": True, "actif": False})
    assert r.status_code == 200
    data = r.json()
    assert data["administrateur"] is True
    assert data["actif"] is False


@pytest.mark.asyncio
async def test_usr_update_notfound(client):
    """PUT avec code inexistant retourne 404."""
    r = await client.put("/api/grc/utilisateurs/GHOST",
                         json={**USR_BASE, "code": "GHOST"})
    assert r.status_code == 404


@pytest.mark.asyncio
async def test_usr_delete(client):
    """DELETE supprime l'utilisateur."""
    await _create_usr(client)
    r = await client.delete("/api/grc/utilisateurs/USR01")
    assert r.status_code == 204
    r2 = await client.get("/api/grc/utilisateurs")
    assert len(r2.json()) == 0


@pytest.mark.asyncio
async def test_usr_delete_notfound(client):
    """DELETE avec code inexistant retourne 404."""
    r = await client.delete("/api/grc/utilisateurs/GHOST")
    assert r.status_code == 404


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
async def test_alerte_date_auto_si_vide(client):
    """Si date_alerte est vide, la date du jour est assignée automatiquement."""
    alerte = await _create_alerte(client, {**ALERTE_BASE, "date_alerte": ""})
    assert alerte["date_alerte"] != ""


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
async def test_alerte_get_detail(client):
    """GET /api/grc/alertes/{id} retourne le bon document."""
    alerte = await _create_alerte(client)
    r = await client.get(f"/api/grc/alertes/{alerte['id']}")
    assert r.status_code == 200
    assert r.json()["id"] == alerte["id"]


@pytest.mark.asyncio
async def test_alerte_get_notfound(client):
    """GET avec id inexistant retourne 404."""
    r = await client.get(f"/api/grc/alertes/{str(ObjectId())}")
    assert r.status_code == 404


@pytest.mark.asyncio
async def test_alerte_traiter(client):
    """POST /traiter (query param) passe le statut à 'traite'."""
    alerte = await _create_alerte(client)
    r = await client.post(
        f"/api/grc/alertes/{alerte['id']}/traiter?intervenant=Alice+Martin"
    )
    assert r.status_code == 200
    data = r.json()
    assert data["statut"] == "traite"
    assert data["intervenant_traitement"] == "Alice Martin"


@pytest.mark.asyncio
async def test_alerte_traiter_deux_fois_refuse(client):
    """Traiter une alerte déjà traitée retourne 409."""
    alerte = await _create_alerte(client)
    await client.post(f"/api/grc/alertes/{alerte['id']}/traiter")
    r = await client.post(f"/api/grc/alertes/{alerte['id']}/traiter")
    assert r.status_code == 409


@pytest.mark.asyncio
async def test_alerte_repousser(client):
    """POST /repousser (query params) passe le statut à 'repoussee' et met à jour la date."""
    alerte = await _create_alerte(client)
    r = await client.post(
        f"/api/grc/alertes/{alerte['id']}/repousser"
        "?nouvelle_date=2025-02-01&nouvelle_heure=10:00"
    )
    assert r.status_code == 200
    data = r.json()
    assert data["statut"] == "repoussee"
    assert data["date_alerte"] == "2025-02-01"
    assert data["heure_alerte"] == "10:00"


@pytest.mark.asyncio
async def test_alerte_repousser_traitee_refuse(client):
    """Repousser une alerte traitée retourne 409."""
    alerte = await _create_alerte(client)
    await client.post(f"/api/grc/alertes/{alerte['id']}/traiter")
    r = await client.post(f"/api/grc/alertes/{alerte['id']}/repousser")
    assert r.status_code == 409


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
async def test_alerte_delete_notfound(client):
    """DELETE avec id inexistant retourne 404."""
    r = await client.delete(f"/api/grc/alertes/{str(ObjectId())}")
    assert r.status_code == 404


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
    assert data["total"] >= 1
    assert len(data["items"]) >= 1


@pytest.mark.asyncio
async def test_publi_envoyer_cree_evenements(client, mock_db):
    """POST /envoyer crée un événement GRC par client (BT_LANCER_MAILING)."""
    publi = await _create_publi(client)
    nb_clients = len(PUBLI_BASE["client_ids"])
    r = await client.post(f"/api/grc/publipostages/{publi['id']}/envoyer")
    assert r.status_code == 200
    data = r.json()
    assert data["nb_destinataires"] == nb_clients
    # Vérification directe en base
    count = await mock_db.grc_evenements.count_documents({"publipostage_id": publi["id"]})
    assert count == nb_clients


@pytest.mark.asyncio
async def test_publi_envoyer_change_statut(client):
    """Après /envoyer le statut passe à 'envoye' (vérifié via la liste)."""
    publi = await _create_publi(client)
    r = await client.post(f"/api/grc/publipostages/{publi['id']}/envoyer")
    assert r.status_code == 200
    # L'endpoint retourne {"message": ..., "nb_destinataires": ...}
    assert "nb_destinataires" in r.json()
    # Vérification du statut via la liste
    r_list = await client.get("/api/grc/publipostages")
    items = r_list.json()["items"]
    assert items[0]["statut"] == "envoye"


@pytest.mark.asyncio
async def test_publi_envoyer_deux_fois_refuse(client):
    """Renvoyer un publipostage déjà envoyé retourne 409."""
    publi = await _create_publi(client)
    await client.post(f"/api/grc/publipostages/{publi['id']}/envoyer")
    r2 = await client.post(f"/api/grc/publipostages/{publi['id']}/envoyer")
    assert r2.status_code == 409


@pytest.mark.asyncio
async def test_publi_delete(client):
    """DELETE supprime le publipostage."""
    publi = await _create_publi(client)
    r = await client.delete(f"/api/grc/publipostages/{publi['id']}")
    assert r.status_code == 204


@pytest.mark.asyncio
async def test_publi_delete_envoye_refuse(client):
    """DELETE d'un publipostage déjà envoyé retourne 409."""
    publi = await _create_publi(client)
    await client.post(f"/api/grc/publipostages/{publi['id']}/envoyer")
    r = await client.delete(f"/api/grc/publipostages/{publi['id']}")
    assert r.status_code == 409


@pytest.mark.asyncio
async def test_publi_delete_notfound(client):
    """DELETE avec id inexistant retourne 404."""
    r = await client.delete(f"/api/grc/publipostages/{str(ObjectId())}")
    assert r.status_code == 404


# ─────────────────────────────────────────────────────────────────────────────
# CAMPAGNES MAIL — Source : FEN_CampagneMail.wdw
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_camp_mail_create(client):
    """POST /api/campagnes-mail retourne 201 avec statut=brouillon."""
    camp = await _create_camp_mail(client)
    assert "id" in camp
    assert camp["nom"] == CAMP_MAIL_BASE["nom"]
    assert camp["statut"] == "brouillon"
    assert camp["nb_envoyes"] == 0
    assert camp["nb_erreurs"] == 0
    assert camp["date_envoi"] is None


@pytest.mark.asyncio
async def test_camp_mail_list_empty(client):
    """GET /api/campagnes-mail retourne items=[] et total=0 sans données."""
    r = await client.get("/api/campagnes-mail")
    assert r.status_code == 200
    data = r.json()
    assert data["total"] == 0
    assert data["items"] == []


@pytest.mark.asyncio
async def test_camp_mail_list_returns_created(client):
    """La liste retourne la campagne créée."""
    await _create_camp_mail(client)
    r = await client.get("/api/campagnes-mail")
    data = r.json()
    assert data["total"] == 1
    assert data["items"][0]["nom"] == CAMP_MAIL_BASE["nom"]


@pytest.mark.asyncio
async def test_camp_mail_filter_statut(client):
    """Filtre ?statut= ne retourne que les campagnes correspondantes."""
    await _create_camp_mail(client)
    r = await client.get("/api/campagnes-mail?statut=brouillon")
    items = r.json()["items"]
    assert all(c["statut"] == "brouillon" for c in items)


@pytest.mark.asyncio
async def test_camp_mail_filter_search(client):
    """Filtre ?q= cherche dans le nom."""
    await _create_camp_mail(client)
    await _create_camp_mail(client, {**CAMP_MAIL_BASE, "nom": "Promo automne"})
    r = await client.get("/api/campagnes-mail?q=Newsletter")
    data = r.json()
    assert data["total"] == 1
    assert "Newsletter" in data["items"][0]["nom"]


@pytest.mark.asyncio
async def test_camp_mail_get_detail(client):
    """GET /api/campagnes-mail/{id} retourne la bonne campagne."""
    camp = await _create_camp_mail(client)
    r = await client.get(f"/api/campagnes-mail/{camp['id']}")
    assert r.status_code == 200
    assert r.json()["id"] == camp["id"]


@pytest.mark.asyncio
async def test_camp_mail_get_notfound(client):
    """GET avec id inexistant retourne 404."""
    r = await client.get(f"/api/campagnes-mail/{str(ObjectId())}")
    assert r.status_code == 404


@pytest.mark.asyncio
async def test_camp_mail_update(client):
    """PUT modifie le sujet et le corps HTML."""
    camp = await _create_camp_mail(client)
    r = await client.put(f"/api/campagnes-mail/{camp['id']}",
                         json={**CAMP_MAIL_BASE, "sujet": "Nouveau sujet", "corps_html": "<p>Modifié</p>"})
    assert r.status_code == 200
    data = r.json()
    assert data["sujet"] == "Nouveau sujet"
    assert data["corps_html"] == "<p>Modifié</p>"


@pytest.mark.asyncio
async def test_camp_mail_update_non_brouillon_refuse(client):
    """PUT refusé (409) si la campagne n'est plus en brouillon."""
    camp = await _create_camp_mail(client)
    # Envoyer la campagne pour changer son statut
    await client.post(f"/api/campagnes-mail/{camp['id']}/envoyer")
    r = await client.put(f"/api/campagnes-mail/{camp['id']}", json=CAMP_MAIL_BASE)
    assert r.status_code == 409


@pytest.mark.asyncio
async def test_camp_mail_delete(client):
    """DELETE supprime une campagne en brouillon."""
    camp = await _create_camp_mail(client)
    r = await client.delete(f"/api/campagnes-mail/{camp['id']}")
    assert r.status_code == 204


@pytest.mark.asyncio
async def test_camp_mail_delete_terminee_refuse(client):
    """DELETE refusé (409) pour une campagne terminée."""
    camp = await _create_camp_mail(client)
    await client.post(f"/api/campagnes-mail/{camp['id']}/envoyer")
    r = await client.delete(f"/api/campagnes-mail/{camp['id']}")
    assert r.status_code == 409


@pytest.mark.asyncio
async def test_camp_mail_envoyer(client, mock_db):
    """POST /envoyer marque la campagne comme terminée."""
    # Pré-créer un client avec email
    await mock_db.clients.insert_one(
        {"client_id": "CLI001", "nom": "Dupont", "email": "dupont@test.fr"}
    )
    camp = await _create_camp_mail(client, {**CAMP_MAIL_BASE, "client_ids": ["CLI001"]})
    r = await client.post(f"/api/campagnes-mail/{camp['id']}/envoyer")
    assert r.status_code == 200
    data = r.json()
    assert "nb_envoyes" in data
    # Vérifier statut en base
    r2 = await client.get(f"/api/campagnes-mail/{camp['id']}")
    assert r2.json()["statut"] == "termine"


@pytest.mark.asyncio
async def test_camp_mail_envoyer_deux_fois_refuse(client):
    """Envoyer une campagne déjà envoyée retourne 409."""
    camp = await _create_camp_mail(client)
    await client.post(f"/api/campagnes-mail/{camp['id']}/envoyer")
    r = await client.post(f"/api/campagnes-mail/{camp['id']}/envoyer")
    assert r.status_code == 409


@pytest.mark.asyncio
async def test_camp_mail_notfound(client):
    """GET et DELETE sur id inexistant retournent 404."""
    fake_id = str(ObjectId())
    r1 = await client.get(f"/api/campagnes-mail/{fake_id}")
    assert r1.status_code == 404
    r2 = await client.delete(f"/api/campagnes-mail/{fake_id}")
    assert r2.status_code == 404


# ─────────────────────────────────────────────────────────────────────────────
# CAMPAGNES SMS — Source : FEN_CampagneSMS.wdw
# Champs obligatoires : nom, expediteur, contenu_sms
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_camp_sms_create(client):
    """POST /api/campagnes-sms retourne 201 avec statut=brouillon."""
    camp = await _create_camp_sms(client)
    assert "id" in camp
    assert camp["nom"] == CAMP_SMS_BASE["nom"]
    assert camp["expediteur"] == CAMP_SMS_BASE["expediteur"]
    assert camp["statut"] == "brouillon"
    assert camp["nb_envoyes"] == 0


@pytest.mark.asyncio
async def test_camp_sms_nom_obligatoire(client):
    """Nom manquant retourne 400."""
    r = await client.post("/api/campagnes-sms",
                          json={**CAMP_SMS_BASE, "nom": ""})
    assert r.status_code == 400


@pytest.mark.asyncio
async def test_camp_sms_expediteur_obligatoire(client):
    """Expéditeur manquant retourne 400."""
    r = await client.post("/api/campagnes-sms",
                          json={**CAMP_SMS_BASE, "expediteur": ""})
    assert r.status_code == 400


@pytest.mark.asyncio
async def test_camp_sms_contenu_obligatoire(client):
    """Contenu SMS manquant retourne 400."""
    r = await client.post("/api/campagnes-sms",
                          json={**CAMP_SMS_BASE, "contenu_sms": ""})
    assert r.status_code == 400


@pytest.mark.asyncio
async def test_camp_sms_list(client):
    """La liste retourne la campagne SMS créée."""
    await _create_camp_sms(client)
    r = await client.get("/api/campagnes-sms")
    data = r.json()
    assert data["total"] == 1
    assert data["items"][0]["nom"] == CAMP_SMS_BASE["nom"]


@pytest.mark.asyncio
async def test_camp_sms_get_detail(client):
    """GET /api/campagnes-sms/{id} retourne la bonne campagne."""
    camp = await _create_camp_sms(client)
    r = await client.get(f"/api/campagnes-sms/{camp['id']}")
    assert r.status_code == 200
    assert r.json()["contenu_sms"] == CAMP_SMS_BASE["contenu_sms"]


@pytest.mark.asyncio
async def test_camp_sms_update(client):
    """PUT modifie le contenu SMS."""
    camp = await _create_camp_sms(client)
    r = await client.put(f"/api/campagnes-sms/{camp['id']}",
                         json={**CAMP_SMS_BASE, "contenu_sms": "Nouveau contenu SMS !"})
    assert r.status_code == 200
    assert r.json()["contenu_sms"] == "Nouveau contenu SMS !"


@pytest.mark.asyncio
async def test_camp_sms_update_non_brouillon_refuse(client):
    """PUT refusé (409) si statut != brouillon."""
    camp = await _create_camp_sms(client)
    await client.post(f"/api/campagnes-sms/{camp['id']}/envoyer")
    r = await client.put(f"/api/campagnes-sms/{camp['id']}", json=CAMP_SMS_BASE)
    assert r.status_code == 409


@pytest.mark.asyncio
async def test_camp_sms_delete(client):
    """DELETE supprime une campagne en brouillon."""
    camp = await _create_camp_sms(client)
    r = await client.delete(f"/api/campagnes-sms/{camp['id']}")
    assert r.status_code == 204


@pytest.mark.asyncio
async def test_camp_sms_delete_terminee_refuse(client):
    """DELETE refusé (409) pour une campagne terminée."""
    camp = await _create_camp_sms(client)
    await client.post(f"/api/campagnes-sms/{camp['id']}/envoyer")
    r = await client.delete(f"/api/campagnes-sms/{camp['id']}")
    assert r.status_code == 409


@pytest.mark.asyncio
async def test_camp_sms_envoyer(client, mock_db):
    """POST /envoyer marque la campagne SMS comme terminée."""
    await mock_db.clients.insert_one(
        {"client_id": "CLI001", "nom": "Dupont", "telephone": "0612345678"}
    )
    camp = await _create_camp_sms(client, {**CAMP_SMS_BASE, "client_ids": ["CLI001"]})
    r = await client.post(f"/api/campagnes-sms/{camp['id']}/envoyer")
    assert r.status_code == 200
    assert "nb_envoyes" in r.json()
    r2 = await client.get(f"/api/campagnes-sms/{camp['id']}")
    assert r2.json()["statut"] == "termine"


# ─────────────────────────────────────────────────────────────────────────────
# PROGRAMME DE FIDÉLITÉ — Sources : cFidelite.wdc, FEN_GESTION_FIDELITE.wdw
# ─────────────────────────────────────────────────────────────────────────────

FIDELITE_CONFIG = {
    "actif": True,
    "nb_jours_ca": 365,
    "nb_jours_points": 365,
    "nb_jours_passage": 365,
    "tranche_ca_1": 100.0,
    "tranche_ca_2": 250.0,
    "tranche_ca_3": 500.0,
    "tranche_ca_4": 1000.0,
    "tranche_pt_1": 50.0,
    "tranche_pt_2": 100.0,
    "tranche_pt_3": 200.0,
    "tranche_pt_4": 500.0,
    "nb_passages": 10,
    "recompense_remise": True,
    "palier_remise": 10.0,
    "recompense_cadeau": False,
    "liste_cadeaux": "",
    "recompense_cheque_cadeau": False,
    "demande_vente": True,
    "pas_fidelite_si_remise": False,
    "periode_debut_desactivee": "",
    "periode_fin_desactivee": "",
}


@pytest.mark.asyncio
async def test_fidelite_config_get_defaut(client):
    """GET /api/fidelite/config retourne la config par défaut si non configurée."""
    r = await client.get("/api/fidelite/config")
    assert r.status_code == 200
    data = r.json()
    assert "tranche_ca_1" in data
    assert data["nb_passages"] == 10     # valeur par défaut


@pytest.mark.asyncio
async def test_fidelite_config_update(client):
    """PUT /api/fidelite/config sauvegarde la configuration."""
    r = await client.put("/api/fidelite/config", json=FIDELITE_CONFIG)
    assert r.status_code == 200
    data = r.json()
    assert data["tranche_ca_1"] == 100.0
    assert data["nb_passages"] == 10
    assert data["recompense_remise"] is True


@pytest.mark.asyncio
async def test_fidelite_config_persistee(client):
    """Après PUT, GET retourne la configuration mise à jour."""
    await client.put("/api/fidelite/config", json={**FIDELITE_CONFIG, "nb_passages": 5})
    r = await client.get("/api/fidelite/config")
    assert r.json()["nb_passages"] == 5


@pytest.mark.asyncio
async def test_fidelite_client_inconnu(client):
    """GET d'un client sans fidélité retourne des compteurs à zéro."""
    r = await client.get("/api/fidelite/clients/CLI_INCONNU")
    assert r.status_code == 200
    data = r.json()
    assert data["actif"] is False
    assert data["nb_points"] == 0.0
    assert data["ca_fidelite"] == 0.0
    assert data["nb_passage"] == 0


@pytest.mark.asyncio
async def test_fidelite_crediter_ca(client):
    """POST /credit?type_calcul=CA&valeur=150 cumule le CA fidélité."""
    r = await client.post(
        "/api/fidelite/clients/CLI001/credit?type_calcul=CA&valeur=150.0&motif=Achat+vins"
    )
    assert r.status_code == 200
    data = r.json()
    assert data["ca_fidelite"] == 150.0
    assert data["type_calcul"] == "CA"


@pytest.mark.asyncio
async def test_fidelite_crediter_ca_cumule(client):
    """Plusieurs crédits CA s'accumulent correctement."""
    await client.post("/api/fidelite/clients/CLI001/credit?type_calcul=CA&valeur=100.0")
    r = await client.post("/api/fidelite/clients/CLI001/credit?type_calcul=CA&valeur=75.0")
    assert r.status_code == 200
    assert r.json()["ca_fidelite"] == 175.0


@pytest.mark.asyncio
async def test_fidelite_crediter_points(client):
    """POST /credit?type_calcul=Point cumule les points."""
    r = await client.post(
        "/api/fidelite/clients/CLI001/credit?type_calcul=Point&valeur=30.0&motif=Bonus"
    )
    assert r.status_code == 200
    data = r.json()
    assert data["nb_points"] == 30.0
    assert data["type_calcul"] == "Point"


@pytest.mark.asyncio
async def test_fidelite_crediter_passage(client):
    """POST /credit?type_calcul=Passage incrémente nb_passage de 1."""
    r = await client.post(
        "/api/fidelite/clients/CLI001/credit?type_calcul=Passage&valeur=1.0"
    )
    assert r.status_code == 200
    assert r.json()["nb_passage"] == 1


@pytest.mark.asyncio
async def test_fidelite_reset(client):
    """POST /reset réinitialise tous les compteurs à zéro."""
    await client.post("/api/fidelite/clients/CLI001/credit?type_calcul=CA&valeur=500.0")
    r = await client.post("/api/fidelite/clients/CLI001/reset?motif=R%C3%A9compense")
    assert r.status_code == 200
    # Vérifier les compteurs en récupérant le client
    r2 = await client.get("/api/fidelite/clients/CLI001")
    data = r2.json()
    assert data["ca_fidelite"] == 0.0
    assert data["nb_points"] == 0.0
    assert data["nb_passage"] == 0


@pytest.mark.asyncio
async def test_fidelite_historique(client):
    """GET /historique/{client_id} retourne les opérations enregistrées."""
    await client.post("/api/fidelite/clients/CLI001/credit?type_calcul=CA&valeur=100.0&motif=Achat")
    await client.post("/api/fidelite/clients/CLI001/credit?type_calcul=CA&valeur=50.0&motif=Achat2")
    r = await client.get("/api/fidelite/historique/CLI001")
    assert r.status_code == 200
    items = r.json()
    assert len(items) == 2
    assert all(op["client_id"] == "CLI001" for op in items)


@pytest.mark.asyncio
async def test_fidelite_historique_vide(client):
    """GET /historique d'un client sans opérations retourne []."""
    r = await client.get("/api/fidelite/historique/CLI_VIDE")
    assert r.status_code == 200
    assert r.json() == []


@pytest.mark.asyncio
async def test_fidelite_classement(client):
    """GET /classement retourne les clients triés par CA fidélité desc."""
    await client.post("/api/fidelite/clients/CLI001/credit?type_calcul=CA&valeur=500.0")
    await client.post("/api/fidelite/clients/CLI002/credit?type_calcul=CA&valeur=200.0")
    r = await client.get("/api/fidelite/classement")
    assert r.status_code == 200
    data = r.json()
    assert len(data) >= 2
    # CLI001 doit être en tête
    assert data[0]["client_id"] == "CLI001"
    assert data[0]["ca_fidelite"] == 500.0


# ─────────────────────────────────────────────────────────────────────────────
# CARTES CADEAUX — Sources : cCarteCadeau.wdc, FEN_CarteCadeau.wdw
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_carte_create(client):
    """POST /api/cartes-cadeaux retourne 201 avec les champs attendus."""
    carte = await _create_carte(client)
    assert "id" in carte
    assert carte["montant"] == 100.0
    assert carte["montant_utilise"] == 0.0
    assert carte["carte_valide"] is True
    assert carte["carte_bloque"] is False
    assert carte["soldee"] is False
    assert carte["donateur"] == "Marie Dupont"


@pytest.mark.asyncio
async def test_carte_num_format_sequentiel(client):
    """Le numéro de carte suit le format CC-XXXXXX séquentiel."""
    c1 = await _create_carte(client)
    c2 = await _create_carte(client, {**CARTE_BASE, "montant": 50.0})
    assert c1["num_carte"].startswith("CC-")
    assert c2["num_carte"].startswith("CC-")
    # Numéros différents et séquentiels
    n1 = int(c1["num_carte"].split("-")[1])
    n2 = int(c2["num_carte"].split("-")[1])
    assert n2 == n1 + 1


@pytest.mark.asyncio
async def test_carte_validite_3_ans_par_defaut(client):
    """Si date_fin_validite vide, la validité est de 3 ans."""
    carte = await _create_carte(client)
    debut = carte["date_debut_validite"]
    fin = carte["date_fin_validite"]
    assert debut != ""
    assert fin != ""
    annee_debut = int(debut[:4])
    annee_fin = int(fin[:4])
    assert annee_fin - annee_debut == 3


@pytest.mark.asyncio
async def test_carte_montant_negatif_refuse(client):
    """Montant <= 0 retourne 400."""
    r = await client.post("/api/cartes-cadeaux", json={**CARTE_BASE, "montant": -10.0})
    assert r.status_code == 400
    r2 = await client.post("/api/cartes-cadeaux", json={**CARTE_BASE, "montant": 0.0})
    assert r2.status_code == 400


@pytest.mark.asyncio
async def test_carte_list_empty(client):
    """GET /api/cartes-cadeaux retourne items=[] et total=0 sans données."""
    r = await client.get("/api/cartes-cadeaux")
    assert r.status_code == 200
    data = r.json()
    assert data["total"] == 0
    assert data["items"] == []


@pytest.mark.asyncio
async def test_carte_list_returns_created(client):
    """La liste retourne la carte créée."""
    await _create_carte(client)
    r = await client.get("/api/cartes-cadeaux")
    data = r.json()
    assert data["total"] == 1


@pytest.mark.asyncio
async def test_carte_list_filter_statut_valide(client):
    """Filtre ?statut=valide ne retourne que les cartes valides non soldées."""
    await _create_carte(client)
    r = await client.get("/api/cartes-cadeaux?statut=valide")
    items = r.json()["items"]
    assert all(c["carte_valide"] and not c["soldee"] and not c["carte_bloque"] for c in items)


@pytest.mark.asyncio
async def test_carte_get_detail(client):
    """GET /api/cartes-cadeaux/{num_carte} retourne la bonne carte."""
    carte = await _create_carte(client)
    r = await client.get(f"/api/cartes-cadeaux/{carte['num_carte']}")
    assert r.status_code == 200
    assert r.json()["num_carte"] == carte["num_carte"]


@pytest.mark.asyncio
async def test_carte_get_notfound(client):
    """GET avec numéro inexistant retourne 404."""
    r = await client.get("/api/cartes-cadeaux/CC-999999")
    assert r.status_code == 404


@pytest.mark.asyncio
async def test_carte_update(client):
    """PUT modifie le message et le donateur."""
    carte = await _create_carte(client)
    r = await client.put(f"/api/cartes-cadeaux/{carte['num_carte']}",
                         json={**CARTE_BASE, "message": "Félicitations !", "donateur": "Jean Martin"})
    assert r.status_code == 200
    data = r.json()
    assert data["message"] == "Félicitations !"
    assert data["donateur"] == "Jean Martin"


@pytest.mark.asyncio
async def test_carte_bloquer(client):
    """PATCH /bloquer passe carte_bloque à True."""
    carte = await _create_carte(client)
    r = await client.patch(f"/api/cartes-cadeaux/{carte['num_carte']}/bloquer")
    assert r.status_code == 200
    assert r.json()["carte_bloque"] is True


@pytest.mark.asyncio
async def test_carte_debloquer(client):
    """PATCH /bloquer sur une carte déjà bloquée la débloque (toggle)."""
    carte = await _create_carte(client)
    await client.patch(f"/api/cartes-cadeaux/{carte['num_carte']}/bloquer")  # bloquer
    r = await client.patch(f"/api/cartes-cadeaux/{carte['num_carte']}/bloquer")  # débloquer
    assert r.status_code == 200
    assert r.json()["carte_bloque"] is False


@pytest.mark.asyncio
async def test_carte_utiliser_partiel(client):
    """Utilisation partielle diminue le solde sans soldée."""
    carte = await _create_carte(client)
    r = await client.post(f"/api/cartes-cadeaux/{carte['num_carte']}/utiliser",
                          json={"montant_utilise": 40.0, "motif": "Achat vins"})
    assert r.status_code == 200
    data = r.json()
    assert data["montant_utilise"] == 40.0
    assert data["soldee"] is False
    assert len(data["utilisations"]) == 1


@pytest.mark.asyncio
async def test_carte_utiliser_total_devient_soldee(client):
    """Utilisation égale au montant total passe soldee=True."""
    carte = await _create_carte(client, {**CARTE_BASE, "montant": 50.0})
    r = await client.post(f"/api/cartes-cadeaux/{carte['num_carte']}/utiliser",
                          json={"montant_utilise": 50.0, "motif": "Solde complet"})
    assert r.status_code == 200
    data = r.json()
    assert data["soldee"] is True
    assert data["montant_utilise"] == 50.0


@pytest.mark.asyncio
async def test_carte_utiliser_montant_superieur_solde_refuse(client):
    """Montant > solde disponible retourne 400."""
    carte = await _create_carte(client, {**CARTE_BASE, "montant": 50.0})
    r = await client.post(f"/api/cartes-cadeaux/{carte['num_carte']}/utiliser",
                          json={"montant_utilise": 75.0, "motif": "Dépassement"})
    assert r.status_code == 400
    assert "solde" in r.json()["detail"].lower()


@pytest.mark.asyncio
async def test_carte_utiliser_bloquee_refuse(client):
    """Utiliser une carte bloquée retourne 409."""
    carte = await _create_carte(client)
    await client.patch(f"/api/cartes-cadeaux/{carte['num_carte']}/bloquer")
    r = await client.post(f"/api/cartes-cadeaux/{carte['num_carte']}/utiliser",
                          json={"montant_utilise": 20.0})
    assert r.status_code == 409


@pytest.mark.asyncio
async def test_carte_utiliser_soldee_refuse(client):
    """Utiliser une carte soldée retourne 409."""
    carte = await _create_carte(client, {**CARTE_BASE, "montant": 50.0})
    await client.post(f"/api/cartes-cadeaux/{carte['num_carte']}/utiliser",
                      json={"montant_utilise": 50.0})
    r = await client.post(f"/api/cartes-cadeaux/{carte['num_carte']}/utiliser",
                          json={"montant_utilise": 1.0})
    assert r.status_code == 409


@pytest.mark.asyncio
async def test_carte_delete(client):
    """DELETE supprime une carte non soldée."""
    carte = await _create_carte(client)
    r = await client.delete(f"/api/cartes-cadeaux/{carte['num_carte']}")
    assert r.status_code == 204


@pytest.mark.asyncio
async def test_carte_delete_soldee_refuse(client):
    """DELETE d'une carte soldée retourne 409."""
    carte = await _create_carte(client, {**CARTE_BASE, "montant": 50.0})
    await client.post(f"/api/cartes-cadeaux/{carte['num_carte']}/utiliser",
                      json={"montant_utilise": 50.0})
    r = await client.delete(f"/api/cartes-cadeaux/{carte['num_carte']}")
    assert r.status_code == 409


@pytest.mark.asyncio
async def test_carte_update_soldee_refuse(client):
    """PUT d'une carte soldée retourne 409."""
    carte = await _create_carte(client, {**CARTE_BASE, "montant": 50.0})
    await client.post(f"/api/cartes-cadeaux/{carte['num_carte']}/utiliser",
                      json={"montant_utilise": 50.0})
    r = await client.put(f"/api/cartes-cadeaux/{carte['num_carte']}",
                         json={**CARTE_BASE, "message": "Modification refusée"})
    assert r.status_code == 409
