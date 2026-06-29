"""Tests module Documents PDF — Phase 13.

Couvre :
  GET    /api/documents/pdf            (PL_REMPLIT_TABLE)
  POST   /api/documents/pdf/upload     (archivage)
  GET    /api/documents/pdf/{nom}/download (LanceAppliAssociée)
  DELETE /api/documents/pdf/{nom}      (BT_SUPPRIMER / fSupprimeFichier)

Miroir de FEN_LISTE_DES_DOCUMENTS_PDF.wdw.
"""
import os
import tempfile
import pytest


# ─────────────────────────────────────────────────────────────────────────────
# Fixture : répertoire PDF temporaire
# ─────────────────────────────────────────────────────────────────────────────

@pytest.fixture(autouse=True)
def tmp_pdf_dir(monkeypatch):
    """Redirige PDF_DIRECTORY vers un répertoire temporaire propre à chaque test."""
    with tempfile.TemporaryDirectory() as d:
        monkeypatch.setenv("PDF_DIRECTORY", d)
        yield d


def _create_pdf(directory: str, filename: str, content: bytes = b"%PDF-1.4 fake") -> str:
    """Crée un faux fichier PDF dans le répertoire donné."""
    path = os.path.join(directory, filename)
    with open(path, "wb") as f:
        f.write(content)
    return path


# ─────────────────────────────────────────────────────────────────────────────
# Tests GET /api/documents/pdf (PL_REMPLIT_TABLE)
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_liste_vide(client, tmp_pdf_dir):
    """Sans fichiers, la liste retourne total=0."""
    resp = await client.get("/api/documents/pdf")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 0
    assert data["items"] == []


@pytest.mark.asyncio
async def test_liste_retourne_fichiers_pdf(client, tmp_pdf_dir):
    """Les fichiers PDF du répertoire sont listés (COL_NomFic)."""
    _create_pdf(tmp_pdf_dir, "F2024-0001_20240115.pdf")
    _create_pdf(tmp_pdf_dir, "F2024-0002_20240120.pdf")
    resp = await client.get("/api/documents/pdf")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 2


@pytest.mark.asyncio
async def test_liste_structure_item(client, tmp_pdf_dir):
    """Chaque item contient : nom_fic, code_dossier, date, taille_ko, url_download."""
    _create_pdf(tmp_pdf_dir, "F2024-0001_20240115.pdf")
    resp = await client.get("/api/documents/pdf")
    assert resp.status_code == 200
    item = resp.json()["items"][0]
    for champ in ("nom_fic", "code_dossier", "date", "taille_ko", "url_download"):
        assert champ in item, f"Champ manquant : {champ}"


@pytest.mark.asyncio
async def test_liste_code_dossier_extrait(client, tmp_pdf_dir):
    """COL_Code_du_Dossier est extrait du nom avant le premier '_'."""
    _create_pdf(tmp_pdf_dir, "F2024-0001_20240115.pdf")
    resp = await client.get("/api/documents/pdf")
    item = resp.json()["items"][0]
    assert item["code_dossier"] == "F2024-0001"


@pytest.mark.asyncio
async def test_liste_exclut_non_pdf(client, tmp_pdf_dir):
    """Les fichiers non-PDF sont ignorés (seuls les .pdf sont listés)."""
    _create_pdf(tmp_pdf_dir, "document.pdf")
    # Créer un fichier .txt qui ne doit pas apparaître
    with open(os.path.join(tmp_pdf_dir, "notes.txt"), "w") as f:
        f.write("texte")
    resp = await client.get("/api/documents/pdf")
    assert resp.json()["total"] == 1


@pytest.mark.asyncio
async def test_liste_filtre_q(client, tmp_pdf_dir):
    """Le filtre ?q= filtre par nom de fichier."""
    _create_pdf(tmp_pdf_dir, "F2024-0001_20240115.pdf")
    _create_pdf(tmp_pdf_dir, "AV2024-0001_20240120.pdf")
    resp = await client.get("/api/documents/pdf?q=F2024")
    assert resp.json()["total"] == 1


@pytest.mark.asyncio
async def test_liste_filtre_code_dossier(client, tmp_pdf_dir):
    """Le filtre ?code_dossier= filtre par code pièce."""
    _create_pdf(tmp_pdf_dir, "F2024-0001_20240115.pdf")
    _create_pdf(tmp_pdf_dir, "AV2024-0001_20240120.pdf")
    resp = await client.get("/api/documents/pdf?code_dossier=AV")
    assert resp.json()["total"] == 1


# ─────────────────────────────────────────────────────────────────────────────
# Tests POST /api/documents/pdf/upload
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_upload_pdf(client, tmp_pdf_dir):
    """L'upload d'un PDF l'archive et retourne son nom de stockage."""
    pdf_content = b"%PDF-1.4 test content"
    resp = await client.post(
        "/api/documents/pdf/upload",
        files={"fichier": ("facture.pdf", pdf_content, "application/pdf")},
        data={"code_dossier": "F2024-0099"},
    )
    assert resp.status_code == 201
    data = resp.json()
    assert "nom_fic" in data
    assert "F2024-0099" in data["nom_fic"]
    assert data["nom_fic"].endswith(".pdf")


@pytest.mark.asyncio
async def test_upload_pdf_presente_dans_liste(client, tmp_pdf_dir):
    """Après upload, le fichier apparaît dans la liste."""
    await client.post(
        "/api/documents/pdf/upload",
        files={"fichier": ("facture.pdf", b"%PDF-1.4", "application/pdf")},
        data={"code_dossier": "F2024-0099"},
    )
    resp = await client.get("/api/documents/pdf")
    assert resp.json()["total"] == 1


@pytest.mark.asyncio
async def test_upload_non_pdf_rejete(client, tmp_pdf_dir):
    """Un fichier non-PDF est rejeté (400)."""
    resp = await client.post(
        "/api/documents/pdf/upload",
        files={"fichier": ("doc.docx", b"PK content", "application/octet-stream")},
        data={},
    )
    assert resp.status_code == 400


@pytest.mark.asyncio
async def test_upload_sans_code_dossier(client, tmp_pdf_dir):
    """Upload sans code_dossier fonctionne (nom_fic = date + nom original)."""
    resp = await client.post(
        "/api/documents/pdf/upload",
        files={"fichier": ("facture.pdf", b"%PDF-1.4", "application/pdf")},
        data={},
    )
    assert resp.status_code == 201
    assert resp.json()["nom_fic"].endswith(".pdf")


# ─────────────────────────────────────────────────────────────────────────────
# Tests GET /api/documents/pdf/{nom}/download (LanceAppliAssociée)
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_download_pdf(client, tmp_pdf_dir):
    """Le download retourne le contenu du fichier PDF."""
    nom = "F2024-0001_20240115.pdf"
    _create_pdf(tmp_pdf_dir, nom, b"%PDF-1.4 contenu test")
    resp = await client.get(f"/api/documents/pdf/{nom}/download")
    assert resp.status_code == 200
    assert "pdf" in resp.headers.get("content-type", "").lower()


@pytest.mark.asyncio
async def test_download_content_disposition(client, tmp_pdf_dir):
    """Le download a Content-Disposition inline (LanceAppliAssociée = ouvre dans le browser)."""
    nom = "F2024-0001_20240115.pdf"
    _create_pdf(tmp_pdf_dir, nom)
    resp = await client.get(f"/api/documents/pdf/{nom}/download")
    assert resp.status_code == 200
    assert "inline" in resp.headers.get("content-disposition", "")


@pytest.mark.asyncio
async def test_download_404(client, tmp_pdf_dir):
    """Un fichier inexistant retourne 404."""
    resp = await client.get("/api/documents/pdf/inexistant.pdf/download")
    assert resp.status_code == 404


# ─────────────────────────────────────────────────────────────────────────────
# Tests DELETE /api/documents/pdf/{nom} (BT_SUPPRIMER / fSupprimeFichier)
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_delete_pdf(client, tmp_pdf_dir):
    """La suppression d'un PDF existant retourne 204."""
    nom = "F2024-0001_20240115.pdf"
    _create_pdf(tmp_pdf_dir, nom)
    resp = await client.delete(f"/api/documents/pdf/{nom}")
    assert resp.status_code == 204


@pytest.mark.asyncio
async def test_delete_pdf_disparait_liste(client, tmp_pdf_dir):
    """Après suppression, le fichier n'apparaît plus dans la liste."""
    nom = "F2024-0001_20240115.pdf"
    _create_pdf(tmp_pdf_dir, nom)
    await client.delete(f"/api/documents/pdf/{nom}")
    resp = await client.get("/api/documents/pdf")
    assert resp.json()["total"] == 0


@pytest.mark.asyncio
async def test_delete_pdf_404(client, tmp_pdf_dir):
    """Supprimer un fichier inexistant retourne 404
    (miroir : erreur('Impossible de supprimer le fichier ...')  → 404 d'abord)."""
    resp = await client.delete("/api/documents/pdf/inexistant.pdf")
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_delete_pdf_fichier_physique_supprime(client, tmp_pdf_dir):
    """Le fichier est physiquement supprimé du répertoire."""
    nom = "F2024-0001_20240115.pdf"
    path = _create_pdf(tmp_pdf_dir, nom)
    assert os.path.exists(path)
    await client.delete(f"/api/documents/pdf/{nom}")
    assert not os.path.exists(path)
