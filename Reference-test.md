# Référence des tests unitaires — GestionCo (Phases 1 à 14)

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

### Phase 11 — Grand Livre · `test_grand_livre.py`

> Couvre `GET /api/grand-livre` : lignes DEBIT (factures), CREDIT (encaissements + avoirs), solde progressif, filtres et tri.

| # | Nom du test | Objectif |
|---|---|---|
| 119 | `test_grand_livre_vide` | Vérifie que `GET /api/grand-livre` sur base vide retourne `nb_lignes=0`, `solde_final=0.0` et `lignes=[]`. |
| 120 | `test_grand_livre_structure_reponse` | Vérifie que la réponse contient bien les clés `client_id`, `date_debut`, `date_fin`, `solde_final`, `nb_lignes`, `lignes`. |
| 121 | `test_grand_livre_facture_debit` | Une facture active génère une ligne `type="facture"` avec `debit=total_ttc` et `credit=0`. |
| 122 | `test_grand_livre_facture_annulee_exclue` | Les factures avec `statut="annulee"` ne doivent pas apparaître dans le grand livre. |
| 123 | `test_grand_livre_encaissement_credit` | Un encaissement génère une ligne `type="encaissement"` avec `credit=montant` et `debit=0`. |
| 124 | `test_grand_livre_avoir_credit` | Un avoir actif génère une ligne `type="avoir"` avec `credit=total_ttc` et `debit=0`. |
| 125 | `test_grand_livre_avoir_annule_exclu` | Les avoirs avec `statut="annule"` ne doivent pas apparaître dans le grand livre. |
| 126 | `test_grand_livre_solde_progressif` | Facture 1200 € puis encaissement 600 € : solde après facture = 1200, solde après encaissement = 600. |
| 127 | `test_grand_livre_solde_final_crediteur` | Quand l'encaissement dépasse la facture, le `solde_final` est négatif (créditeur). |
| 128 | `test_grand_livre_tri_meme_date` | À la même date, les factures (DEBIT, priorité 0) apparaissent avant les encaissements (CREDIT, priorité 1) — miroir du tri WLangage. |
| 129 | `test_grand_livre_filtre_client_id` | Le filtre `?client_id=CLI01` ne retourne que les lignes du client demandé. |
| 130 | `test_grand_livre_filtre_date_debut` | Le filtre `?date_debut=` exclut les mouvements antérieurs à la date. |
| 131 | `test_grand_livre_filtre_date_fin` | Le filtre `?date_fin=` exclut les mouvements postérieurs à la date. |
| 132 | `test_grand_livre_filtre_date_periode` | Combinaison `date_debut + date_fin` retourne uniquement les mouvements de la période. |
| 133 | `test_grand_livre_nb_lignes_coherent` | `nb_lignes` correspond exactement à `len(lignes)` quel que soit le nombre de documents. |
| 134 | `test_grand_livre_champs_ligne` | Chaque ligne contient tous les champs requis : `date`, `type`, `piece`, `reference`, `mode_reglement`, `num_cheque`, `debit`, `credit`, `solde`, `document_id`, `client_id`, `client_nom`. |

---

### Phase 11 — Remises en banque · `test_remises_banque.py`

> Couvre `/api/remises-banque/disponibles`, `/api/remises-banque` (liste, création, détail, suppression) et la logique WLangage (libellé auto, numérotation, marquage/dé-marquage des encaissements, garde `transfert_compta`).

#### `GET /api/remises-banque/disponibles`

| # | Nom du test | Objectif |
|---|---|---|
| 135 | `test_disponibles_vide` | Sans encaissements, la liste `/disponibles` est vide. |
| 136 | `test_disponibles_retourne_encaissements_non_remis` | Les encaissements sans `id_remise_banque` apparaissent dans `/disponibles`. |
| 137 | `test_disponibles_structure_champs` | Chaque élément de `/disponibles` contient les champs `id`, `reference`, `client_id`, `client_nom`, `date_encaissement`, `mode_paiement`, `reference_banque`, `montant`, `factures`. |
| 138 | `test_disponibles_filtre_mode_paiement` | Le filtre `?mode_paiement=CHEQUE` ne retourne que les encaissements en chèque. |
| 139 | `test_disponibles_filtre_date_debut` | Le filtre `?date_debut=` exclut les encaissements antérieurs à la date. |
| 140 | `test_disponibles_exclut_encaissements_marques` | Un encaissement portant `id_remise_banque` n'apparaît plus dans `/disponibles`. |

#### `GET /api/remises-banque` (liste)

| # | Nom du test | Objectif |
|---|---|---|
| 141 | `test_list_remises_vide` | Sans remises, retourne `{total: 0, items: []}`. |
| 142 | `test_list_remises_structure` | Après création d'une remise, la liste contient les champs `id`, `numero`, `banque`, `date_remise`, `mode_paiement`, `libelle`, `montant_total`, `nb_encaissements`, `transfert_compta`. |

#### `POST /api/remises-banque` (création)

| # | Nom du test | Objectif |
|---|---|---|
| 143 | `test_creer_remise` | Création minimale (1 encaissement) — vérifie `banque`, `mode_paiement`, `date_remise`, `montant_total`, `nb_encaissements`, `transfert_compta=False`. |
| 144 | `test_creer_remise_numerotation` | Le numéro suit le format `REM-YYYYMM-XXXX`. |
| 145 | `test_creer_remise_numerotation_sequentielle` | Deux remises créées reçoivent des numéros séquentiels (seq2 = seq1 + 1). |
| 146 | `test_creer_remise_libelle_auto_cheque` | Sans libellé, le libellé auto pour chèque contient `"Remise du"` + le nom de la banque (miroir `Pl_VALIDE_REMISE_BANQUE`). |
| 147 | `test_creer_remise_libelle_auto_especes` | Sans libellé, le libellé auto pour espèces contient `"espèces"` + le nom de la banque. |
| 148 | `test_creer_remise_libelle_saisi_conserve` | Si un libellé est fourni, il est conservé tel quel (pas de libellé auto). |
| 149 | `test_creer_remise_marque_encaissements` | Après création, les encaissements inclus ont `id_remise_banque` et `numero_remise` renseignés (miroir `COL_REMISE`). |
| 150 | `test_creer_remise_encaissements_disparaissent_disponibles` | Après création, les encaissements marqués n'apparaissent plus dans `/disponibles`. |
| 151 | `test_creer_remise_sans_encaissements_400` | Création sans aucun `encaissement_ids` → HTTP 400. |
| 152 | `test_creer_remise_date_invalide_400` | Date de remise invalide → HTTP 400. |
| 153 | `test_creer_remise_encaissement_deja_remis_409` | Encaissement déjà inclus dans une remise → HTTP 409 (doublon interdit, miroir WLangage). |
| 154 | `test_creer_remise_encaissement_posterieur_400` | Encaissement dont la date est postérieure à la date de remise → HTTP 400 (miroir validation WLangage). |

#### `GET /api/remises-banque/{id}` (détail)

| # | Nom du test | Objectif |
|---|---|---|
| 155 | `test_get_remise_detail` | Retourne la remise avec la liste des encaissements liés (`reference`, `montant`, etc.). |
| 156 | `test_get_remise_detail_champs_encaissement` | Chaque encaissement du détail contient les champs `id`, `reference`, `client_nom`, `date_encaissement`, `mode_paiement`, `reference_banque`, `montant`, `factures`. |
| 157 | `test_get_remise_introuvable_404` | `GET` avec un id inexistant → HTTP 404. |

#### `DELETE /api/remises-banque/{id}` (suppression)

| # | Nom du test | Objectif |
|---|---|---|
| 158 | `test_supprimer_remise` | Supprime la remise (204), elle n'est plus présente dans la liste. |
| 159 | `test_supprimer_remise_demarque_encaissements` | Après suppression, les encaissements liés réapparaissent dans `/disponibles` (`id_remise_banque` retiré via `$unset`). |
| 160 | `test_supprimer_remise_comptabilisee_409` | Suppression bloquée (409) si `transfert_compta=True` (miroir `RE_TRANSFERT_COMPTA`). |
| 161 | `test_supprimer_remise_introuvable_404` | `DELETE` avec un id inexistant → HTTP 404. |

#### Filtres liste

| # | Nom du test | Objectif |
|---|---|---|
| 162 | `test_list_remises_filtre_mode_paiement` | Le filtre `?mode_paiement=ESPECE` retourne uniquement les remises en espèces. |
| 163 | `test_list_remises_filtre_date_debut` | Le filtre `?date_debut=` exclut les remises antérieures à la date. |

---

## Phase 12 — Export comptable (`test_export_compta.py`)

Miroir de `FEN_TRANSFERT_COMPTA_NEW.wdw` (PL_PREP_ENVOI, PL_VENTE_REMISE, PL_ENCAISSEMENT_CE, PL_ENCAISSEMENT_REMISE_BANQUE_NEW, PL_TRANSFERT_VERS_COMPTA).

### `GET /api/export-compta/preview`

| # | Nom du test | Objectif |
|---|---|---|
| 164 | `test_preview_vide` | Sans données retourne nb_ecritures=0, ecritures=[]. |
| 165 | `test_preview_structure_reponse` | La réponse contient les champs : date_debut, date_fin, type_export, nb_ecritures, total_debit, total_credit, equilibre, ecritures. |
| 166 | `test_preview_ventes_genere_ecritures` | Une facture génère des écritures VENTE (débit 411), VENTE_HT (crédit 706) et TVA (crédit 445711) — miroir PL_VENTE_REMISE. |
| 167 | `test_preview_ventes_comptes` | Les comptes comptables corrects : 411000 (client), 706000 (vente), 445711 (TVA 20%). |
| 168 | `test_preview_exclut_factures_annulees` | Les factures avec statut=annulee n'apparaissent pas (miroir filtre PValeurTTC=0). |
| 169 | `test_preview_exclut_deja_transferes_par_defaut` | Les factures avec transfert_compta=True exclues par défaut (INT_DejaTransfere=False). |
| 170 | `test_preview_inclut_deja_transferes_si_param` | Avec `?deja_transfere=true` les pièces déjà transférées sont incluses. |
| 171 | `test_preview_encaissements` | type_export=encaissements génère ENCAISSEMENT (DEBIT 512 + CREDIT 411) — miroir PL_ENCAISSEMENT_CE. |
| 172 | `test_preview_remises_banque` | type_export=remises_banque génère REMISE_BANQUE (DEBIT 512 + CREDIT 511) — miroir PL_ENCAISSEMENT_REMISE_BANQUE_NEW. |
| 173 | `test_preview_avoirs` | type_export=avoirs génère des écritures de type AVOIR. |
| 174 | `test_preview_type_tout` | type_export=tout cumule ventes + encaissements + remises + avoirs (miroir CAS 1 SEL_TRANSFERTCOMPTA). |
| 175 | `test_preview_equilibre_ventes` | Les écritures de vente sont équilibrées : abs(total_debit - total_credit) < 0,02. |
| 176 | `test_preview_filtre_date_debut` | Les factures antérieures à date_debut sont exclues (miroir PDateDebut). |
| 177 | `test_preview_champs_ecriture` | Chaque écriture contient : journal, date, compte, contrepartie, libelle, num_piece, type_ecriture, taux_tva, mode_paiement, debit, credit, montant_ht, document_id. |

### `GET /api/export-compta/controle-tva`

| # | Nom du test | Objectif |
|---|---|---|
| 178 | `test_controle_tva_vide` | Sans factures retourne nb_alertes=0. |
| 179 | `test_controle_tva_structure` | La réponse contient : date_debut, date_fin, nb_alertes, alertes, resume_taux. |
| 180 | `test_controle_tva_sans_alerte` | Une facture dont total_ttc = total_ht + TVA ligne ne génère pas d'alerte. |

### `POST /api/export-compta/transfert`

| # | Nom du test | Objectif |
|---|---|---|
| 181 | `test_transfert_cree_archive` | Le transfert crée un document d'archive (HTTP 201) avec id, numero, type_export. |
| 182 | `test_transfert_numerotation` | Le numéro suit le format EXP-YYYYMM-XXXX. |
| 183 | `test_transfert_numerotation_sequentielle` | Deux transferts successifs ont des numéros séquentiels (+1). |
| 184 | `test_transfert_marque_factures` | Après transfert, les factures concernées ont transfert_compta=True. |
| 185 | `test_transfert_marque_encaissements` | Après transfert, les encaissements concernés ont transfert_compta=True. |
| 186 | `test_transfert_marque_remises` | Après transfert, les remises en banque concernées ont transfert_compta=True. |
| 187 | `test_transfert_400_sans_ecritures` | Sans données à transférer → HTTP 400. |
| 188 | `test_transfert_400_date_invalide` | Date mal formatée → HTTP 400. |
| 189 | `test_transfert_400_date_debut_apres_fin` | date_debut > date_fin → HTTP 400. |
| 190 | `test_transfert_contenu_archive` | L'archive contient nb_ecritures > 0, total_debit > 0, total_credit > 0. |

### `GET /api/export-compta` (liste)

| # | Nom du test | Objectif |
|---|---|---|
| 191 | `test_liste_vide` | Sans archives retourne total=0, items=[]. |
| 192 | `test_liste_structure` | La liste retourne total=1 et items[0] après un transfert. |
| 193 | `test_liste_pas_de_csv` | Le contenu CSV n'est pas retourné dans la liste. |

### `GET /api/export-compta/{id}` (détail)

| # | Nom du test | Objectif |
|---|---|---|
| 194 | `test_detail_404` | Un id inexistant retourne 404. |
| 195 | `test_detail_contient_ecritures` | Le détail contient les écritures reconstituées depuis le CSV (miroir FEN_DETAIL_TRANSFERT_COMPTA). |
| 196 | `test_detail_champs_ecriture_csv` | Les écritures du détail contiennent tous les champs attendus. |

### `GET /api/export-compta/{id}/download`

| # | Nom du test | Objectif |
|---|---|---|
| 197 | `test_download_404` | Un id inexistant retourne 404. |
| 198 | `test_download_csv` | Le download retourne text/csv avec les colonnes Journal, Compte, Débit. |
| 199 | `test_download_content_disposition` | L'en-tête Content-Disposition contient `attachment` et `.csv`. |

---

## Phase 13 — Import/Export & Documents PDF

### `test_imports.py` — Import clients, articles, commandes

#### `POST /api/import/clients` (FEN_IMPORTATION_CLIENT.wdw)

| # | Nom du test | Objectif |
|---|---|---|
| 200 | `test_import_clients_cree_client` | Un CSV valide crée le client en base (nb_crees=1). |
| 201 | `test_import_clients_structure_reponse` | La réponse contient nb_crees, nb_maj, nb_ignores, nb_erreurs, erreurs. |
| 202 | `test_import_clients_doublon_ignore` | Doublon (même email) ignoré quand ignorer_doublons=true. |
| 203 | `test_import_clients_maj_si_doublon_non_ignore` | Doublon avec ignorer_doublons=false → mise à jour (nb_maj=1). |
| 204 | `test_import_clients_sans_nom_erreur` | Ligne sans nom → erreur bloquante. |
| 205 | `test_import_clients_famille_invalide_erreur` | Famille renseignée mais introuvable → ligne rejetée (miroir PL_COPIE_DONNEES_FAMILLE_EN_CREATION). |
| 206 | `test_import_clients_famille_valide` | Famille existante → client créé sans erreur. |
| 207 | `test_import_clients_plusieurs_lignes` | 5 clients dans un CSV → 5 créations. |
| 208 | `test_import_clients_separateur_virgule` | CSV avec séparateur virgule accepté. |

#### `POST /api/import/articles` (FEN_IMPORT_ARTICLES.wdw)

| # | Nom du test | Objectif |
|---|---|---|
| 209 | `test_import_articles_cree_article` | CSV valide → article créé (nb_crees=1). |
| 210 | `test_import_articles_structure_reponse` | La réponse contient nb_crees, nb_maj, nb_ignores, nb_erreurs, erreurs. |
| 211 | `test_import_articles_sans_code_erreur` | Ligne sans code → erreur. |
| 212 | `test_import_articles_mise_a_jour` | Article existant → mise à jour (miroir HLitRecherchePremier(ARTICLE, Code)). |
| 213 | `test_import_articles_ignore_doublon` | doublon avec ignorer_doublons=true → nb_ignores=1. |
| 214 | `test_import_articles_tarifs_pl_tarif` | Colonnes tarif_XXX alimentent articles_tarifs (miroir PL_TARIF). |
| 215 | `test_import_articles_plusieurs` | 3 articles dans un CSV → 3 créations. |

#### `POST /api/import/commandes` (FEN_IMPORTATION_COMMANDES_EXCEL.wdw)

| # | Nom du test | Objectif |
|---|---|---|
| 216 | `test_import_commandes_client_existant` | Client trouvé par email → commande créée, client_cree=False. |
| 217 | `test_import_commandes_cree_client_si_absent` | Client introuvable → créé avec famille PART (miroir pl_trt_Client). |
| 218 | `test_import_commandes_400_email_vide` | Email vide ligne 19 → HTTP 400 (miroir message WLangage). |
| 219 | `test_import_commandes_400_aucune_ligne_article` | Aucun article valide → HTTP 400. |
| 220 | `test_import_commandes_structure_reponse` | Réponse contient commande_id, reference, client_id, nb_lignes, total_ttc, erreurs_lignes. |
| 221 | `test_import_commandes_numerotation` | Référence au format CMD-YYYYMM-XXXX. |
| 222 | `test_import_commandes_article_inconnu_avertissement` | Article inconnu → avertissement dans erreurs_lignes, ligne ignorée. |

#### `GET /api/import/modeles/{type}`

| # | Nom du test | Objectif |
|---|---|---|
| 223 | `test_modele_clients` | Modèle clients retourne CSV avec colonnes nom, email. |
| 224 | `test_modele_articles` | Modèle articles retourne CSV avec colonnes code, libelle. |
| 225 | `test_modele_commandes` | Modèle commandes retourne la documentation du format. |
| 226 | `test_modele_inconnu_404` | Type inconnu → 404. |

---

### `test_documents_pdf.py` — Documents PDF (FEN_LISTE_DES_DOCUMENTS_PDF.wdw)

#### `GET /api/documents/pdf` (PL_REMPLIT_TABLE)

| # | Nom du test | Objectif |
|---|---|---|
| 227 | `test_liste_vide` | Sans fichiers → total=0, items=[]. |
| 228 | `test_liste_retourne_fichiers_pdf` | Les PDF du répertoire sont listés (COL_NomFic). |
| 229 | `test_liste_structure_item` | Chaque item : nom_fic, code_dossier, date, taille_ko, url_download. |
| 230 | `test_liste_code_dossier_extrait` | COL_Code_du_Dossier = partie avant le premier `_` du nom de fichier. |
| 231 | `test_liste_exclut_non_pdf` | Fichiers non-.pdf ignorés. |
| 232 | `test_liste_filtre_q` | `?q=F2024` filtre par nom de fichier. |
| 233 | `test_liste_filtre_code_dossier` | `?code_dossier=AV` filtre par code pièce. |

#### `POST /api/documents/pdf/upload`

| # | Nom du test | Objectif |
|---|---|---|
| 234 | `test_upload_pdf` | Upload d'un PDF → archivé avec nom incluant le code dossier. |
| 235 | `test_upload_pdf_presente_dans_liste` | Après upload, le fichier apparaît dans la liste. |
| 236 | `test_upload_non_pdf_rejete` | Fichier non-.pdf → HTTP 400. |
| 237 | `test_upload_sans_code_dossier` | Upload sans code_dossier fonctionne. |

#### `GET /api/documents/pdf/{nom}/download` (LanceAppliAssociée)

| # | Nom du test | Objectif |
|---|---|---|
| 238 | `test_download_pdf` | Download retourne le contenu PDF. |
| 239 | `test_download_content_disposition` | Content-Disposition = inline (miroir LanceAppliAssociée). |
| 240 | `test_download_404` | Fichier inexistant → 404. |

#### `DELETE /api/documents/pdf/{nom}` (BT_SUPPRIMER / fSupprimeFichier)

| # | Nom du test | Objectif |
|---|---|---|
| 241 | `test_delete_pdf` | Suppression d'un PDF existant → 204. |
| 242 | `test_delete_pdf_disparait_liste` | Après suppression, le fichier disparaît de la liste. |
| 243 | `test_delete_pdf_404` | Supprimer un fichier inexistant → 404. |
| 244 | `test_delete_pdf_fichier_physique_supprime` | Le fichier est physiquement supprimé du répertoire. |

---

## Phase 14 — Planning & Tournées de livraison

> Fichier : `backend/tests/test_planning.py`
> Miroir : `FEN_CHAUFFEUR_ET_IMMATRICULATION.wdw`, `FI_TOURNEE.wdw`, `FI_PLANNING.wdw`, `FEN_PREP_PLANNING.wdw`

### Chauffeurs — `/api/chauffeurs`

| # | Nom du test | Objectif |
|---|---|---|
| 245 | `test_chauffeurs_liste_vide` | Sans chauffeur, GET retourne une liste vide. |
| 246 | `test_chauffeur_creation` | POST crée un chauffeur avec code unique. |
| 247 | `test_chauffeur_creation_champs_obligatoires` | POST sans code ou nom → 422. |
| 248 | `test_chauffeur_code_unique` | Deux chauffeurs même code → 409. |
| 249 | `test_chauffeur_get_par_code` | GET /{code} retourne le chauffeur. |
| 250 | `test_chauffeur_get_inconnu` | GET code inexistant → 404. |
| 251 | `test_chauffeur_mise_a_jour` | PUT met à jour les informations. |
| 252 | `test_chauffeur_filtre_actif` | ?actif=true ne retourne que les chauffeurs actifs. |
| 253 | `test_chauffeur_suppression` | DELETE supprime le chauffeur (204). |
| 254 | `test_chauffeur_suppression_inconnu` | DELETE code inconnu → 404. |

### Véhicules — `/api/vehicules`

| # | Nom du test | Objectif |
|---|---|---|
| 255 | `test_vehicules_liste_vide` | Sans véhicule, GET retourne une liste vide. |
| 256 | `test_vehicule_creation` | POST crée un véhicule avec immatriculation. |
| 257 | `test_vehicule_immat_unique` | Deux véhicules même immatriculation → 409. |
| 258 | `test_vehicule_mise_a_jour` | PUT met à jour les données du véhicule. |
| 259 | `test_vehicule_suppression` | DELETE → 204. |
| 260 | `test_vehicule_suppression_inconnu` | DELETE immat inconnue → 404. |

### Tournées — `/api/tournees` (FI_TOURNEE.wdw)

| # | Nom du test | Objectif |
|---|---|---|
| 261 | `test_tournees_liste_vide` | Sans tournée, total=0. |
| 262 | `test_tournee_creation` | POST crée une tournée avec numéro TRN-YYYYMM-XXXX. |
| 263 | `test_tournee_creation_chauffeur_inconnu` | Chauffeur inexistant → 404. |
| 264 | `test_tournee_creation_sans_date` | Date vide → 400 ou 422. |
| 265 | `test_tournee_numerotation_sequentielle` | Numéros séquentiels dans le même mois. |
| 266 | `test_tournee_get` | GET /{id} retourne la tournée. |
| 267 | `test_tournee_get_inconnu` | GET id inexistant → 404. |
| 268 | `test_tournee_patch_statut` | PATCH change le statut. |
| 269 | `test_tournee_patch_livree_bloque` | Tournée livrée non modifiable → 409. |
| 270 | `test_tournee_suppression_brouillon` | Supprimer brouillon → 204. |
| 271 | `test_tournee_suppression_confirmee_bloque` | Supprimer confirmée → 409. |
| 272 | `test_tournees_filtre_statut` | ?statut= filtre par statut. |
| 273 | `test_tournees_filtre_date` | ?date_debut=&date_fin= filtre par période. |
| 274 | `test_tournee_bl_ids_enregistres` | bl_ids passés à la création sont persistés. |
| 275 | `test_tournee_nb_bls_calcule` | nb_bls reflète le nombre de bl_ids. |

### Planning — `/api/planning` (FI_PLANNING.wdw)

| # | Nom du test | Objectif |
|---|---|---|
| 276 | `test_planning_semaine_courante` | Sans paramètre, retourne la semaine courante. |
| 277 | `test_planning_avec_dates` | Respecte la période date_debut/date_fin. |
| 278 | `test_planning_agregation_par_jour` | Tournées agrégées par date (nb_tournees). |

### Préparation planning — `/api/planning/preparer` (FEN_PREP_PLANNING.wdw)

| # | Nom du test | Objectif |
|---|---|---|
| 279 | `test_bls_disponibles_liste` | GET /bls-disponibles retourne une liste. |
| 280 | `test_preparer_planning_sans_bl` | POST sans BL → 400. |
| 281 | `test_preparer_planning_chauffeur_inconnu` | POST chauffeur inconnu → 404. |
| 282 | `test_preparer_planning_cree_tournee` | POST crée une tournée confirmée avec les BL sélectionnés. |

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
| Backend — Grand Livre (Phase 11) | `test_grand_livre.py` | 16 |
| Backend — Remises en banque (Phase 11) | `test_remises_banque.py` | 29 |
| Backend — Export comptable (Phase 12) | `test_export_compta.py` | 36 |
| Backend — Import clients/articles/commandes (Phase 13) | `test_imports.py` | 27 |
| Backend — Documents PDF (Phase 13) | `test_documents_pdf.py` | 18 |
| Backend — Planning & Tournées (Phase 14) | `test_planning.py` | 38 |
| Frontend — API helpers | `api.test.ts` | 1 |
| Frontend — ClientList | `ClientList.test.tsx` | 2 |
| Frontend — LotList | `LotList.test.tsx` | 1 |
| **TOTAL** | **27 fichiers** | **282 tests** |

---

## Isolation production — Synthèse

| Garantie | Mécanisme |
|---|---|
| Tests backend hors image Docker | `Dockerfile` copie uniquement `backend/app/` — `backend/tests/` est naturellement exclu |
| Tests frontend hors image Docker | `src/__tests__/`, `vitest.config.ts`, `coverage/` listés dans `frontend/.dockerignore` |
| Dépendances test séparées | `backend/requirements-test.txt` distinct — jamais installé en production |
| Base de données isolée | `mongomock-motor` (MongoDB in-memory) — aucune connexion à la DB de production |
| Orchestration test dédiée | `docker-compose.test.yml` séparé — ne modifie pas `docker-compose.yml` (production) |
