from datetime import UTC, date, datetime, timedelta
from fastapi import APIRouter, Request, Query

router = APIRouter(prefix="/api/stats", tags=["statistiques"])


# ─── CA mensuel N / N-1 / N-2 ────────────────────────────────────────────────

@router.get("/ca-mensuel")
async def ca_mensuel(request: Request):
    db = request.app.state.db
    annee_n = datetime.now(UTC).year

    filtre = {
        "statut": {"$ne": "annulee"},
        "date_emission": {"$gte": f"{annee_n - 2}-01-01"},
    }

    buckets: dict = {
        str(annee_n):     {},
        str(annee_n - 1): {},
        str(annee_n - 2): {},
    }

    async for doc in db.factures.find(filtre, {"date_emission": 1, "total_ht": 1}):
        date_str = doc.get("date_emission", "")
        if not date_str:
            continue
        try:
            d = date.fromisoformat(str(date_str)[:10])
        except ValueError:
            continue
        bucket = buckets.get(str(d.year))
        if bucket is None:
            continue
        bucket[d.month] = bucket.get(d.month, 0.0) + (doc.get("total_ht") or 0)

    labels = ["Jan", "Fév", "Mar", "Avr", "Mai", "Jun",
              "Jul", "Aoû", "Sep", "Oct", "Nov", "Déc"]
    mois_data = [
        {
            "mois":  m,
            "label": labels[m - 1],
            "n":     round(buckets[str(annee_n)].get(m, 0),     2),
            "n1":    round(buckets[str(annee_n - 1)].get(m, 0), 2),
            "n2":    round(buckets[str(annee_n - 2)].get(m, 0), 2),
        }
        for m in range(1, 13)
    ]

    return {
        "annee_n":  annee_n,
        "annee_n1": annee_n - 1,
        "annee_n2": annee_n - 2,
        "mois":     mois_data,
        "total_n":  round(sum(buckets[str(annee_n)].values()),     2),
        "total_n1": round(sum(buckets[str(annee_n - 1)].values()), 2),
        "total_n2": round(sum(buckets[str(annee_n - 2)].values()), 2),
    }


# ─── Top articles ─────────────────────────────────────────────────────────────

@router.get("/top-articles")
async def top_articles(
    request: Request,
    limit: int = Query(default=15, ge=1, le=100),
    mois:  int = Query(default=12, ge=1, le=60),
):
    db = request.app.state.db
    cutoff = (datetime.now(UTC) - timedelta(days=mois * 30)).strftime("%Y-%m-%d")
    filtre = {"statut": {"$ne": "annulee"}, "date_emission": {"$gte": cutoff}}

    articles: dict = {}
    async for doc in db.factures.find(filtre, {"lignes": 1}):
        for lg in doc.get("lignes", []):
            ref   = (lg.get("reference") or "").strip()
            desig = (lg.get("designation") or "").strip()
            key   = ref or desig[:60]
            if not key:
                continue
            if key not in articles:
                articles[key] = {
                    "reference":   ref,
                    "designation": desig,
                    "ca_ht":    0.0,
                    "quantite":  0.0,
                    "nb_lignes": 0,
                }
            articles[key]["ca_ht"]    += lg.get("montant_ht", 0) or 0
            articles[key]["quantite"] += lg.get("quantite", 0)   or 0
            articles[key]["nb_lignes"] += 1

    top = sorted(articles.values(), key=lambda x: x["ca_ht"], reverse=True)[:limit]
    for a in top:
        a["ca_ht"]    = round(a["ca_ht"],   2)
        a["quantite"] = round(a["quantite"], 2)
    return top


# ─── Top clients ──────────────────────────────────────────────────────────────

@router.get("/top-clients")
async def top_clients(
    request: Request,
    limit: int = Query(default=15, ge=1, le=100),
    mois:  int = Query(default=12, ge=1, le=60),
):
    db = request.app.state.db
    cutoff = (datetime.now(UTC) - timedelta(days=mois * 30)).strftime("%Y-%m-%d")
    filtre = {"statut": {"$ne": "annulee"}, "date_emission": {"$gte": cutoff}}

    clients: dict = {}
    async for doc in db.factures.find(
        filtre, {"client_id": 1, "client_nom": 1, "total_ht": 1, "total_ttc": 1}
    ):
        cid = doc.get("client_id") or doc.get("client_nom", "")
        if not cid:
            continue
        if cid not in clients:
            clients[cid] = {
                "client_id":  doc.get("client_id", ""),
                "client_nom": doc.get("client_nom", ""),
                "ca_ht":       0.0,
                "ca_ttc":      0.0,
                "nb_factures": 0,
            }
        clients[cid]["ca_ht"]      += doc.get("total_ht",  0) or 0
        clients[cid]["ca_ttc"]     += doc.get("total_ttc", 0) or 0
        clients[cid]["nb_factures"] += 1

    top = sorted(clients.values(), key=lambda x: x["ca_ttc"], reverse=True)[:limit]
    for c in top:
        c["ca_ht"]        = round(c["ca_ht"],  2)
        c["ca_ttc"]       = round(c["ca_ttc"], 2)
        c["panier_moyen"] = round(c["ca_ttc"] / c["nb_factures"], 2) if c["nb_factures"] > 0 else 0
    return top


# ─── Mouvements de stock ──────────────────────────────────────────────────────

@router.get("/stock-mouvements")
async def stock_mouvements(
    request: Request,
    article: str = Query(default=""),
    limit:   int = Query(default=100, ge=1, le=500),
):
    db = request.app.state.db
    mouvements = []

    q = article.strip().lower()

    if q:
        # Sorties : commandes vente expédiées / facturées
        async for doc in db.commandes.find(
            {"statut": {"$in": ["bl", "livree", "facturee"]}},
            {"reference": 1, "date_commande": 1, "client_nom": 1, "lignes": 1},
        ):
            for lg in doc.get("lignes", []):
                ref   = (lg.get("reference")   or "").lower()
                desig = (lg.get("designation") or "").lower()
                if q in ref or q in desig:
                    mouvements.append({
                        "date":          doc.get("date_commande", ""),
                        "sens":          "sortie",
                        "type":          "Sortie",
                        "type_doc":      "Commande vente",
                        "reference_doc": doc.get("reference", ""),
                        "designation":   lg.get("designation", ""),
                        "article_ref":   lg.get("reference", ""),
                        "quantite":      lg.get("quantite", 0),
                        "unite":         lg.get("unite", "U"),
                        "tiers":         doc.get("client_nom", ""),
                    })

        # Entrées : commandes achat réceptionnées
        async for doc in db.commandes_achat.find(
            {"statut": {"$in": ["receptionnee", "partiel", "livree"]}},
            {"reference": 1, "date_commande": 1, "fournisseur_nom": 1, "lignes": 1},
        ):
            for lg in doc.get("lignes", []):
                ref   = (lg.get("reference") or lg.get("article_reference") or "").lower()
                desig = (lg.get("designation") or "").lower()
                if q in ref or q in desig:
                    mouvements.append({
                        "date":          doc.get("date_commande", ""),
                        "sens":          "entree",
                        "type":          "Entrée",
                        "type_doc":      "Commande achat",
                        "reference_doc": doc.get("reference", ""),
                        "designation":   lg.get("designation", ""),
                        "article_ref":   lg.get("reference") or lg.get("article_reference", ""),
                        "quantite":      lg.get("quantite", 0),
                        "unite":         lg.get("unite", "U"),
                        "tiers":         doc.get("fournisseur_nom", ""),
                    })

    mouvements.sort(key=lambda x: x.get("date", ""), reverse=True)

    # Liste articles actifs pour l'autocomplete
    article_refs = []
    async for doc in db.articles.find(
        {"actif": {"$ne": False}}, {"code": 1, "designation": 1}
    ).limit(300):
        code  = doc.get("code", "")
        desig = doc.get("designation", "")
        if code:
            article_refs.append({"code": code, "designation": desig})

    article_refs.sort(key=lambda x: x["code"])

    return {
        "mouvements": mouvements[:limit],
        "total":      len(mouvements),
        "articles":   article_refs[:100],
    }
