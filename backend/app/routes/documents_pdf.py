"""
Module Documents PDF — Phase 13.
Miroir de FEN_LISTE_DES_DOCUMENTS_PDF.wdw.

Logique WLangage préservée :
  - PL_REMPLIT_TABLE : liste les fichiers du répertoire gsG_REPERTOIRE_PDF
  - LanceAppliAssociée : miroir → route /download (StreamingResponse)
  - BT_SUPPRIMER : suppression avec confirmation (fSupprimeFichier)
  - COL_Code_du_Dossier, COL_Date, COL_NomFic, COL_PourTri

Variable globale gsG_REPERTOIRE_PDF → variable d'environnement PDF_DIRECTORY.
Si PDF_DIRECTORY absent, stockage dans /tmp/gescom_pdf (dev).
"""
from __future__ import annotations

import os
import re
from datetime import UTC, datetime
from pathlib import Path

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, StreamingResponse

router = APIRouter(prefix="/api/documents", tags=["documents_pdf"])

# ─── Répertoire de stockage (miroir gsG_REPERTOIRE_PDF) ──────────────────────
def _pdf_dir() -> Path:
    d = Path(os.environ.get("PDF_DIRECTORY", "/tmp/gescom_pdf"))
    d.mkdir(parents=True, exist_ok=True)
    return d


def _safe_name(nom: str) -> str:
    """Sanitize un nom de fichier (évite path traversal)."""
    return re.sub(r"[^a-zA-Z0-9_.\-àâäéèêëîïôùûüç ]", "_", nom)


def _parse_code_dossier(nom_fic: str) -> str:
    """
    Extrait le code dossier depuis le nom du fichier.
    Exemple : "F2024-0001_20240115.pdf" → "F2024-0001"
    Miroir de COL_Code_du_Dossier (WLangage extrait la partie avant le premier _).
    """
    stem = Path(nom_fic).stem
    if "_" in stem:
        return stem.split("_")[0]
    return stem


# ─────────────────────────────────────────────────────────────────────────────
# GET /api/documents/pdf
# Miroir PL_REMPLIT_TABLE (FEN_LISTE_DES_DOCUMENTS_PDF.wdw)
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/pdf")
async def list_pdfs(
    q: str = "",
    code_dossier: str = "",
    skip: int = 0,
    limit: int = 100,
):
    """
    Liste les documents PDF archivés.
    Miroir de PL_REMPLIT_TABLE qui parcourt gsG_REPERTOIRE_PDF.

    Colonnes TABLE_ListeDossier :
      COL_Code_du_Dossier, COL_Date, COL_NomFic, COL_PourTri
    """
    pdf_dir = _pdf_dir()

    if not pdf_dir.exists():
        raise HTTPException(404, f"Le répertoire {pdf_dir} n'existe pas.")

    items = []
    for f in sorted(pdf_dir.iterdir(), key=lambda x: x.stat().st_mtime, reverse=True):
        if not f.is_file():
            continue
        if not f.name.lower().endswith(".pdf"):
            continue

        code = _parse_code_dossier(f.name)
        mtime = datetime.fromtimestamp(f.stat().st_mtime, tz=UTC)

        # Filtres
        if q and q.lower() not in f.name.lower():
            continue
        if code_dossier and code_dossier.lower() not in code.lower():
            continue

        items.append({
            "nom_fic":        f.name,           # COL_NomFic
            "code_dossier":   code,             # COL_Code_du_Dossier
            "date":           mtime.date().isoformat(),  # COL_Date
            "date_tri":       mtime.isoformat(),         # COL_PourTri
            "taille_ko":      round(f.stat().st_size / 1024, 1),
            "url_download":   f"/api/documents/pdf/{f.name}/download",
        })

    total = len(items)
    return {
        "total": total,
        "items": items[skip: skip + limit],
    }


# ─────────────────────────────────────────────────────────────────────────────
# POST /api/documents/pdf/upload
# Upload d'un PDF dans l'archive
# ─────────────────────────────────────────────────────────────────────────────

@router.post("/pdf/upload", status_code=201)
async def upload_pdf(
    fichier: UploadFile = File(...),
    code_dossier: str = Form(default="", description="Code pièce associée (ex: F2024-0001)"),
):
    """
    Archive un fichier PDF.
    Nom stocké : <code_dossier>_<YYYYMMDD>_<nom_original>.pdf
    """
    if not fichier.filename:
        raise HTTPException(400, "Nom de fichier manquant")

    nom_original = Path(fichier.filename).name
    if not nom_original.lower().endswith(".pdf"):
        raise HTTPException(400, "Seuls les fichiers PDF sont acceptés")

    today = datetime.now(UTC).strftime("%Y%m%d")
    if code_dossier:
        nom_stocke = f"{_safe_name(code_dossier)}_{today}_{_safe_name(nom_original)}"
    else:
        nom_stocke = f"{today}_{_safe_name(nom_original)}"

    dest = _pdf_dir() / nom_stocke
    if dest.exists():
        # Fichier déjà présent → on le renomme avec un suffixe
        nom_stocke = f"{nom_stocke[:-4]}_bis.pdf"
        dest = _pdf_dir() / nom_stocke

    content = await fichier.read()
    dest.write_bytes(content)

    return {
        "nom_fic":      nom_stocke,
        "code_dossier": code_dossier or _parse_code_dossier(nom_stocke),
        "taille_ko":    round(len(content) / 1024, 1),
    }


# ─────────────────────────────────────────────────────────────────────────────
# GET /api/documents/pdf/{nom_fic}/download
# Miroir LanceAppliAssociée (FEN_LISTE_DES_DOCUMENTS_PDF.wdw)
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/pdf/{nom_fic}/download")
async def download_pdf(nom_fic: str):
    """
    Téléchargement (ou affichage) d'un PDF archivé.
    Miroir de LanceAppliAssociée(COL_NomFic) — ouvre le PDF avec l'app associée.
    """
    nom_safe = _safe_name(nom_fic)
    f = _pdf_dir() / nom_safe
    if not f.exists() or not f.is_file():
        raise HTTPException(404, f"Fichier '{nom_fic}' introuvable")

    # inline = True : affiche dans le navigateur (miroir LanceAppliAssociée)
    return FileResponse(
        path=str(f),
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'inline; filename="{nom_safe}"',
        },
    )


# ─────────────────────────────────────────────────────────────────────────────
# DELETE /api/documents/pdf/{nom_fic}
# Miroir BT_SUPPRIMER (fSupprimeFichier)
# ─────────────────────────────────────────────────────────────────────────────

@router.delete("/pdf/{nom_fic}", status_code=204)
async def delete_pdf(nom_fic: str):
    """
    Suppression d'un PDF archivé.
    Miroir de BT_SUPPRIMER → fSupprimeFichier.
    Retourne 404 si le fichier n'existe pas,
    500 si la suppression échoue (miroir erreur("Impossible de supprimer...")).
    """
    nom_safe = _safe_name(nom_fic)
    f = _pdf_dir() / nom_safe
    if not f.exists():
        raise HTTPException(404, f"Fichier '{nom_fic}' introuvable")

    try:
        f.unlink()
    except OSError as exc:
        raise HTTPException(
            500,
            f"Impossible de supprimer le fichier {nom_fic}."
        ) from exc
