"""Route /api/dashboard/kpi — agrégation des données pour le panneau droit du dashboard."""
from datetime import datetime, timedelta
from fastapi import APIRouter, Request

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])

JOURS_LABELS = ["l", "m", "m", "j", "v", "s", "d"]
MOIS_LABELS = ["j", "f", "m", "a", "m", "j", "j", "a", "s", "o", "n", "d"]

# Actualités statiques (pourraient venir d'une collection DB)
ACTUALITES_STATIQUES = [
    {
        "date": "29/04/2026",
        "titre": "Alerte – appels frauduleux",
        "texte": (
            "Des tentatives d'escroquerie par téléphone usurpant l'identité de Cerfrance "
            "ont été signalées dans le cadre de la facturation électronique."
        ),
        "bullets": [
            {"icon": "warning", "text": "Ces appels ne proviennent pas de Cerfrance Maine-et-Loire."},
            {
                "icon": "point",
                "text": (
                    "Soyez vigilants : ne communiquez aucune information "
                    "et contactez votre interlocuteur habituel."
                ),
            },
        ],
    },
    {
        "date": "15/03/2026",
        "titre": "Mise à jour 3.27 disponible",
        "texte": "La version 3.27.7.6 apporte des corrections sur la gestion des lots et l'export comptable.",
        "bullets": [],
    },
]


@router.get("/kpi")
async def dashboard_kpi(request: Request):
    db = request.app.state.db

    # ── 1. Dernier client (dernière facture émise) ──────────────────────────
    last_fac = await db.factures.find_one({}, sort=[("date_emission", -1)])
    dernier_client = None
    if last_fac:
        dernier_client = {
            "nom": last_fac.get("client_nom", "—"),
            "montant": round(last_fac.get("total_ttc", 0), 2),
            "date": last_fac.get("date_emission", ""),
        }

    # ── 2. CA par mois (12 derniers mois) — deux séries ────────────────────
    pipeline_ca = [
        {"$match": {"statut": {"$in": ["emise", "partiellement_payee", "payee"]}}},
        {
            "$group": {
                "_id": {"$substr": ["$date_emission", 0, 7]},
                "ca_emis": {"$sum": "$total_ttc"},
                "ca_encaisse": {"$sum": "$montant_paye"},
            }
        },
        {"$sort": {"_id": 1}},
        {"$limit": 12},
    ]
    ca_raw = await db.factures.aggregate(pipeline_ca).to_list(None)
    ca_par_mois = []
    for item in ca_raw:
        try:
            month_idx = int(item["_id"].split("-")[1]) - 1
            label = MOIS_LABELS[month_idx]
        except Exception:
            label = item["_id"][-2:]
        ca_par_mois.append(
            {
                "mois": label,
                "ca_emis": round(item.get("ca_emis", 0), 2),
                "ca_encaisse": round(item.get("ca_encaisse", 0), 2),
            }
        )

    # ── 3. Passages par jour de semaine (commandes, tous temps) ───────────
    commandes_all = await db.commandes.find({}, {"date_commande": 1}).to_list(5000)
    dow_count = [0] * 7  # 0=lundi … 6=dimanche
    for cmd in commandes_all:
        date_str = cmd.get("date_commande", "")
        if date_str and len(date_str) >= 10:
            try:
                dt = datetime.strptime(date_str[:10], "%Y-%m-%d")
                dow_count[dt.weekday()] += 1
            except Exception:
                pass
    passages_par_jour = [
        {"jour": JOURS_LABELS[i], "nb": dow_count[i]} for i in range(7)
    ]

    # ── 4. Panier moyen (avg total_ttc commandes confirmées) ───────────────
    pipeline_panier = [
        {"$match": {"statut": {"$in": ["confirmee", "bl", "facturee"]}}},
        {
            "$group": {
                "_id": None,
                "moy": {"$avg": "$total_ttc"},
                "last_date": {"$max": "$date_commande"},
            }
        },
    ]
    panier_raw = await db.commandes.aggregate(pipeline_panier).to_list(1)
    if panier_raw:
        last_date_str = panier_raw[0].get("last_date", "")
        try:
            JOURS_FR = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
            MOIS_FR = [
                "janvier", "février", "mars", "avril", "mai", "juin",
                "juillet", "août", "septembre", "octobre", "novembre", "décembre",
            ]
            dt = datetime.strptime(last_date_str[:10], "%Y-%m-%d")
            date_label = f"Chiffre du {JOURS_FR[dt.weekday()]} {dt.day} {MOIS_FR[dt.month - 1]}"
        except Exception:
            date_label = last_date_str
        panier_moyen = {
            "montant": round(panier_raw[0].get("moy", 0), 2),
            "date_label": date_label,
        }
    else:
        panier_moyen = {"montant": 0.0, "date_label": "Aucune donnée"}

    # ── 5. Top 10 ventes (articles les plus vendus en qté) ─────────────────
    pipeline_top = [
        {"$match": {"statut": {"$ne": "annulee"}}},
        {"$unwind": "$lignes"},
        {
            "$group": {
                "_id": "$lignes.article_code",
                "libelle": {"$first": "$lignes.article_libelle"},
                "qte": {"$sum": "$lignes.quantite"},
                "ca": {"$sum": "$lignes.total_ht"},
            }
        },
        {"$sort": {"qte": -1}},
        {"$limit": 10},
    ]
    top10_raw = await db.commandes.aggregate(pipeline_top).to_list(None)
    top10 = [
        {
            "code": item.get("_id", ""),
            "libelle": item.get("libelle", "—"),
            "qte": item.get("qte", 0),
            "ca": round(item.get("ca", 0), 2),
        }
        for item in top10_raw
    ]

    return {
        "dernier_client": dernier_client,
        "ca_par_mois": ca_par_mois,
        "passages_par_jour": passages_par_jour,
        "panier_moyen": panier_moyen,
        "top10": top10,
        "actualites": ACTUALITES_STATIQUES,
    }
