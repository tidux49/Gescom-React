from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient

from app import analytics, error_tracker
from app.config import settings
from app.routes import clients as clients_router
from app.routes import commandes as commandes_router
from app.routes import factures as factures_router
from app.routes import articles as articles_router
from app.routes import fournisseurs as fournisseurs_router
from app.routes import commandes_achat as commandes_achat_router
from app.routes import relances as relances_router
from app.routes import parametres as parametres_router
from app.routes import devis as devis_router
from app.routes import statistiques as statistiques_router
from app.routes import encaissements as encaissements_router

# Modules métier — Phase 6
from app.routes import bons_livraison as bons_livraison_router
from app.routes import stocks as stocks_router

# Modules métier — Phase 7
from app.routes import avoirs as avoirs_router

# Modules métier — Phase 8
from app.routes import lots as lots_router

# Modules métier — Phase 9
from app.routes import familles_clients as familles_clients_router
from app.routes import types_tarif as types_tarif_router

# Modules métier — Phase 10
from app.routes import representants as representants_router
from app.routes import commissions as commissions_router

# Modules métier — Phase 11
from app.routes import grand_livre as grand_livre_router
from app.routes import remises_banque as remises_banque_router

# Modules métier — Phase 12
from app.routes import export_compta as export_compta_router

# Modules métier — Phase 13
from app.routes import imports as imports_router
from app.routes import documents_pdf as documents_pdf_router

# Modules métier — Phase 14
from app.routes import planning as planning_router

# Modules métier — Phase 15
from app.routes import grc as grc_router

# Modules métier — Phase 16
from app.routes import documents_legaux as documents_legaux_router

# Dashboard KPI
from app.routes import dashboard as dashboard_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    client = AsyncIOMotorClient(settings.mongo_url)
    app.state.mongo = client
    app.state.db = client[settings.mongo_db]
    db = app.state.db

    # Index clients
    await db.clients.create_index("email", sparse=True)
    await db.clients.create_index("siret", sparse=True)
    await db.clients.create_index("nom")
    await db.clients.create_index([("nom", 1), ("ville", 1)])

    # Index commandes
    await db.commandes.create_index("client_id")
    await db.commandes.create_index("statut")
    await db.commandes.create_index("reference", unique=True, sparse=True)
    await db.commandes.create_index([("date_commande", -1)])

    # Index factures
    await db.factures.create_index("client_id")
    await db.factures.create_index("commande_id")
    await db.factures.create_index("statut")
    await db.factures.create_index("numero", unique=True, sparse=True)
    await db.factures.create_index([("date_emission", -1)])
    await db.factures.create_index("date_echeance")

    # Index articles
    await db.articles.create_index("code", unique=True)
    await db.articles.create_index("famille_code")
    await db.articles.create_index([("designation", 1)])
    await db.articles.create_index("actif")

    # Index familles articles
    await db.familles_articles.create_index("code", unique=True)

    # Index fournisseurs
    await db.fournisseurs.create_index("code", unique=True)
    await db.fournisseurs.create_index("nom")

    # Index commandes achat
    await db.commandes_achat.create_index("fournisseur_id")
    await db.commandes_achat.create_index("statut")
    await db.commandes_achat.create_index("reference", unique=True, sparse=True)
    await db.commandes_achat.create_index([("date_commande", -1)])

    # Index historique relances
    await db.historique_relances.create_index("facture_id")
    await db.historique_relances.create_index("client_id")
    await db.historique_relances.create_index([("date_relance", -1)])

    # Index paramètres
    await db.taux_tva.create_index("code", unique=True)
    await db.modes_reglement.create_index("code", unique=True)
    await db.transporteurs.create_index("code", unique=True)

    # Index devis
    await db.devis.create_index("reference", unique=True, sparse=True)
    await db.devis.create_index("client_id")
    await db.devis.create_index("statut")
    await db.devis.create_index([("date_devis", -1)])

    # Index encaissements
    await db.encaissements.create_index("reference", unique=True, sparse=True)
    await db.encaissements.create_index("client_id")
    await db.encaissements.create_index([("date_encaissement", -1)])

    # Index bons de livraison
    await db.bons_livraison.create_index("reference", unique=True, sparse=True)
    await db.bons_livraison.create_index("client_id")
    await db.bons_livraison.create_index("commande_id")
    await db.bons_livraison.create_index("statut")
    await db.bons_livraison.create_index([("date_bl", -1)])

    # Index mouvements de stock
    await db.mouvements_stock.create_index("article_id")
    await db.mouvements_stock.create_index("type_mouvement")
    await db.mouvements_stock.create_index("origine")
    await db.mouvements_stock.create_index([("created_at", -1)])

    # Index avoirs — Phase 7
    await db.avoirs.create_index("numero", unique=True, sparse=True)
    await db.avoirs.create_index("facture_id")
    await db.avoirs.create_index("client_id")
    await db.avoirs.create_index("statut")
    await db.avoirs.create_index([("date_avoir", -1)])

    # Index lots — Phase 8
    await db.lots.create_index("code_lot", unique=True)
    await db.lots.create_index("code_variete")
    await db.lots.create_index("code_fournisseur")
    await db.lots.create_index("annee_recolte")
    await db.lots.create_index("type_lot")
    await db.lots.create_index("statut")
    await db.lots.create_index("origine")

    # Index mouvements stock — lot_code (Phase 8)
    await db.mouvements_stock.create_index("lot_code")

    # Index familles clients — Phase 9
    await db.familles_clients.create_index("code", unique=True)

    # Index types tarif — Phase 9
    await db.types_tarif.create_index("code", unique=True)
    await db.types_tarif.create_index("tarif_reference")

    # Index représentants & commissions — Phase 10
    await db.representants.create_index("code", unique=True)
    await db.representants.create_index("nom")
    await db.representants.create_index("table_calcul_code")
    await db.tables_commission.create_index("code", unique=True)
    await db.paiements_commission.create_index("code_representant")
    await db.paiements_commission.create_index([("date_paiement", -1)])
    await db.factures.create_index("code_representant")
    await db.factures.create_index("id_paiement_commission")

    # Index remises en banque — Phase 11
    await db.remises_banque.create_index("numero", unique=True, sparse=True)
    await db.remises_banque.create_index("mode_paiement")
    await db.remises_banque.create_index([("date_remise", -1)])
    await db.encaissements.create_index("id_remise_banque", sparse=True)
    await db.encaissements.create_index("mode_paiement")

    # Index articles tarifs — Phase 13
    await db.articles_tarifs.create_index(
        [("code_article", 1), ("code_tarif", 1)], unique=True, sparse=True
    )

    # Index export comptable — Phase 12
    await db.export_compta.create_index("numero", unique=True, sparse=True)
    await db.export_compta.create_index("type_export")
    await db.export_compta.create_index([("created_at", -1)])
    await db.factures.create_index("transfert_compta", sparse=True)
    await db.encaissements.create_index("transfert_compta", sparse=True)
    await db.remises_banque.create_index("transfert_compta", sparse=True)
    await db.avoirs.create_index("transfert_compta", sparse=True)

    # Index planning & tournées — Phase 14
    await db.chauffeurs.create_index("code", unique=True)
    await db.chauffeurs.create_index("nom")
    await db.vehicules.create_index("immatriculation", unique=True)
    await db.tournees.create_index("numero", unique=True, sparse=True)
    await db.tournees.create_index("chauffeur_code")
    await db.tournees.create_index("statut")
    await db.tournees.create_index("date_tournee")
    await db.tournees.create_index([("date_tournee", 1), ("chauffeur_code", 1)])
    await db.bons_livraison.create_index("tournee_id", sparse=True)

    # Index GRC & Campagnes — Phase 15
    await db.grc_evenements.create_index("client_id")
    await db.grc_evenements.create_index("statut")
    await db.grc_evenements.create_index([("created_at", -1)])
    await db.grc_types_intervention.create_index("libelle")
    await db.grc_utilisateurs.create_index("code", unique=True)
    await db.grc_utilisateurs.create_index("nom_complet")
    await db.grc_alertes.create_index("statut")
    await db.grc_alertes.create_index("priorite")
    await db.grc_alertes.create_index("client_ids")
    await db.grc_alertes.create_index([("date_alerte", 1)])
    await db.grc_publipostages.create_index("statut")
    await db.grc_publipostages.create_index([("created_at", -1)])
    await db.campagnes_mail.create_index("statut")
    await db.campagnes_mail.create_index([("created_at", -1)])
    await db.campagnes_sms.create_index("statut")
    await db.campagnes_sms.create_index([("created_at", -1)])
    await db.grc_fidelite_clients.create_index("client_id", unique=True)
    await db.grc_fidelite_clients.create_index("ca_fidelite")
    await db.grc_fidelite_historique.create_index("client_id")
    await db.grc_fidelite_historique.create_index([("created_at", -1)])
    await db.cartes_cadeaux.create_index("num_carte", unique=True)
    await db.cartes_cadeaux.create_index("code_client", sparse=True)
    await db.cartes_cadeaux.create_index("carte_valide")
    await db.cartes_cadeaux.create_index("soldee")

    # Index documents légaux agri — Phase 16
    await db.drm_declarations.create_index([('annee', -1), ('mois', -1)], unique=True)
    await db.drm_declarations.create_index('cloture')
    await db.dae_documents.create_index('type_doc')
    await db.dae_documents.create_index('statut')
    await db.dae_documents.create_index('num_piece')
    await db.dae_documents.create_index([('created_at', -1)])
    await db.certificats_ab.create_index('type_certification')
    await db.certificats_ab.create_index('client_id')
    await db.certificats_ab.create_index('statut')
    await db.certificats_ab.create_index('num_certificat', sparse=True)

    try:
        yield
    finally:
        client.close()


app = FastAPI(
    title=settings.project_name,
    lifespan=lifespan,
    openapi_url="/api/openapi.json",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

error_tracker.install(app)
analytics.install(app)

# Modules métier — Phases 1-3
app.include_router(clients_router.router)
app.include_router(commandes_router.router)
app.include_router(factures_router.router)

# Modules métier — Phase 4
app.include_router(articles_router.router)
app.include_router(fournisseurs_router.router)
app.include_router(commandes_achat_router.router)
app.include_router(relances_router.router)

# Modules métier — Phase 5
app.include_router(parametres_router.router)
app.include_router(devis_router.router)
app.include_router(statistiques_router.router)
app.include_router(encaissements_router.router)

# Modules métier — Phase 6
app.include_router(bons_livraison_router.router)
app.include_router(stocks_router.router)

# Modules métier — Phase 7
app.include_router(avoirs_router.router)

# Modules métier — Phase 8
app.include_router(lots_router.router)

# Modules métier — Phase 9
app.include_router(familles_clients_router.router)
app.include_router(types_tarif_router.router)

# Modules métier — Phase 10
app.include_router(representants_router.router)
app.include_router(commissions_router.router)

# Modules métier — Phase 11
app.include_router(grand_livre_router.router)
app.include_router(remises_banque_router.router)

# Modules métier — Phase 12
app.include_router(export_compta_router.router)

# Modules métier — Phase 13
app.include_router(imports_router.router)
app.include_router(documents_pdf_router.router)

# Modules métier — Phase 14
app.include_router(planning_router.router)

# Modules métier — Phase 15
app.include_router(grc_router.router)

# Modules métier — Phase 16
app.include_router(documents_legaux_router.router)

# Dashboard KPI
app.include_router(dashboard_router.router)


@app.get("/api/health")
async def health():
    return {"status": "ok", "project": settings.project_name}


@app.get("/api/hello")
async def hello():
    db = app.state.db
    await db.greetings.update_one(
        {"_id": "default"},
        {
            "$inc": {"count": 1},
            "$setOnInsert": {"message": f"hello from {settings.project_name}"},
        },
        upsert=True,
    )
    doc = await db.greetings.find_one({"_id": "default"})
    return {"message": doc["message"], "count": doc["count"]}
