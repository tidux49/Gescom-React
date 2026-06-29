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
ARTICLES = [
    ("SEM-001", "Semences tomate cerise BIO",         3.50,  20),
    ("SEM-002", "Semences courgette Diamant",          2.80,  20),
    ("SEM-003", "Semences laitue Batavia",             1.90,  20),
    ("SEM-004", "Semences carotte Nantaise",           2.20,  20),
    ("ENG-001", "Engrais NPK 15-15-15 25kg",         22.50,  20),
    ("ENG-002", "Compost végétal 40L",                 8.90,   5),
    ("ENG-003", "Amendement calcaire 25kg",           14.00,   5),
    ("TRT-001", "Fongicide cuivre 1L",                18.50,  20),
    ("TRT-002", "Insecticide biologique 500ml",       24.00,  20),
    ("OUT-001", "Sécateur professionnel inox",        34.90,  20),
    ("OUT-002", "Bêche forgée 110cm",                 49.00,  20),
    ("OUT-003", "Arrosoir inox 10L",                  28.50,  20),
    ("IRR-001", "Tuyau goutte-à-goutte 50m",          42.00,  20),
    ("IRR-002", "Programmateur arrosage 4 voies",     89.90,  20),
    ("CON-001", "Caisse plastique empilable 600x400",  6.80,  20),
    ("CON-002", "Barquette alvéolaire 40 plants",      1.20,  20),
    ("BIO-001", "Certification AB — dossier annuel", 180.00,  20),
    ("SVC-001", "Analyse de sol complète",           125.00,  20),
    ("SVC-002", "Conseil agronomique (heure)",        85.00,  20),
    ("LOT-001", "Lot semences maraîchères diversifié",19.90,  20),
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
    ref, designation, pu, tva = random.choice(ARTICLES)
    qte   = round(random.uniform(1, 50), 2)
    remise = random.choice([0, 0, 0, 5, 10, 15])
    ht    = round(qte * pu * (1 - remise / 100), 4)
    tva_m = round(ht * tva / 100, 4)
    return {
        "reference":        ref,
        "designation":      designation,
        "quantite":         qte,
        "prix_unitaire_ht": pu,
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
        """Retourne la liste des _id insérés."""
        docs = []
        for _ in range(self.NB_CLIENTS):
            cp, ville = random.choice(VILLES)
            forme = random.choice(FORMES)
            secteur = random.choice(SECTEURS)
            nom_famille = random.choice(NOMS)
            prenom = random.choice(PRÉNOMS)
            # 60% sociétés, 40% particuliers
            if random.random() < 0.60:
                nom = f"{secteur} {nom_famille} {forme}"
                civilite = "Société"
            else:
                nom = f"{prenom} {nom_famille}"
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


class SeedCommandes:
    """Génère des commandes réparties sur tous les statuts."""
    NB_COMMANDES = 60

    async def run(
        self,
        db: AsyncIOMotorDatabase,
        client_ids: list[str],
        clients_by_id: dict[str, dict],
    ) -> list[dict]:
        """Retourne la liste des commandes insérées (avec _id string)."""
        docs = []

        # Répartition des statuts : un peu de tout
        statuts_pool = (
            ["brouillon"] * 8 +
            ["confirmee"] * 15 +
            ["bl"]        * 12 +
            ["facturee"]  * 20 +
            ["annulee"]   *  5
        )
        random.shuffle(statuts_pool)

        # Compteur de séquence par mois pour la référence
        seq: dict[str, int] = {}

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

        # Statuts cibles pour les factures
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

            # Factures en retard : échéance dépassée
            if i < 5 and statut_cible == "emise":
                date_emission_d = date.today() - timedelta(days=random.randint(45, 90))
                delai = 30  # => échéance dépassée
            else:
                delai = random.choice([30, 45, 60])

            date_emission_str = date_emission_d.isoformat()
            date_echeance_str = (date_emission_d + timedelta(days=delai)).isoformat()

            mois = date_emission_str[:7]
            seq[mois] = seq.get(mois, 0) + 1
            numero = f"FAC-{mois.replace('-', '')}-{seq[mois]:04d}"

            ttc = cmd["total_ttc"]
            if statut_cible == "payee":
                montant_paye = ttc
                date_paiement = (date_emission_d + timedelta(days=random.randint(5, delai))).isoformat()
            elif statut_cible == "partiellement_payee":
                montant_paye = round(ttc * random.uniform(0.3, 0.7), 2)
                date_paiement = (date_emission_d + timedelta(days=random.randint(3, 20))).isoformat()
            else:
                montant_paye = 0.0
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
    for collection in ("clients", "commandes", "factures"):
        result = await db[collection].delete_many({SEED_TAG: True})
        if result.deleted_count:
            print(f"  🗑  {result.deleted_count} document(s) supprimé(s) de '{collection}'")


async def main() -> None:
    args = sys.argv[1:]
    do_reset = "--reset" in args
    do_purge = "--purge" in args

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

    # ── Seeding ───────────────────────────────────────────────────────────
    print("── Création des clients ──")
    seeder_clients = SeedClients()
    client_ids = await seeder_clients.run(db)

    # Charger les docs clients pour récupérer les noms
    clients_cursor = db.clients.find({SEED_TAG: True}, {"nom": 1})
    clients_by_id: dict[str, dict] = {}
    async for doc in clients_cursor:
        clients_by_id[str(doc["_id"])] = doc

    print("\n── Création des commandes ──")
    seeder_commandes = SeedCommandes()
    commandes = await seeder_commandes.run(db, client_ids, clients_by_id)

    print("\n── Création des factures ──")
    seeder_factures = SeedFactures()
    await seeder_factures.run(db, commandes)

    # ── Résumé ────────────────────────────────────────────────────────────
    nb_clients   = await db.clients.count_documents({SEED_TAG: True})
    nb_commandes = await db.commandes.count_documents({SEED_TAG: True})
    nb_factures  = await db.factures.count_documents({SEED_TAG: True})

    print(f"""
✅  Seeding terminé !

   Clients   : {nb_clients}
   Commandes : {nb_commandes}
   Factures  : {nb_factures}

Commandes pour vérifier :
  docker compose exec backend python seed.py --purge   → supprime tout
  docker compose exec backend python seed.py --reset   → purge + re-seed
""")
    client.close()


if __name__ == "__main__":
    asyncio.run(main())
