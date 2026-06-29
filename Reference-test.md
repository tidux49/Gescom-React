# Référence des tests unitaires — GestionCo (Phases 1 à 10)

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

### Phase 10 — Représentants & Tables de commission · `test_representants.py`

> Couvre `/api/representants` (CRUD) et `/api/tables-commission` (CRUD ENTETE_COMMISSION + LGCOMMISSION).

#### CRUD — Représentants (`/api/representants`)

| # | Nom du test | Objectif |
|---|---|---|
| 54 | `test_list_representants_empty` | Vérifie que `GET /api/representants` renvoie `[]` sur une base neuve. |
| 55 | `test_create_representant` | Crée un représentant et vérifie la présence des champs `id`, `code`, `nom`, `actif`, `created_at`. |
| 56 | `test_create_representant_code_majuscule` | Vérifie que le code est automatiquement mis en majuscules (`rep02` → `REP02`). |
| 57 | `test_create_representant_duplicate_code` | Tente de créer deux représentants avec le même code, vérifie le rejet HTTP 409. |
| 58 | `test_create_representant_invalid_table` | Crée un représentant avec une `table_calcul_code` inexistante, vérifie le rejet HTTP 404. |
| 59 | `test_create_representant_with_valid_table` | Crée un représentant lié à une table existante, vérifie que `table_calcul_code` est bien persisté. |
| 60 | `test_get_representant` | Vérifie que `GET /api/representants/{code}` retourne le bon représentant. |
| 61 | `test_get_representant_case_insensitive` | Vérifie que le code en paramètre est insensible à la casse (`rep01` → retrouve `REP01`). |
| 62 | `test_get_representant_not_found` | Vérifie que `GET /api/representants/INCONNU` renvoie HTTP 404. |
| 63 | `test_update_representant` | Met à jour `nom` et `telephone` via `PUT`, vérifie la persistance et l'intégrité des autres champs. |
| 64 | `test_update_representant_actif` | Désactive un représentant (`actif: false`) et vérifie la mise à jour. |
| 65 | `test_update_representant_table_invalide` | Tente de lier un représentant à une table inexistante via `PUT`, vérifie le rejet HTTP 404. |
| 66 | `test_update_representant_not_found` | Vérifie que `PUT /api/representants/INCONNU` renvoie HTTP 404. |
| 67 | `test_delete_representant` | Supprime un représentant et vérifie qu'il est introuvable en 404 ensuite. |
| 68 | `test_delete_representant_not_found` | Vérifie que `DELETE /api/representants/INCONNU` renvoie HTTP 404. |
| 69 | `test_delete_representant_referenced_in_facture` | Insère une facture référençant le représentant et vérifie que la suppression est bloquée (HTTP 409). |
| 70 | `test_delete_representant_referenced_in_commande` | Insère une commande référençant le représentant et vérifie que la suppression est bloquée (HTTP 409). |
| 71 | `test_list_representants_filtre_q` | Insère deux représentants et vérifie le filtre `?q=` sur le nom. |
| 72 | `test_list_representants_filtre_actif` | Vérifie que `?actif=true` exclut les représentants inactifs. |
| 73 | `test_list_representants_tri_nom` | Vérifie que la liste est triée alphabétiquement par nom. |

#### CRUD — Tables de commission (`/api/tables-commission`)

| # | Nom du test | Objectif |
|---|---|---|
| 74 | `test_list_tables_commission_empty` | Vérifie que `GET /api/tables-commission` renvoie `[]` sur une base neuve. |
| 75 | `test_create_table_commission` | Crée une table avec un palier global et vérifie la présence de `id`, `code`, `lignes`, `pourcentage`. |
| 76 | `test_create_table_commission_code_majuscule` | Vérifie que le code est mis en majuscules automatiquement. |
| 77 | `test_create_table_commission_duplicate_code` | Tente de créer deux tables avec le même code, vérifie le rejet HTTP 409. |
| 78 | `test_create_table_commission_avec_paliers_article_et_global` | Crée une table avec 2 paliers article et 1 palier global, vérifie la persistance des 3 lignes. |
| 79 | `test_get_table_commission` | Vérifie que `GET /api/tables-commission/{code}` retourne la bonne table. |
| 80 | `test_get_table_commission_not_found` | Vérifie que `GET /api/tables-commission/BIDON` renvoie HTTP 404. |
| 81 | `test_update_table_commission_designation` | Modifie `designation` et `inclure_transport` via `PUT`, vérifie la persistance. |
| 82 | `test_update_table_commission_lignes` | Remplace les lignes de paliers via `PUT`, vérifie que la nouvelle configuration est bien sauvegardée. |
| 83 | `test_update_table_commission_not_found` | Vérifie que `PUT /api/tables-commission/BIDON` renvoie HTTP 404. |
| 84 | `test_delete_table_commission` | Supprime une table et vérifie qu'elle est introuvable en 404 ensuite. |
| 85 | `test_delete_table_commission_not_found` | Vérifie que `DELETE /api/tables-commission/BIDON` renvoie HTTP 404. |
| 86 | `test_delete_table_commission_reset_representants` | Supprime une table référencée par un représentant, vérifie que `table_calcul_code` du représentant est remis à `""` (miroir du comportement WLangage `BT_SUPPRIMER`). |
| 87 | `test_list_tables_commission_filtre_q` | Vérifie le filtre `?q=` sur le code et la désignation. |
| 88 | `test_list_tables_commission_tri_code` | Vérifie que la liste est triée alphabétiquement par code. |

---

### Phase 10 — Calcul & Paiement des commissions · `test_commissions.py`

> Couvre la logique pure de calcul (tests unitaires sans HTTP) et les routes `/api/commissions/*`.

#### Tests unitaires — logique de calcul (`_calculer_commission_ligne`, `_calculer_commission_facture`)

| # | Nom du test | Objectif |
|---|---|---|
| 89 | `test_calculer_commission_ligne_pourcentage` | Vérifie le calcul `montant_ht × pourcentage / 100` avec un palier global. |
| 90 | `test_calculer_commission_ligne_fixe_prioritaire` | Vérifie que `LGC_FIXE > 0` retourne le montant fixe quel que soit le montant HT (priorité sur le pourcentage). |
| 91 | `test_calculer_commission_ligne_hors_palier` | Vérifie qu'un montant en dessous ou au-dessus de tous les paliers retourne 0. |
| 92 | `test_calculer_commission_ligne_borne_incluse` | Vérifie que les bornes `de` et `a` sont inclusives (`de <= montant <= a`). |
| 93 | `test_calculer_commission_ligne_plusieurs_paliers` | Vérifie que le bon palier parmi plusieurs est sélectionné selon le montant HT. |
| 94 | `test_calculer_commission_ligne_paliers_non_tries` | Vérifie que les paliers sont triés automatiquement par borne inférieure avant sélection. |
| 95 | `test_calculer_commission_facture_palier_global` | Calcule la commission totale d'une facture à 2 lignes avec un palier global à 5 %. |
| 96 | `test_calculer_commission_facture_article_prioritaire` | Vérifie que le palier article spécifique (`LGC_TYPE=C_ARTICLE`) prend la priorité sur le palier global pour l'article concerné. |
| 97 | `test_calculer_commission_facture_exclure_transport` | Vérifie que les lignes `TRANSPORT` et `REMISE` sont exclues du calcul quand `inclure_transport = False`. |
| 98 | `test_calculer_commission_facture_inclure_transport` | Vérifie que les lignes `TRANSPORT` sont incluses dans le calcul quand `inclure_transport = True`. |
| 99 | `test_calculer_commission_facture_sans_palier_applicable` | Vérifie qu'aucun détail n'est généré et que la commission est 0 quand aucun palier ne couvre le montant. |

#### Intégration — `GET /api/commissions/calculer`

| # | Nom du test | Objectif |
|---|---|---|
| 100 | `test_calculer_commissions_empty` | Vérifie que l'endpoint renvoie `[]` sans aucune facture. |
| 101 | `test_calculer_commissions_facture_sans_representant_exclue` | Vérifie que les factures sans `code_representant` sont ignorées. |
| 102 | `test_calculer_commissions_facture_annulee_exclue` | Vérifie que les factures au statut `annulee` sont ignorées. |
| 103 | `test_calculer_commissions_avec_table` | Calcule effectivement 5 % sur 1000 € HT (= 50 €) et vérifie le résultat. |
| 104 | `test_calculer_commissions_sans_table_commission_zero` | Vérifie qu'une facture sans table associée apparaît avec `montant_commission = 0`. |
| 105 | `test_calculer_commissions_filtre_representant` | Vérifie que `?code_representant=REP01` exclut les factures des autres représentants. |
| 106 | `test_calculer_commissions_facture_deja_commissionnee_exclue` | Vérifie que les factures portant `id_paiement_commission` sont exclues du calcul. |
| 107 | `test_calculer_commissions_filtre_dates` | Vérifie que `?date_debut` / `?date_fin` filtrent correctement sur `date_emission`. |

#### Intégration — `GET /api/commissions`

| # | Nom du test | Objectif |
|---|---|---|
| 108 | `test_list_paiements_empty` | Vérifie que `GET /api/commissions` renvoie `{total: 0, items: []}` sur base neuve. |
| 109 | `test_list_paiements_filtre_representant` | Vérifie que `?code_representant=` filtre les paiements enregistrés. |

#### Intégration — `POST /api/commissions`

| # | Nom du test | Objectif |
|---|---|---|
| 110 | `test_creer_paiement` | Enregistre un paiement et vérifie : création du document, `montant_total` calculé (50 €), marquage de la facture (`id_paiement_commission` + `montant_commission`). |
| 111 | `test_creer_paiement_sans_factures` | Tente de créer un paiement sans `facture_ids`, vérifie le rejet HTTP 400. |
| 112 | `test_creer_paiement_representant_inconnu` | Tente un paiement avec un représentant inexistant, vérifie le rejet HTTP 404. |
| 113 | `test_creer_paiement_plusieurs_factures` | Paiement sur 2 factures (500 + 1000 € × 10 %) — vérifie que `montant_total = 150 €` et `nb_factures = 2`. |

#### Intégration — `GET /api/commissions/{id}`

| # | Nom du test | Objectif |
|---|---|---|
| 114 | `test_get_paiement` | Récupère un paiement par son `id`, vérifie la présence du bloc `factures` avec le numéro de facture lié. |
| 115 | `test_get_paiement_not_found` | Vérifie que `GET /api/commissions/{id_inexistant}` renvoie HTTP 404. |

#### Intégration — `DELETE /api/commissions/{id}`

| # | Nom du test | Objectif |
|---|---|---|
| 116 | `test_supprimer_paiement` | Supprime un paiement et vérifie : le document disparaît (404), les champs `id_paiement_commission` et `montant_commission` sont retirés des factures via `$unset`. |
| 117 | `test_supprimer_paiement_not_found` | Vérifie que `DELETE /api/commissions/{id_inexistant}` renvoie HTTP 404. |
| 118 | `test_supprimer_paiement_refait_apparaitre_facture_dans_calcul` | Après suppression du paiement, vérifie que la facture réapparaît dans `/api/commissions/calculer` avec le montant correct (cycle complet paiement → annulation → recalcul). |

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
| Backend — Représentants & Tables commission (Phase 10) | `test_representants.py` | 35 |
| Backend — Calcul & Paiements commissions (Phase 10) | `test_commissions.py` | 30 |
| Frontend — API helpers | `api.test.ts` | 1 |
| Frontend — ClientList | `ClientList.test.tsx` | 2 |
| Frontend — LotList | `LotList.test.tsx` | 1 |
| **TOTAL** | **21 fichiers** | **122 tests** |

---

## Isolation production — Synthèse

| Garantie | Mécanisme |
|---|---|
| Tests backend hors image Docker | `Dockerfile` copie uniquement `backend/app/` — `backend/tests/` est naturellement exclu |
| Tests frontend hors image Docker | `src/__tests__/`, `vitest.config.ts`, `coverage/` listés dans `frontend/.dockerignore` |
| Dépendances test séparées | `backend/requirements-test.txt` distinct — jamais installé en production |
| Base de données isolée | `mongomock-motor` (MongoDB in-memory) — aucune connexion à la DB de production |
| Orchestration test dédiée | `docker-compose.test.yml` séparé — ne modifie pas `docker-compose.yml` (production) |
