"""
Module Import/Export — Phase 13.
Inspiré de :
  FEN_IMPORTATION_CLIENT.wdw        → POST /api/import/clients
  FEN_IMPORT_ARTICLES.wdw           → POST /api/import/articles
  FEN_IMPORTATION_COMMANDES_EXCEL.wdw → POST /api/import/commandes

Logique WLangage préservée :
  - Import clients CSV : validation famille (FAMILLECLI), mode règlement
    (MODERGMT), représentant (REPRESENTANT), transporteur (TRANSPORTEUR)
    — miroir PL_VALIDE_ECRAN + PL_COPIE_DONNEES_FAMILLE_EN_CREATION
  - Import articles CSV : HLitRecherchePremier(ARTICLE, Code) → création ou
    mise à jour + gestion des tarifs PL_TARIF
  - Import commandes Excel : PL_RECUP_FICHIER → PL_ENREG_ENTETE +
    PL_RECUP_LIGNE (2 formats colonnes : format 1 col 1/6, format 2 col 8/13)
    + pl_trt_Client (recherche/création client par email)
"""
from __future__ import annotations

import csv
import io
import re
from datetime import UTC, datetime
from typing import Optional

from bson import ObjectId
from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile

router = APIRouter(prefix="/api/import", tags=["imports"])


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

def _clean(v) -> str:
    if v is None:
        return ""
    return str(v).strip()


def _float(v, default=0.0) -> float:
    try:
        return float(str(v).replace(",", ".").strip())
    except (ValueError, TypeError):
        return default


def _int(v, default=0) -> int:
    try:
        return int(float(str(v).strip()))
    except (ValueError, TypeError):
        return default


def _detect_separator(text: str) -> str:
    """Détecte le séparateur CSV (;  ou ,)."""
    first = text.split("\n")[0] if "\n" in text else text
    return ";" if first.count(";") >= first.count(",") else ","


async def _next_client_code(db) -> str:
    """Génère un code client auto (CLI-XXXX)."""
    last = await db.clients.find_one(
        {"code": {"$regex": r"^CLI-\d+$"}},
        sort=[("code", -1)],
    )
    seq = 1
    if last:
        try:
            seq = int(last["code"].split("-")[1]) + 1
        except (ValueError, IndexError):
            pass
    return f"CLI-{seq:04d}"


async def _next_commande_ref(db) -> str:
    now = datetime.now(UTC)
    prefix = f"CMD-{now.strftime('%Y%m')}-"
    last = await db.commandes.find_one(
        {"reference": {"$regex": f"^{prefix}"}},
        sort=[("reference", -1)],
    )
    seq = 1
    if last:
        try:
            seq = int(last["reference"].split("-")[-1]) + 1
        except (ValueError, IndexError):
            pass
    return f"{prefix}{seq:04d}"


# ─────────────────────────────────────────────────────────────────────────────
# POST /api/import/clients
# Miroir FEN_IMPORTATION_CLIENT.wdw
# ─────────────────────────────────────────────────────────────────────────────

@router.post("/clients")
async def import_clients(
    request: Request,
    fichier: UploadFile = File(..., description="Fichier CSV clients (séparateur ; ou ,)"),
    famille_defaut: str = Form(default=""),
    mode_reglement_defaut: str = Form(default=""),
    representant_defaut: str = Form(default=""),
    transporteur_defaut: str = Form(default=""),
    ignorer_doublons: bool = Form(default=True),
):
    """
    Import de clients depuis un fichier CSV.
    Miroir de PL_VALIDE_ECRAN + PL_COPIE_DONNEES_FAMILLE_EN_CREATION.

    Colonnes CSV attendues (ordre flexible via en-tête) :
      code, nom, prenom, adresse, adresse_suite, code_postal, ville, pays,
      email, telephone, portable, telecopie, siret, tva_intracommunautaire,
      famille, mode_reglement, representant, transporteur, tarif,
      remise_accordee, encours_autorise, note

    Validation :
      - Si famille présente → vérifie dans familles_clients (PL_COPIE_DONNEES_FAMILLE_EN_CREATION)
      - Si mode_reglement → vérifie dans modes_reglement (PL_VERIF_MODE_REGLEMENT)
      - Email déjà présent → doublon (selon ignorer_doublons)
    """
    db = request.app.state.db
    content = await fichier.read()

    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = content.decode("latin-1", errors="replace")

    sep = _detect_separator(text)
    reader = csv.DictReader(io.StringIO(text), delimiter=sep)

    # Normaliser les noms de colonnes (minuscules, sans espaces)
    def _norm(k: str) -> str:
        return k.lower().strip().replace(" ", "_").replace("é", "e").replace("è", "e")

    nb_crees = 0
    nb_ignores = 0
    nb_maj = 0
    erreurs: list = []
    now = datetime.now(UTC).isoformat()

    for i, row in enumerate(reader, start=2):  # ligne 1 = en-tête
        row_n = {_norm(k): _clean(v) for k, v in row.items() if k}

        nom = row_n.get("nom", "") or row_n.get("nom_client", "")
        if not nom:
            erreurs.append({"ligne": i, "message": "Nom obligatoire manquant"})
            continue

        email = row_n.get("email", "")
        code  = row_n.get("code", "")

        # Famille : si fournie dans le CSV, la valide ; sinon utilise le défaut
        famille_code = row_n.get("famille", "") or famille_defaut

        # Validation famille (miroir HLitRecherchePremier(FAMILLECLI, Code, Famille))
        if famille_code:
            fam = await db.familles_clients.find_one({"code": famille_code})
            if not fam:
                erreurs.append({"ligne": i, "message": f"Famille '{famille_code}' introuvable"})
                continue

        # Validation mode règlement (miroir PL_VERIF_MODE_REGLEMENT)
        mr = row_n.get("mode_reglement", "") or mode_reglement_defaut
        if mr:
            mr_doc = await db.modes_reglement.find_one({"code": mr})
            if not mr_doc:
                # Ne bloque pas, avertissement seulement (même comportement WLangage)
                erreurs.append({"ligne": i, "message": f"Mode règlement '{mr}' introuvable — ignoré", "avertissement": True})
                mr = ""

        # Détection doublon par email puis par code
        existing = None
        if email:
            existing = await db.clients.find_one({"email": email})
        if not existing and code:
            existing = await db.clients.find_one({"code": code})

        if existing and ignorer_doublons:
            nb_ignores += 1
            continue

        client_doc = {
            "nom":                    nom,
            "civilite":               row_n.get("civilite", ""),
            "adresse":                row_n.get("adresse", ""),
            "adresse_suite":          row_n.get("adresse_suite", ""),
            "code_postal":            row_n.get("code_postal", ""),
            "ville":                  row_n.get("ville", ""),
            "pays":                   row_n.get("pays", "France"),
            "email":                  email,
            "portable":               row_n.get("portable", ""),
            "telecopie":              row_n.get("telecopie", ""),
            "site_internet":          row_n.get("site_internet", ""),
            "siret":                  row_n.get("siret", ""),
            "tva_intracommunautaire": row_n.get("tva_intracommunautaire", ""),
            "iban":                   row_n.get("iban", ""),
            "code_famille":           famille_code,
            "mode_reglement":         mr,
            "representant":           row_n.get("representant", "") or representant_defaut,
            "transporteur":           row_n.get("transporteur", "") or transporteur_defaut,
            "code_tarif":             row_n.get("tarif", "") or row_n.get("code_tarif", ""),
            "remise_accordee":        _float(row_n.get("remise_accordee", 0)),
            "encours_autorise":       _float(row_n.get("encours_autorise", 0)),
            "note":                   row_n.get("note", ""),
            "observation":            row_n.get("observation", ""),
            "solde":                  0.0,
            "relance":                True,
            "releve_facture":         False,
            "remise_sur_ligne":       False,
            "un_bl_par_commande":     False,
            "une_facture_par_bl":     False,
            "adresse_livraison_differente": False,
            "adresse_livraison":      None,
            "alerte":                 "",
            "updated_at":             now,
        }

        if existing:
            # Mise à jour (MàJ)
            await db.clients.update_one(
                {"_id": existing["_id"]},
                {"$set": client_doc},
            )
            nb_maj += 1
        else:
            client_doc["created_at"] = now
            if not code:
                code = await _next_client_code(db)
            client_doc["code"] = code
            await db.clients.insert_one(client_doc)
            nb_crees += 1

    return {
        "nb_crees":   nb_crees,
        "nb_maj":     nb_maj,
        "nb_ignores": nb_ignores,
        "nb_erreurs": len([e for e in erreurs if not e.get("avertissement")]),
        "erreurs":    erreurs,
    }


# ─────────────────────────────────────────────────────────────────────────────
# POST /api/import/articles
# Miroir FEN_IMPORT_ARTICLES.wdw
# ─────────────────────────────────────────────────────────────────────────────

@router.post("/articles")
async def import_articles(
    request: Request,
    fichier: UploadFile = File(..., description="Fichier CSV articles"),
    ignorer_doublons: bool = Form(default=False),
):
    """
    Import d'articles depuis un fichier CSV.
    Miroir de PL_TARIF + HLitRecherchePremier(ARTICLE, Code, sCode).

    Colonnes CSV attendues :
      code*, libelle*, code_barres, type, code_tva_vente, compte_vente,
      descriptif, code_conditionnement, zone1,
      tarif_<CODE> (ex: tarif_TF1=12.50) pour chaque grille tarifaire

    Validation :
      - code est obligatoire
      - Si code existe → mise à jour (sauf ignorer_doublons=True)
    """
    db = request.app.state.db
    content = await fichier.read()
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = content.decode("latin-1", errors="replace")

    sep = _detect_separator(text)
    reader = csv.DictReader(io.StringIO(text), delimiter=sep)

    def _norm(k: str) -> str:
        return k.lower().strip().replace(" ", "_").replace("é", "e").replace("è", "e")

    nb_crees   = 0
    nb_maj     = 0
    nb_ignores = 0
    erreurs: list = []
    now = datetime.now(UTC).isoformat()

    for i, row in enumerate(reader, start=2):
        row_n = {_norm(k): _clean(v) for k, v in row.items() if k}

        code = row_n.get("code", "")
        if not code:
            erreurs.append({"ligne": i, "message": "Code article obligatoire manquant"})
            continue

        libelle = row_n.get("libelle", "") or row_n.get("designation", "")
        if not libelle:
            erreurs.append({"ligne": i, "message": f"Libellé manquant pour le code {code}"})
            continue

        # Miroir HLitRecherchePremier(ARTICLE, Code, sCode, hLimiteParcours)
        existing = await db.articles.find_one({"code": code})

        if existing and ignorer_doublons:
            nb_ignores += 1
            continue

        # Tarifs PL_TARIF — colonnes tarif_<CODE>
        tarifs: list = []
        for col, val in row_n.items():
            if col.startswith("tarif_") and val:
                code_tarif = col[6:]  # retirer "tarif_"
                tarifs.append({
                    "code_tarif": code_tarif.upper(),
                    "montant":    _float(val),
                    "type_tarification": "fixe",
                })

        taux_tva = _float(row_n.get("taux_tva", 0) or row_n.get("tva", 20))

        article_doc = {
            "code":                   code,
            "designation":            libelle,
            "code_barres":            row_n.get("code_barres", ""),
            "type":                   row_n.get("type", "article"),
            "code_tva_vente":         row_n.get("code_tva_vente", ""),
            "taux_tva":               taux_tva,
            "compte_vente":           row_n.get("compte_vente", row_n.get("cpte_vente", "")),
            "descriptif":             row_n.get("descriptif", ""),
            "code_conditionnement":   row_n.get("code_conditionnement", ""),
            "zone1":                  row_n.get("zone1", ""),
            "prix_unitaire_ht":       _float(row_n.get("prix_unitaire_ht", 0) or row_n.get("pu_ht", 0)),
            "famille_code":           row_n.get("famille_code", row_n.get("famille", "")),
            "actif":                  True,
            "stock_actuel":           _float(row_n.get("stock_actuel", 0)),
            "tarifs":                 tarifs,
            "updated_at":             now,
        }

        if existing:
            await db.articles.update_one(
                {"_id": existing["_id"]},
                {"$set": article_doc},
            )
            # Mise à jour des tarifs (PL_TARIF)
            for t in tarifs:
                await db.articles_tarifs.update_one(
                    {"code_article": code, "code_tarif": t["code_tarif"]},
                    {"$set": {**t, "code_article": code}},
                    upsert=True,
                )
            nb_maj += 1
        else:
            article_doc["created_at"] = now
            await db.articles.insert_one(article_doc)
            for t in tarifs:
                await db.articles_tarifs.insert_one({**t, "code_article": code})
            nb_crees += 1

    return {
        "nb_crees":   nb_crees,
        "nb_maj":     nb_maj,
        "nb_ignores": nb_ignores,
        "nb_erreurs": len(erreurs),
        "erreurs":    erreurs,
    }


# ─────────────────────────────────────────────────────────────────────────────
# POST /api/import/commandes
# Miroir FEN_IMPORTATION_COMMANDES_EXCEL.wdw
# ─────────────────────────────────────────────────────────────────────────────

@router.post("/commandes")
async def import_commandes_excel(
    request: Request,
    fichier: UploadFile = File(..., description="Fichier Excel (.xlsx) ou CSV commandes"),
    format_colonnes: int = Form(default=1, description="1 = col.article:1/qté:6 | 2 = col.article:8/qté:13"),
    code_vendeur: str = Form(default=""),
):
    """
    Import de commandes depuis un fichier Excel (ou CSV).
    Miroir de PL_RECUP_FICHIER → PL_ENREG_ENTETE + PL_RECUP_LIGNE + pl_trt_Client.

    Format Excel (deux variantes — miroir WLangage) :
      Format 1 : col.1=code_article, col.6=quantite
      Format 2 : col.8=code_article, col.13=quantite

    Données client : lues sur lignes 13-20, colonne 4 (email, nom, adresse…).
    Si client non trouvé par email → création avec famille "PART" (particulier).
    """
    db  = request.app.state.db
    content = await fichier.read()

    # Colonnes selon format (miroir WLangage : nNumColonneCodeArticle / nNumColonneQteArticle)
    if format_colonnes == 2:
        col_article = 8
        col_qte     = 13
    else:
        col_article = 1
        col_qte     = 6

    rows: list[list] = []
    fname = (fichier.filename or "").lower()

    if fname.endswith(".xlsx") or fname.endswith(".xls"):
        # Lecture Excel avec openpyxl
        try:
            import openpyxl  # noqa: PLC0415
            wb = openpyxl.load_workbook(io.BytesIO(content), data_only=True)
            ws = wb.active
            for row in ws.iter_rows(values_only=True):
                rows.append(list(row))
        except Exception as exc:
            raise HTTPException(400, f"Erreur lecture Excel : {exc}") from exc
    else:
        # Fallback CSV
        try:
            text = content.decode("utf-8-sig")
        except UnicodeDecodeError:
            text = content.decode("latin-1", errors="replace")
        sep = _detect_separator(text)
        for row in csv.reader(io.StringIO(text), delimiter=sep):
            rows.append(row)

    if not rows:
        raise HTTPException(400, "Fichier vide ou illisible")

    def _cell(row: list, col_1based: int):
        idx = col_1based - 1
        return row[idx] if idx < len(row) else None

    # ── pl_trt_Client : lignes 13-20 col.4 (email obligatoire sur ligne 19) ──
    # Index 0-based : ligne 13 = index 12
    def _client_row(n_1based: int) -> list:
        idx = n_1based - 1
        return rows[idx] if idx < len(rows) else []

    email_client = _clean(_cell(_client_row(19), 4))
    if not email_client:
        raise HTTPException(
            400,
            "Adresse mail vide sur le fichier Excel, veuillez la renseigner."
            " (ligne 19, colonne 4)"
        )

    # Recherche client par email (miroir HLitRecherchePremier(CLIENT, AdresseEmail))
    client = await db.clients.find_one({"email": email_client})
    client_cree = False

    if not client:
        # Création client avec famille "PART" (particulier) — miroir pl_trt_Client
        nom_cl    = _clean(_cell(_client_row(13), 4))
        prenom_cl = _clean(_cell(_client_row(14), 4))
        adresse   = _clean(_cell(_client_row(15), 4))
        adr_suite = _clean(_cell(_client_row(16), 4))
        cp        = _clean(_cell(_client_row(17), 4))
        ville_cl  = _clean(_cell(_client_row(18), 4))

        now = datetime.now(UTC).isoformat()
        code_cl = await _next_client_code(db)
        client_doc = {
            "code":         code_cl,
            "nom":          nom_cl or email_client,
            "civilite":     "",
            "adresse":      adresse,
            "adresse_suite": adr_suite,
            "code_postal":  cp,
            "ville":        ville_cl,
            "pays":         "France",
            "email":        email_client,
            "portable":     "",
            "telecopie":    "",
            "site_internet": "",
            "siret":        "",
            "code_famille": "PART",
            "mode_reglement": "",
            "representant": code_vendeur,
            "transporteur": "",
            "code_tarif":   "",
            "remise_accordee": 0.0,
            "encours_autorise": 0.0,
            "note":         f"Créé automatiquement à l'import ({prenom_cl})",
            "solde":        0.0,
            "relance":      True,
            "releve_facture": False,
            "remise_sur_ligne": False,
            "un_bl_par_commande": False,
            "une_facture_par_bl": False,
            "adresse_livraison_differente": False,
            "adresse_livraison": None,
            "alerte":       "",
            "created_at":   now,
            "updated_at":   now,
        }
        res = await db.clients.insert_one(client_doc)
        client = await db.clients.find_one({"_id": res.inserted_id})
        client_cree = True

    client_id  = str(client["_id"])
    client_nom = client.get("nom", "")

    # ── PL_RECUP_LIGNE : lecture des lignes articles ───────────────────────
    # On commence après la zone client (ligne 21+) jusqu'à fin du fichier
    lignes_commande: list = []
    erreurs_lignes: list = []

    for i, row in enumerate(rows[20:], start=21):  # ligne 21+ = données articles
        code_art_raw = _clean(_cell(row, col_article))
        if not code_art_raw:
            continue  # ligne vide

        # Recherche article (miroir HLitRecherchePremier(ARTICLE, Code, sCodeArticle))
        article = await db.articles.find_one({"code": code_art_raw})
        if not article:
            erreurs_lignes.append({
                "ligne": i,
                "message": f"Article '{code_art_raw}' introuvable — ligne ignorée",
            })
            continue

        qte_raw = _clean(_cell(row, col_qte))
        qte     = _float(qte_raw, 0.0)
        if qte <= 0:
            continue

        # Tarif client (miroir requête ARTICLE_TYPETARIF)
        code_tarif = client.get("code_tarif", "")
        prix_ht    = float(article.get("prix_unitaire_ht", 0))
        if code_tarif:
            tarif_doc = await db.articles_tarifs.find_one(
                {"code_article": code_art_raw, "code_tarif": code_tarif}
            )
            if tarif_doc:
                prix_ht = float(tarif_doc.get("montant", prix_ht))

        taux_tva  = float(article.get("taux_tva", 20))
        mt_ht     = round(prix_ht * qte, 2)
        mt_tva    = round(mt_ht * taux_tva / 100, 2)
        mt_ttc    = round(mt_ht + mt_tva, 2)

        lignes_commande.append({
            "reference":        code_art_raw,
            "designation":      article.get("designation", ""),
            "quantite":         qte,
            "prix_unitaire_ht": prix_ht,
            "remise_pct":       0.0,
            "taux_tva":         taux_tva,
            "unite":            article.get("code_conditionnement", ""),
            "montant_ht":       mt_ht,
            "montant_tva":      mt_tva,
            "montant_ttc":      mt_ttc,
        })

    if not lignes_commande:
        raise HTTPException(
            400,
            "Aucune ligne article valide trouvée. "
            "Vérifiez le format du fichier et les codes articles."
        )

    total_ht  = round(sum(lg["montant_ht"]  for lg in lignes_commande), 2)
    total_tva = round(sum(lg["montant_tva"] for lg in lignes_commande), 2)
    total_ttc = round(sum(lg["montant_ttc"] for lg in lignes_commande), 2)

    # ── PL_ENREG_INSTANCE : création de la commande ───────────────────────
    reference = await _next_commande_ref(db)
    now = datetime.now(UTC).isoformat()

    commande_doc = {
        "reference":            reference,
        "client_id":            client_id,
        "client_nom":           client_nom,
        "date_commande":        now[:10],
        "date_livraison_prevue": None,
        "statut":               "confirmee",
        "lignes":               lignes_commande,
        "total_ht":             total_ht,
        "total_tva":            total_tva,
        "total_ttc":            total_ttc,
        "mode_reglement":       client.get("mode_reglement", ""),
        "transporteur":         client.get("transporteur", ""),
        "note":                 f"Importé depuis {fichier.filename}",
        "adresse_livraison_differente": False,
        "adresse_livraison":    None,
        "import_excel":         True,
        "created_at":           now,
        "updated_at":           now,
    }

    res = await db.commandes.insert_one(commande_doc)

    return {
        "commande_id":    str(res.inserted_id),
        "reference":      reference,
        "client_id":      client_id,
        "client_nom":     client_nom,
        "client_cree":    client_cree,
        "nb_lignes":      len(lignes_commande),
        "total_ttc":      total_ttc,
        "erreurs_lignes": erreurs_lignes,
    }


# ─────────────────────────────────────────────────────────────────────────────
# GET /api/import/modeles — téléchargement des modèles CSV vierges
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/modeles/{type_import}")
async def get_modele_csv(type_import: str):
    """
    Retourne un modèle CSV vierge pour faciliter la préparation des fichiers.
    type_import : clients | articles | commandes
    """
    from fastapi.responses import StreamingResponse  # noqa: PLC0415

    modeles = {
        "clients": (
            "code;nom;civilite;adresse;adresse_suite;code_postal;ville;pays;"
            "email;portable;telecopie;siret;tva_intracommunautaire;famille;"
            "mode_reglement;representant;transporteur;tarif;remise_accordee;"
            "encours_autorise;note\n"
            "CLI-0001;Dupont SA;;12 rue de la Paix;;75001;Paris;France;"
            "contact@dupont.fr;0600000000;;12345678901234;;GRAND;"
            "CB;REP01;TRP01;TF1;5.0;10000;Client prioritaire\n"
        ),
        "articles": (
            "code;libelle;code_barres;type;code_tva_vente;taux_tva;"
            "compte_vente;descriptif;code_conditionnement;zone1;"
            "prix_unitaire_ht;famille_code;tarif_TF1;tarif_TF2\n"
            "ART001;Article exemple;;article;;20.0;706000;"
            "Description de l'article;KG;;15.50;FAM1;15.50;14.00\n"
        ),
        "commandes": (
            "# Format CSV commandes — colonnes dépendent du format choisi\n"
            "# Format 1 : colonne 1=code_article, colonne 6=quantite\n"
            "# Format 2 : colonne 8=code_article, colonne 13=quantite\n"
            "# Données client sur les lignes 13-20 (colonne 4) :\n"
            "#   Ligne 13 : Nom | Ligne 14 : Prénom | Ligne 15 : Adresse\n"
            "#   Ligne 16 : Adresse suite | Ligne 17 : CP | Ligne 18 : Ville\n"
            "#   Ligne 19 : Email (obligatoire) | Ligne 20 : Téléphone\n"
            "# À partir de la ligne 21 : lignes de commande\n"
        ),
    }

    if type_import not in modeles:
        raise HTTPException(404, f"Modèle '{type_import}' inconnu (clients|articles|commandes)")

    contenu = modeles[type_import]
    return StreamingResponse(
        iter([contenu]),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="modele_{type_import}.csv"',
        },
    )
