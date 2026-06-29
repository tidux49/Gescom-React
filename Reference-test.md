# Référence des tests unitaires — GestionCo (Phases 1 à 9)

> **Note** : Les tests ne font pas partie du code de production.
> - Backend : `backend/tests/` n'est jamais copié dans l'image Docker (le `Dockerfile` ne copie que `backend/app/`).
> - Frontend : `frontend/src/__tests__/` et `vitest.config.ts` sont exclus de l'image via `frontend/.dockerignore`.

---

## Comment lancer les tests

```bash
# Tous les tests (backend + frontend)
./scripts/run-tests.sh

# Backend seul
docker compose -f docker-compose.test.yml run --rm backend-test

# Frontend seul
docker compose -f docker-compose.test.yml run --rm frontend-test
```

---

## Backend — Tests API (pytest + httpx + mongomock-motor)

> Fichiers : `backend/tests/`
> Dépendances : `backend/requirements-test.txt`
> Configuration : `backend/pytest.ini` (asyncio_mode=auto)
> Isolation DB : MongoDB in-memory via `mongomock-motor` — aucune donnée de production touchée.

---

### Phase 1 — Clients · `test_clients.py`

| # | Nom du test | Objectif |
|---|---|---|
| 1 | `test_list_clients_empty` | Vérifie que `GET /api/clients` renvoie une liste vide `{total: 0, items: []}` sur une base neuve. |
| 2 | `test_create_client` | Crée un client via `POST /api/clients` et vérifie la présence du champ `id` et la valeur du `nom`. |
| 3 | `test_get_client_not_found` | Vérifie que `GET /api/clients/{id_inexistant}` renvoie un code HTTP 404. |
| 4 | `test_update_client` | Crée un client, le modifie via `PATCH`, vérifie que le nouveau `nom` est bien persisté. |
| 5 | `test_delete_client` | Crée un client, le supprime via `DELETE`, vérifie qu'il est introuvable en 404 ensuite. |
| 6 | `test_search_clients` | Insère deux clients, filtre par `?q=Dupont`, vérifie que seul le bon client est retourné. |

---

### Phase 2 — Commandes · `test_commandes.py`

| # | Nom du test | Objectif |
|---|---|---|
| 7 | `test_create_commande` | Crée une commande avec une ligne article et vérifie le calcul automatique `total_ht`, `total_ttc` et la génération de la `reference`. |
| 8 | `test_commande_reference_format` | Vérifie que la référence auto-générée respecte le format `CMD-YYYYMM-XXXX`. |
| 9 | `test_commande_statut_transitions` | Passe une commande de `brouillon` à `confirmee` et vérifie que le statut est bien mis à jour. |
| 10 | `test_list_commandes_filter_statut` | Insère deux commandes de statuts différents, filtre par `?statut=brouillon`, vérifie que seules les commandes correspondantes sont retournées. |

---

### Phase 3 — Factures · `test_factures.py`

| # | Nom du test | Objectif |
|---|---|---|
| 11 | `test_create_facture` | Crée une facture depuis une commande confirmée, vérifie le format `FAC-`, les totaux HT/TTC et le statut initial `emise`. |
| 12 | `test_paiement_facture` | Enregistre un paiement total sur une facture et vérifie que le statut passe à `payee` et que `montant_paye` est correct. |
| 13 | `test_paiement_partiel_facture` | Enregistre un paiement inférieur au total TTC et vérifie le statut `partiellement_payee`. |
| 14 | `test_facture_stats` | Vérifie que `GET /api/factures/stats` répond 200 et contient les clés `par_statut` et `par_mois`. |

---

### Phase 4 — Articles & Fournisseurs · `test_articles.py` / `test_fournisseurs.py` / `test_relances.py`

#### `test_articles.py`

| # | Nom du test | Objectif |
|---|---|---|
| 15 | `test_create_famille_article` | Crée une famille d'articles et vérifie le retour du code et du libellé. |
| 16 | `test_create_article` | Crée un article lié à une famille, vérifie `code` et `prix_ht`. |
| 17 | `test_article_code_unique` | Tente de créer deux articles avec le même code, vérifie que le second reçoit un HTTP 409. |
| 18 | `test_delete_famille_blocked_by_article` | Tente de supprimer une famille liée à un article existant, vérifie le rejet HTTP 409. |

#### `test_fournisseurs.py`

| # | Nom du test | Objectif |
|---|---|---|
| 19 | `test_create_fournisseur` | Crée un fournisseur et vérifie la présence du champ `code`. |
| 20 | `test_fournisseur_code_unique` | Tente de créer deux fournisseurs avec le même code, vérifie le rejet (409 ou 422). |
| 21 | `test_list_fournisseurs` | Vérifie que la liste des fournisseurs contient au moins le fournisseur créé. |

#### `test_relances.py`

| # | Nom du test | Objectif |
|---|---|---|
| 22 | `test_list_relances` | Vérifie que `GET /api/relances` répond 200 sans erreur. |
| 23 | `test_niveaux_relance` | Vérifie que `GET /api/relances/niveaux` retourne un tableau (configuration des niveaux de relance). |

---

### Phase 5 — Paramètres, Devis, Encaissements, Statistiques

#### `test_parametres.py`

| # | Nom du test | Objectif |
|---|---|---|
| 24 | `test_taux_tva_crud` | Crée un taux de TVA et vérifie qu'il apparaît dans la liste `GET /api/parametres/tva`. |
| 25 | `test_modes_reglement_crud` | Crée un mode de règlement et vérifie la réponse 200/201. |
| 26 | `test_societe_get_set` | Lit les paramètres société, les met à jour et vérifie la persistance du `nom`. |

#### `test_devis.py`

| # | Nom du test | Objectif |
|---|---|---|
| 27 | `test_create_devis` | Crée un devis avec une ligne article, vérifie le format `DEV-` et le calcul `total_ht`. |
| 28 | `test_devis_stats` | Vérifie que `GET /api/devis/stats` répond 200. |

#### `test_encaissements.py`

| # | Nom du test | Objectif |
|---|---|---|
| 29 | `test_list_encaissements_empty` | Vérifie que `GET /api/encaissements` répond 200 sur base vide. |
| 30 | `test_balance_clients` | Vérifie que `GET /api/encaissements/balance` répond 200 (balance clients). |

#### `test_statistiques.py`

| # | Nom du test | Objectif |
|---|---|---|
| 31 | `test_statistiques_ca` | Vérifie que l'endpoint statistiques CA répond 200. |
| 32 | `test_statistiques_articles` | Vérifie que l'endpoint statistiques articles répond 200. |
| 33 | `test_statistiques_clients` | Vérifie que l'endpoint statistiques clients répond 200. |

---

### Phase 6 — Bons de Livraison & Stocks · `test_bons_livraison.py` / `test_stocks.py`

#### `test_bons_livraison.py`

| # | Nom du test | Objectif |
|---|---|---|
| 34 | `test_create_bl` | Crée un bon de livraison depuis une commande confirmée, vérifie le format `BL-` et le statut initial. |
| 35 | `test_list_bls` | Vérifie que `GET /api/bons-livraison` répond 200 avec la clé `items`. |

#### `test_stocks.py`

| # | Nom du test | Objectif |
|---|---|---|
| 36 | `test_list_stocks` | Vérifie que `GET /api/stocks` répond 200 et retourne une structure de liste valide. |

---

### Phase 7 — Avoirs · `test_avoirs.py`

| # | Nom du test | Objectif |
|---|---|---|
| 37 | `test_create_avoir` | Crée un avoir depuis une facture existante, vérifie le format `AV-`, le statut `emis` et que `total_ttc` correspond à la facture d'origine. |
| 38 | `test_list_avoirs` | Vérifie que `GET /api/avoirs` répond 200 avec les clés `items` et `total`. |

---

### Phase 8 — Lots & Traçabilité · `test_lots.py`

| # | Nom du test | Objectif |
|---|---|---|
| 39 | `test_create_lot_auto_code` | Crée un lot sans préciser de `code_lot` et vérifie que le code est auto-généré à partir de `code_variete` + `annee_recolte`. |
| 40 | `test_create_lot_code_unique` | Tente de créer deux lots avec le même `code_lot` explicite, vérifie le rejet HTTP 409. |
| 41 | `test_get_lot_not_found` | Vérifie que `GET /api/lots/{code_inexistant}` renvoie HTTP 404. |
| 42 | `test_update_lot` | Modifie le `statut` et le `germination_taux` d'un lot via `PATCH`, vérifie la persistance. |
| 43 | `test_list_lots_filter_type` | Insère un lot brut et un lot calibré, filtre par `?type_lot=brut`, vérifie que seuls les lots bruts sont retournés. |
| 44 | `test_lot_stats` | Vérifie que `GET /api/lots/stats` répond 200 et contient les clés `par_type`, `par_statut` et `alertes`. |
| 45 | `test_ventes_par_lot_empty` | Vérifie que `GET /api/lots/{code}/ventes` renvoie une liste vide `[]` pour un lot sans mouvement de stock. |

---

### Phase 9 — Familles clients & Types de tarif · `test_familles_clients.py` / `test_types_tarif.py`

#### `test_familles_clients.py`

| # | Nom du test | Objectif |
|---|---|---|
| 46 | `test_create_famille_client` | Crée une famille client avec les booléens `relance` et `releve_facture`, vérifie les valeurs retournées. |
| 47 | `test_famille_client_code_unique` | Tente de créer deux familles avec le même code, vérifie le rejet HTTP 409. |
| 48 | `test_delete_famille_client_blocked` | Crée un client lié à une famille, tente de supprimer la famille, vérifie le rejet HTTP 409. |
| 49 | `test_list_familles_clients` | Insère deux familles et vérifie que la liste en contient au moins deux. |

#### `test_types_tarif.py`

| # | Nom du test | Objectif |
|---|---|---|
| 50 | `test_create_type_tarif` | Crée une grille de tarif avec 3 bornes et vérifie que les 3 bornes sont bien persistées. |
| 51 | `test_type_tarif_code_unique` | Tente de créer deux types de tarif avec le même code, vérifie le rejet HTTP 409. |
| 52 | `test_copier_tarif` | Copie la grille d'un tarif source vers un tarif destination et vérifie que la destination contient la même grille. |
| 53 | `test_maj_tarifs_pourcentage` | Applique une MAJ de −10 % sur tous les articles d'un tarif et vérifie que `nb_articles_maj ≥ 1`. |

---

## Frontend — Tests composants (Vitest + React Testing Library)

> Fichiers : `frontend/src/__tests__/`
> Configuration : `frontend/vitest.config.ts`
> Isolation API : `vi.fn()` mock sur `@/lib/api` — aucun appel réseau réel.

### `api.test.ts`

| # | Suite | Nom du test | Objectif |
|---|---|---|---|
| 54 | API helpers | `api module exports expected namespaces` | Vérifie que tous les namespaces de `api.ts` sont bien exportés : `clients`, `commandes`, `factures`, `avoirs`, `articles`, `lots`, `typesTarif`, `famillesClients`, etc. |

### `pages/ClientList.test.tsx`

| # | Suite | Nom du test | Objectif |
|---|---|---|---|
| 55 | ClientList | `renders the page title` | Vérifie que le titre "Clients" est présent dans le DOM après le rendu du composant. |
| 56 | ClientList | `shows empty state when no clients` | Simule une liste vide retournée par l'API et vérifie que l'état vide "Aucun client" s'affiche. |

### `pages/LotList.test.tsx`

| # | Suite | Nom du test | Objectif |
|---|---|---|---|
| 57 | LotList | `renders the lots page` | Vérifie que le titre "Lots" est présent dans le DOM, que le composant se monte sans erreur avec une liste vide. |

---

## Récapitulatif

| Catégorie | Fichiers | Nombre de tests |
|---|---|---|
| Backend — Clients (Phase 1) | `test_clients.py` | 6 |
| Backend — Commandes (Phase 2) | `test_commandes.py` | 4 |
| Backend — Factures (Phase 3) | `test_factures.py` | 4 |
| Backend — Articles (Phase 4) | `test_articles.py` | 4 |
| Backend — Fournisseurs (Phase 4) | `test_fournisseurs.py` | 3 |
| Backend — Relances (Phase 4) | `test_relances.py` | 2 |
| Backend — Paramètres (Phase 5) | `test_parametres.py` | 3 |
| Backend — Devis (Phase 5) | `test_devis.py` | 2 |
| Backend — Encaissements (Phase 5) | `test_encaissements.py` | 2 |
| Backend — Statistiques (Phase 5) | `test_statistiques.py` | 3 |
| Backend — Bons de livraison (Phase 6) | `test_bons_livraison.py` | 2 |
| Backend — Stocks (Phase 6) | `test_stocks.py` | 1 |
| Backend — Avoirs (Phase 7) | `test_avoirs.py` | 2 |
| Backend — Lots (Phase 8) | `test_lots.py` | 7 |
| Backend — Familles clients (Phase 9) | `test_familles_clients.py` | 4 |
| Backend — Types de tarif (Phase 9) | `test_types_tarif.py` | 4 |
| Frontend — API helpers | `api.test.ts` | 1 |
| Frontend — ClientList | `ClientList.test.tsx` | 2 |
| Frontend — LotList | `LotList.test.tsx` | 1 |
| **TOTAL** | **19 fichiers** | **57 tests** |

---

## Isolation production — Synthèse

| Garantie | Mécanisme |
|---|---|
| Tests backend hors image Docker | `Dockerfile` copie uniquement `backend/app/` — `backend/tests/` est naturellement exclu |
| Tests frontend hors image Docker | `src/__tests__/`, `vitest.config.ts`, `coverage/` listés dans `frontend/.dockerignore` |
| Dépendances test séparées | `backend/requirements-test.txt` distinct — jamais installé en production |
| Base de données isolée | `mongomock-motor` (MongoDB in-memory) — aucune connexion à la DB de production |
| Orchestration test dédiée | `docker-compose.test.yml` séparé — ne modifie pas `docker-compose.yml` (production) |
