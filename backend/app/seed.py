#!/usr/bin/env python3
"""
╔══════════════════════════════════════════════════════════════════════╗
║  GestionCo — Script de seeding                                       ║
║                                                                      ║
║  Injecte des données factices réalistes pour tester l'application.  ║
║                                                                      ║
║  Usage :                                                             ║
║    docker compose exec backend python seed.py          # seeding     ║
║    docker compose exec backend python seed.py --reset  # purge+seed  ║
║    docker compose exec backend python seed.py --purge  # purge seul  ║
║                                                                      ║
║  Architecture :                                                      ║
║    Chaque module est une classe SeedXxx avec une méthode run().      ║
║    Pour étendre : ajouter une classe et l'appeler dans main().       ║
╚══════════════════════════════════════════════════════════════════════╝
"""
from __future__ import annotations

import asyncio
import os
import random
import sys
from datetime import date, datetime, timedelta
from typing import Any

from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

# ─── Configuration ────────────────────────────────────────────────────────────

MONGO_URL = os.getenv("MONGO_URL", "mongodb://mongo:27017")
MONGO_DB  = os.getenv("MONGO_DB",  "app")

# Marqueur permettant de repérer / supprimer les données de seed
SEED_TAG = "_seeded"

# ─── Données de référence françaises ─────────────────────────────────────────

PRÉNOMS = [
    "Alice", "Baptiste", "Camille", "David", "Emma", "Florian",
    "Gabrielle", "Hugo", "Inès", "Julien", "Karine", "Laurent",
    "Mathilde", "Nicolas", "Océane", "Pierre", "Quentin", "Romain",
    "Sophie", "Thomas", "Valérie", "Xavier", "Yasmine", "Zoé",
]
NOMS = [
    "Martin", "Bernard", "Thomas", "Petit", "Robert", "Richard",
    "Durand", "Dubois", "Moreau", "Simon", "Laurent", "Lefebvre",
    "Michel", "Garcia", "David", "Bertrand", "Roux", "Vincent",
    "Fournier", "Morel", "Girard", "André", "Lefevre", "Mercier",
]
VILLES = [
    ("75001", "Paris"), ("69001", "Lyon"), ("13001", "Marseille"),
    ("31000", "Toulouse"), ("06000", "Nice"), ("44000", "Nantes"),
    ("67000", "Strasbourg"), ("33000", "Bordeaux"), ("59000", "Lille"),
    ("76000", "Rouen"), ("25000", "Besançon"), ("34000", "Montpellier"),
    ("35000", "Rennes"), ("51100", "Reims"), ("38000", "Grenoble"),
]
FORMES = ["SAS", "SARL", "SA", "EURL", "EI", "SNC"]
SECTEURS = [
    "Vignobles", "Maraîchage", "Arboriculture", "Céréales", "Élevage",
    "Horticulture", "Semences", "Bio Diffusion", "Agrofournitures",
    "Coopérative", "Distribution", "Négoce", "Jardinage",
]

# Catalogue étendu avec prix achat + stock info
# (code, désignation, px_achat, px_vente, tva, stock_actuel, stock_min, stock_max, unite)
CATALOGUE = [
    ("SEM-001", "Semences tomate cerise BIO",          2.10,  3.50, 20, 245, 50,  500, "pce"),
    ("SEM-002", "Semences courgette Diamant",           1.80,  2.80, 20, 312, 80,  600, "pce"),
    ("SEM-003", "Semences laitue Batavia",              1.10,  1.90, 20,  18, 50,  400, "pce"),  # alerte
    ("SEM-004", "Semences carotte Nantaise",            1.30,  2.20, 20, 430, 60,  800, "pce"),
    ("ENG-001", "Engrais NPK 15-15-15 25kg",          14.50, 22.50, 20,  95, 20,  200, "sac"),
    ("ENG-002", "Compost végétal 40L",                  5.20,  8.90,  5, 167, 30,  300, "sac"),
    ("ENG-003", "Amendement calcaire 25kg",             8.00, 14.00,  5,   8, 20,  150, "sac"),  # alerte
    ("TRT-001", "Fongicide cuivre 1L",                 11.00, 18.50, 20,  44, 10,  100, "L"),
    ("TRT-002", "Insecticide biologique 500ml",        14.00, 24.00, 20,   0, 15,   80, "L"),   # épuisé
    ("OUT-001", "Sécateur professionnel inox",         18.00, 34.90, 20,  23, 10,   60, "pce"),
    ("OUT-002", "Bêche forgée 110cm",                  26.00, 49.00, 20,  15, 10,   40, "pce"),
    ("OUT-003", "Arrosoir inox 10L",                   14.00, 28.50, 20,  31, 10,   50, "pce"),
    ("IRR-001", "Tuyau goutte-à-goutte 50m",           22.00, 42.00, 20,  72, 20,  150, "rouleau"),
    ("IRR-002", "Programmateur arrosage 4 voies",      52.00, 89.90, 20,   7,  5,   30, "pce"),  # alerte
    ("CON-001", "Caisse plastique empilable 600x400",   3.50,  6.80, 20, 189, 50,  500, "pce"),
    ("CON-002", "Barquette alvéolaire 40 plants",       0.60,  1.20, 20, 823,200, 2000, "pce"),
    ("BIO-001", "Certification AB — dossier annuel",  120.00,180.00, 20,   5,  0,   20, "dossier"),
    ("SVC-001", "Analyse de sol complète",              75.00,125.00, 20,   0,  0,    0, "prestation"),
    ("SVC-002", "Conseil agronomique (heure)",          55.00, 85.00, 20,   0,  0,    0, "heure"),
    ("LOT-001", "Lot semences maraîchères diversifié",  12.00, 19.90, 20, 142, 40,  300, "lot"),
]

MODES_REGLEMENT = ["Virement", "Chèque", "CB", "Prélèvement", "Espèces"]
TRANSPORTEURS   = ["Chronopost", "DHL", "GLS", "Colissimo", "TNT", "Enlevé par client"]

# ─── Helpers ─────────────────────────────────────────────────────────────────

def rnd_date(start_days_ago: int = 365, end_days_ago: int = 0) -> str:
    delta = random.randint(end_days_ago, start_days_ago)
    return (date.today() - timedelta(days=delta)).isoformat()

def rnd_siret() -> str:
    return "".join([str(random.randint(0, 9)) for _ in range(14)])

def rnd_iban() -> str:
    bban = "".join([str(random.randint(0, 9)) for _ in range(23)])
    return f"FR76{bban}"

def rnd_article() -> dict:
    code, designation, px_achat, px_vente, tva, *_ = random.choice(CATALOGUE)
    qte    = round(random.uniform(1, 50), 2)
    remise = random.choice([0, 0, 0, 5, 10, 15])
    ht     = round(qte * px_vente * (1 - remise / 100), 4)
    tva_m  = round(ht * tva / 100, 4)
    return {
        "reference":        code,
        "designation":      designation,
        "quantite":         qte,
        "prix_unitaire_ht": px_vente,
        "remise_pct":       remise,
        "taux_tva":         tva,
        "unite":            "pce",
        "montant_ht":       ht,
        "montant_tva":      tva_m,
        "montant_ttc":      round(ht + tva_m, 4),
    }

def totaux(lignes: list[dict]) -> dict:
    total_ht  = sum(l["montant_ht"]  for l in lignes)
    total_tva = sum(l["montant_tva"] for l in lignes)
    return {
        "total_ht":  round(total_ht,  2),
        "total_tva": round(total_tva, 2),
        "total_ttc": round(total_ht + total_tva, 2),
    }

# ─── Seeders ─────────────────────────────────────────────────────────────────

class SeedClients:
    """Génère NB_CLIENTS clients B2B réalistes."""
    NB_CLIENTS = 20

    async def run(self, db: AsyncIOMotorDatabase) -> list[str]:
        docs = []
        for _ in range(self.NB_CLIENTS):
            cp, ville = random.choice(VILLES)
            forme   = random.choice(FORMES)
            secteur = random.choice(SECTEURS)
            nom_famille = random.choice(NOMS)
            prenom  = random.choice(PRÉNOMS)
            if random.random() < 0.60:
                nom     = f"{secteur} {nom_famille} {forme}"
                civilite = "Société"
            else:
                nom     = f"{prenom} {nom_famille}"
                civilite = random.choice(["M.", "Mme"])

            remise = random.choice([0, 0, 5, 10])
            docs.append({
                SEED_TAG:                    True,
                "nom":                       nom,
                "civilite":                  civilite,
                "adresse":                   f"{random.randint(1,150)} rue {random.choice(NOMS)}",
                "adresse_suite":             "",
                "code_postal":               cp,
                "ville":                     ville,
                "pays":                      "FR",
                "email":                     f"{prenom.lower()}.{nom_famille.lower()}@example.com",
                "portable":                  f"06 {random.randint(10,99):02d} {random.randint(10,99):02d} {random.randint(10,99):02d} {random.randint(10,99):02d}",
                "telecopie":                 "",
                "site_internet":             "",
                "siret":                     rnd_siret(),
                "tva_intracommunautaire":    f"FR{random.randint(10,99)}{rnd_siret()[:9]}",
                "iban":                      rnd_iban(),
                "registre_commerce":         "",
                "code_famille":              random.choice(["AGRI", "DIST", "PRO", "COOP"]),
                "code_tarif":                random.choice(["T1", "T2", "T3"]),
                "representant":              f"{random.choice(PRÉNOMS)} {random.choice(NOMS)}",
                "remise_accordee":           remise,
                "encours_autorise":          random.choice([0, 500, 1000, 5000, 10000]),
                "solde":                     0.0,
                "relance":                   True,
                "releve_facture":            random.random() < 0.5,
                "remise_sur_ligne":          False,
                "un_bl_par_commande":        False,
                "une_facture_par_bl":        False,
                "adresse_livraison_differente": False,
                "adresse_livraison":         None,
                "note":                      "",
                "observation":               "",
                "alerte":                    "",
                "created_at":                datetime.utcnow(),
                "updated_at":                datetime.utcnow(),
            })

        result = await db.clients.insert_many(docs)
        ids = [str(oid) for oid in result.inserted_ids]
        print(f"  ✓ {len(ids)} clients créés")
        return ids


class SeedArticles:
    """
    Génère les articles du catalogue avec des niveaux de stock réalistes.
    Inclut des articles en alerte et un article épuisé pour les tests.
    """

    async def run(self, db: AsyncIOMotorDatabase) -> dict[str, str]:
        """Retourne un dict code → article_id."""
        docs = []
        for code, designation, px_achat, px_vente, tva, stock, stk_min, stk_max, unite in CATALOGUE:
            docs.append({
                SEED_TAG:              True,
                "code":                code,
                "designation":         designation,
                "famille_code":        code.split("-")[0],
                "famille_libelle":     {
                    "SEM": "Semences", "ENG": "Engrais",
                    "TRT": "Traitements", "OUT": "Outillage",
                    "IRR": "Irrigation", "CON": "Contenants",
                    "BIO": "Certification", "SVC": "Services", "LOT": "Lots",
                }.get(code.split("-")[0], "Divers"),
                "unite":               unite,
                "taux_tva":            float(tva),
                "prix_achat_ht":       px_achat,
                "prix_vente_ht":       px_vente,
                "prix_vente_ttc":      round(px_vente * (1 + tva / 100), 2),
                "stock_actuel":        float(stock),
                "stock_min":           float(stk_min),
                "stock_max":           float(stk_max),
                "reference_fournisseur": f"REF-{code}",
                "fournisseur_id":      "",
                "fournisseur_nom":     random.choice(["Graines & Jardins", "AgriSud", "Vilmorin", "Florendi"]),
                "description":         "",
                "actif":               True,
                "created_at":          datetime.utcnow(),
                "updated_at":          datetime.utcnow(),
            })

        result = await db.articles.insert_many(docs)
        mapping = {}
        for oid, doc in zip(result.inserted_ids, docs):
            mapping[doc["code"]] = str(oid)

        nb_alertes_art = sum(1 for row in CATALOGUE if row[6] > 0 and row[5] < row[6])
        print(f"  ✓ {len(docs)} articles créés ({nb_alertes_art} en alerte de stock)")
        return mapping


class SeedMouvementsStock:
    """
    Génère l'historique des mouvements de stock :
    - Entrées initiales (réceptions fournisseur)
    - Quelques sorties manuelles et inventaires
    Reflète les fonctions de FEN_SAISIE_ENTREESORTIE.wdw.
    """

    async def run(
        self,
        db: AsyncIOMotorDatabase,
        article_map: dict[str, str],   # code → id
    ) -> None:
        docs = []

        for code, designation, px_achat, px_vente, tva, stock_actuel, stk_min, stk_max, unite in CATALOGUE:
            article_id = article_map.get(code)
            if not article_id:
                continue

            # 1. Entrée initiale fournisseur (il y a 6–12 mois)
            qte_entree = stock_actuel + random.randint(10, 80)
            date_entree = rnd_date(start_days_ago=360, end_days_ago=90)
            ref_achat = f"CA-{date_entree[:7].replace('-','')}-{random.randint(1,20):04d}"
            docs.append({
                SEED_TAG:             True,
                "article_id":         article_id,
                "article_code":       code,
                "article_designation": designation,
                "type_mouvement":     "entree",
                "quantite":           float(qte_entree),
                "stock_avant":        0.0,
                "stock_apres":        float(qte_entree),
                "date_mouvement":     date_entree,
                "origine":            "CMD_ACHAT",
                "origine_id":         "",
                "origine_reference":  ref_achat,
                "note":               f"Réception commande fournisseur {ref_achat}",
                "created_at":         datetime.utcnow() - timedelta(days=random.randint(90, 360)),
            })

            # 2. Sorties progressives sur ventes (simule les BL passés)
            cumul = float(qte_entree)
            nb_sorties = random.randint(2, 6)
            for j in range(nb_sorties):
                qte_sortie = round(random.uniform(1, max(1, (qte_entree - stock_actuel) / nb_sorties)), 2)
                if cumul - qte_sortie < stock_actuel:
                    break
                avant = cumul
                cumul -= qte_sortie
                date_sortie = rnd_date(start_days_ago=89, end_days_ago=1)
                docs.append({
                    SEED_TAG:             True,
                    "article_id":         article_id,
                    "article_code":       code,
                    "article_designation": designation,
                    "type_mouvement":     "sortie",
                    "quantite":           qte_sortie,
                    "stock_avant":        round(avant, 2),
                    "stock_apres":        round(cumul, 2),
                    "date_mouvement":     date_sortie,
                    "origine":            "BL",
                    "origine_id":         "",
                    "origine_reference":  f"BL-{date_sortie[:7].replace('-','')}-{random.randint(1,30):04d}",
                    "note":               f"Livraison client",
                    "created_at":         datetime.utcnow() - timedelta(days=random.randint(1, 89)),
                })

            # 3. Inventaire physique pour certains articles (25% de chance)
            if random.random() < 0.25 and stk_min > 0:
                date_invent = rnd_date(start_days_ago=30, end_days_ago=5)
                docs.append({
                    SEED_TAG:             True,
                    "article_id":         article_id,
                    "article_code":       code,
                    "article_designation": designation,
                    "type_mouvement":     "inventaire",
                    "quantite":           abs(float(stock_actuel) - cumul),
                    "stock_avant":        round(cumul, 2),
                    "stock_apres":        float(stock_actuel),
                    "date_mouvement":     date_invent,
                    "origine":            "INVENTAIRE",
                    "origine_id":         "",
                    "origine_reference":  f"Inventaire du {date_invent}",
                    "note":               "Inventaire physique mensuel",
                    "created_at":         datetime.utcnow() - timedelta(days=random.randint(5, 30)),
                })

        if docs:
            await db.mouvements_stock.insert_many(docs)
        print(f"  ✓ {len(docs)} mouvements de stock créés")


class SeedCommandes:
    """Génère des commandes réparties sur tous les statuts."""
    NB_COMMANDES = 60

    async def run(
        self,
        db: AsyncIOMotorDatabase,
        client_ids: list[str],
        clients_by_id: dict[str, dict],
    ) -> list[dict]:
        docs = []

        statuts_pool = (
            ["brouillon"] * 8 +
            ["confirmee"] * 15 +
            ["bl"]        * 12 +
            ["facturee"]  * 20 +
            ["annulee"]   *  5
        )
        random.shuffle(statuts_pool)

        # Récupère les séquences déjà utilisées pour éviter les doublons
        seq: dict[str, int] = {}
        async for doc in db.commandes.find({}, {"reference": 1}):
            ref = doc.get("reference", "")
            # Format attendu : CMD-YYYYMM-XXXX
            parts = ref.split("-")
            if len(parts) == 3 and parts[0] == "CMD" and parts[1].isdigit() and parts[2].isdigit():
                mois_key = f"{parts[1][:4]}-{parts[1][4:]}"
                seq[mois_key] = max(seq.get(mois_key, 0), int(parts[2]))

        for i in range(self.NB_COMMANDES):
            client_id = random.choice(client_ids)
            client    = clients_by_id[client_id]
            statut    = statuts_pool[i % len(statuts_pool)]

            date_cmd = rnd_date(start_days_ago=360, end_days_ago=0)
            mois     = date_cmd[:7]
            seq[mois] = seq.get(mois, 0) + 1
            reference = f"CMD-{mois.replace('-', '')}-{seq[mois]:04d}"

            nb_lignes = random.randint(1, 6)
            lignes    = [rnd_article() for _ in range(nb_lignes)]
            tots      = totaux(lignes)

            date_livraison = (
                (date.fromisoformat(date_cmd) + timedelta(days=random.randint(3, 30))).isoformat()
                if statut not in ("brouillon", "annulee") else None
            )

            docs.append({
                SEED_TAG:                      True,
                "client_id":                   client_id,
                "client_nom":                  client["nom"],
                "reference":                   reference,
                "statut":                      statut,
                "date_commande":               date_cmd,
                "date_livraison_prevue":       date_livraison,
                "lignes":                      lignes,
                **tots,
                "mode_reglement":              random.choice(MODES_REGLEMENT),
                "transporteur":                random.choice(TRANSPORTEURS),
                "note":                        "",
                "adresse_livraison_differente": False,
                "adresse_livraison":           None,
                "created_at":                  datetime.utcnow(),
                "updated_at":                  datetime.utcnow(),
            })

        result = await db.commandes.insert_many(docs)
        inserted = []
        for oid, doc in zip(result.inserted_ids, docs):
            doc["_id_str"] = str(oid)
            inserted.append(doc)
        print(f"  ✓ {len(inserted)} commandes créées")
        return inserted


class SeedBonsLivraison:
    """
    Génère des bons de livraison réalistes.
    - BL 'valide' pour les commandes 'bl' (avec mouvements de stock)
    - BL 'transfere' pour les commandes 'facturee' (avec référence facture)
    - Quelques BL 'brouillon' pour tester les actions
    Inspiré de LISTE_BL.WDW, FICHE_BL.wdw, FEN_TRANSFERT_BL.wdw.
    """

    async def run(
        self,
        db: AsyncIOMotorDatabase,
        commandes: list[dict],
    ) -> list[dict]:
        docs = []
        seq: dict[str, int] = {}

        # Commandes éligibles au BL
        bl_commandes     = [c for c in commandes if c["statut"] == "bl"]
        fact_commandes   = [c for c in commandes if c["statut"] == "facturee"]

        # Quelques brouillons sur les commandes "confirmee"
        confirmed = [c for c in commandes if c["statut"] == "confirmee"]
        brouillons_src = random.sample(confirmed, min(5, len(confirmed)))

        # Construction pool : brouillons + valides + transferes
        pool = (
            [(c, "brouillon") for c in brouillons_src] +
            [(c, "valide")    for c in bl_commandes] +
            [(c, "transfere") for c in random.sample(fact_commandes, min(10, len(fact_commandes)))]
        )

        mouvements_docs = []

        for cmd, statut_bl in pool:
            date_cmd = cmd["date_commande"]
            # Date BL = quelques jours après la commande
            date_bl_d = date.fromisoformat(date_cmd) + timedelta(days=random.randint(1, 5))
            date_bl_str = date_bl_d.isoformat()
            mois = date_bl_str[:7]
            seq[mois] = seq.get(mois, 0) + 1
            reference = f"BL-{mois.replace('-', '')}-{seq[mois]:04d}"

            # Lignes identiques à la commande
            lignes_bl = []
            for lg in cmd.get("lignes", []):
                lignes_bl.append({
                    **lg,
                    "quantite_commandee": lg.get("quantite", 0),
                    "article_id":         "",
                    "poids_unitaire":     0.0,
                })

            tots = totaux(lignes_bl)
            nb_colis = random.randint(1, 8)
            transporteur = cmd.get("transporteur", random.choice(TRANSPORTEURS))

            # Date livraison prévue
            date_livraison_d = date_bl_d + timedelta(days=random.randint(1, 7))

            # Facture associée pour les BL transférés
            facture_id  = None
            facture_ref = None
            if statut_bl == "transfere":
                fac_mois = date_bl_str[:7]
                facture_ref = f"FAC-{fac_mois.replace('-', '')}-{random.randint(1, 30):04d}"

            bl_doc = {
                SEED_TAG:              True,
                "reference":           reference,
                "commande_id":         cmd["_id_str"],
                "commande_reference":  cmd["reference"],
                "client_id":           cmd["client_id"],
                "client_nom":          cmd["client_nom"],
                "date_bl":             date_bl_str,
                "date_livraison":      date_livraison_d.isoformat(),
                "statut":              statut_bl,
                "lignes":              lignes_bl,
                "transporteur":        transporteur,
                "nb_colis":            nb_colis,
                "poids_total":         round(random.uniform(5, 250), 1),
                "note":                random.choice(["", "", "Fragile", "Livraison matin uniquement", ""]),
                "adresse_livraison":   cmd.get("adresse_livraison"),
                "facture_id":          facture_id,
                "facture_reference":   facture_ref,
                **tots,
                "created_at":          datetime.utcnow(),
                "updated_at":          datetime.utcnow(),
            }
            docs.append(bl_doc)

            # Mouvements de stock pour les BL validés et transférés
            if statut_bl in ("valide", "transfere"):
                date_mouv = date_bl_str
                for lg in lignes_bl:
                    code_art = lg.get("reference", "")
                    if not code_art:
                        continue
                    qte = lg.get("quantite", 0)
                    # On ne met pas à jour le stock ici (déjà fixé par SeedArticles)
                    # On crée juste le mouvement pour l'historique
                    mouvements_docs.append({
                        SEED_TAG:              True,
                        "article_id":          "",   # pas de lien direct (articles seedés séparément)
                        "article_code":        code_art,
                        "article_designation": lg.get("designation", ""),
                        "type_mouvement":      "sortie",
                        "quantite":            qte,
                        "stock_avant":         0.0,
                        "stock_apres":         0.0,
                        "date_mouvement":      date_mouv,
                        "origine":             "BL",
                        "origine_id":          "",
                        "origine_reference":   reference,
                        "note":                f"BL {reference} — {cmd['client_nom']}",
                        "created_at":          datetime.utcnow() - timedelta(days=random.randint(0, 30)),
                    })

        if docs:
            await db.bons_livraison.insert_many(docs)
        if mouvements_docs:
            await db.mouvements_stock.insert_many(mouvements_docs)

        brouillons = sum(1 for _, s in pool if s == "brouillon")
        valides    = sum(1 for _, s in pool if s == "valide")
        transferes = sum(1 for _, s in pool if s == "transfere")
        print(
            f"  ✓ {len(docs)} BL créés "
            f"({brouillons} brouillon, {valides} validé, {transferes} transféré)"
        )
        return docs


class SeedFactures:
    """
    Génère des factures depuis les commandes 'facturee'.
    Répartit les statuts : émises, partiellement payées, payées,
    dont certaines en retard pour tester les alertes du dashboard.
    """

    async def run(
        self,
        db: AsyncIOMotorDatabase,
        commandes: list[dict],
    ) -> None:
        facturees = [c for c in commandes if c["statut"] == "facturee"]
        if not facturees:
            print("  ⚠ Aucune commande 'facturee' — pas de factures générées")
            return

        statuts_pool = (
            ["payee"]               * 8 +
            ["emise"]               * 6 +
            ["partiellement_payee"] * 4 +
            ["emise"]               * 4   # les 4 dernières seront en retard
        )
        random.shuffle(statuts_pool)

        seq: dict[str, int] = {}
        docs = []

        for i, cmd in enumerate(facturees):
            statut_cible = statuts_pool[i % len(statuts_pool)]
            date_emission_d = date.fromisoformat(cmd["date_commande"])

            if i < 5 and statut_cible == "emise":
                date_emission_d = date.today() - timedelta(days=random.randint(45, 90))
                delai = 30
            else:
                delai = random.choice([30, 45, 60])

            date_emission_str = date_emission_d.isoformat()
            date_echeance_str = (date_emission_d + timedelta(days=delai)).isoformat()

            mois = date_emission_str[:7]
            seq[mois] = seq.get(mois, 0) + 1
            numero = f"FAC-{mois.replace('-', '')}-{seq[mois]:04d}"

            ttc = cmd["total_ttc"]
            if statut_cible == "payee":
                montant_paye  = ttc
                date_paiement = (date_emission_d + timedelta(days=random.randint(5, delai))).isoformat()
            elif statut_cible == "partiellement_payee":
                montant_paye  = round(ttc * random.uniform(0.3, 0.7), 2)
                date_paiement = (date_emission_d + timedelta(days=random.randint(3, 20))).isoformat()
            else:
                montant_paye  = 0.0
                date_paiement = None

            docs.append({
                SEED_TAG:               True,
                "commande_id":          cmd["_id_str"],
                "commande_reference":   cmd["reference"],
                "client_id":            cmd["client_id"],
                "client_nom":           cmd["client_nom"],
                "client_adresse":       cmd.get("client_adresse", ""),
                "client_adresse_suite": "",
                "client_code_postal":   "",
                "client_ville":         "",
                "client_siret":         "",
                "client_tva":           "",
                "numero":               numero,
                "date_emission":        date_emission_str,
                "date_echeance":        date_echeance_str,
                "delai_paiement_jours": delai,
                "statut":               statut_cible,
                "lignes":               cmd["lignes"],
                "total_ht":             cmd["total_ht"],
                "total_tva":            cmd["total_tva"],
                "total_ttc":            ttc,
                "montant_paye":         montant_paye,
                "date_paiement":        date_paiement,
                "mode_paiement":        cmd.get("mode_reglement", ""),
                "societe_nom":          "GestionCo SAS",
                "societe_adresse":      "1 rue de la Coopérative, 75001 Paris",
                "societe_siret":        "12345678901234",
                "societe_tva":          "FR12345678901",
                "note":                 "",
                "created_at":           datetime.utcnow(),
                "updated_at":           datetime.utcnow(),
            })

        if docs:
            await db.factures.insert_many(docs)
        print(f"  ✓ {len(docs)} factures créées (dont ~5 en retard pour les alertes)")


# ─── Orchestrateur ────────────────────────────────────────────────────────────

async def purge(db: AsyncIOMotorDatabase) -> None:
    """Supprime uniquement les documents créés par ce script."""
    collections = (
        "clients", "commandes", "factures",
        "articles", "bons_livraison", "mouvements_stock",
    )
    for collection in collections:
        result = await db[collection].delete_many({SEED_TAG: True})
        if result.deleted_count:
            print(f"  🗑  {result.deleted_count} document(s) supprimé(s) de '{collection}'")


async def main() -> None:
    args      = sys.argv[1:]
    do_reset  = "--reset" in args
    do_purge  = "--purge" in args

    client = AsyncIOMotorClient(MONGO_URL)
    db     = client[MONGO_DB]

    print(f"\n🌱  GestionCo Seeder → {MONGO_URL}/{MONGO_DB}\n")

    if do_purge or do_reset:
        print("── Purge des données de seed ──")
        await purge(db)
        if do_purge:
            print("\n✅  Purge terminée.\n")
            client.close()
            return

    # ── Vérification doublons ──────────────────────────────────────────────
    existing = await db.clients.count_documents({SEED_TAG: True})
    if existing and not do_reset:
        print(
            f"⚠  {existing} clients de seed déjà présents.\n"
            "   Relancez avec --reset pour purger puis re-seeder.\n"
        )
        client.close()
        return

    # ── Phase 1 — Référentiels ────────────────────────────────────────────
    print("── Création des clients ──")
    client_ids = await SeedClients().run(db)

    clients_cursor = db.clients.find({SEED_TAG: True}, {"nom": 1})
    clients_by_id: dict[str, dict] = {}
    async for doc in clients_cursor:
        clients_by_id[str(doc["_id"])] = doc

    print("\n── Création du catalogue articles + stocks initiaux ──")
    article_map = await SeedArticles().run(db)

    # ── Phase 2 — Mouvements de stock historiques ─────────────────────────
    print("\n── Historique des mouvements de stock ──")
    await SeedMouvementsStock().run(db, article_map)

    # ── Phase 3 — Pièces commerciales ────────────────────────────────────
    print("\n── Création des commandes ──")
    commandes = await SeedCommandes().run(db, client_ids, clients_by_id)

    print("\n── Création des bons de livraison ──")
    await SeedBonsLivraison().run(db, commandes)

    print("\n── Création des factures ──")
    await SeedFactures().run(db, commandes)

    # ── Résumé ────────────────────────────────────────────────────────────
    nb_clients      = await db.clients.count_documents({SEED_TAG: True})
    nb_articles     = await db.articles.count_documents({SEED_TAG: True})
    nb_alertes      = await db.articles.count_documents({
        SEED_TAG: True,
        "$expr": {"$and": [{"$gt": ["$stock_min", 0]}, {"$lt": ["$stock_actuel", "$stock_min"]}]}
    })
    nb_mvt          = await db.mouvements_stock.count_documents({SEED_TAG: True})
    nb_commandes    = await db.commandes.count_documents({SEED_TAG: True})
    nb_bls          = await db.bons_livraison.count_documents({SEED_TAG: True})
    nb_factures     = await db.factures.count_documents({SEED_TAG: True})

    print(f"""
✅  Seeding terminé !

   Clients              : {nb_clients}
   Articles             : {nb_articles} ({nb_alertes} en alerte de stock)
   Mouvements de stock  : {nb_mvt}
   Commandes            : {nb_commandes}
   Bons de livraison    : {nb_bls}
   Factures             : {nb_factures}

Commandes utiles :
  docker compose exec backend python seed.py --purge   → supprime tout
  docker compose exec backend python seed.py --reset   → purge + re-seed
""")
    client.close()


if __name__ == "__main__":
    asyncio.run(main())
