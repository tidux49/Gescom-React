/**
 * Page Documents PDF — Phase 13
 * Miroir de FEN_LISTE_DES_DOCUMENTS_PDF.wdw :
 *   - TABLE_ListeDossier : COL_Code_du_Dossier, COL_Date, COL_NomFic, COL_PourTri
 *   - BT_SELECT : double-clic → LanceAppliAssociée (miroir → affichage inline)
 *   - BT_SUPPRIMER : suppression avec confirmation (fSupprimeFichier)
 *   - PL_REMPLIT_TABLE : liste depuis gsG_REPERTOIRE_PDF (miroir PDF_DIRECTORY)
 *   - Upload PDF : archivage d'une nouvelle pièce
 */
import { useEffect, useRef, useState } from 'react';
import {
  FileText, Upload, Trash2, Eye, Search, RefreshCw, X, AlertCircle,
} from 'lucide-react';
import { Button }  from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input }   from '@/components/ui/input';
import { Label }   from '@/components/ui/label';
import { Badge }   from '@/components/ui/badge';

type PdfDoc = {
  nom_fic:      string;
  code_dossier: string;
  date:         string;
  date_tri:     string;
  taille_ko:    number;
  url_download: string;
};

type ListResponse = { total: number; items: PdfDoc[] };

export default function DocumentsPdfPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [docs,          setDocs]          = useState<ListResponse | null>(null);
  const [loading,       setLoading]       = useState(true);
  const [q,             setQ]             = useState('');
  const [codeDossier,   setCodeDossier]   = useState('');
  const [uploading,     setUploading]     = useState(false);
  const [uploadFile,    setUploadFile]    = useState<File | null>(null);
  const [uploadCode,    setUploadCode]    = useState('');
  const [error,         setError]         = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const qs = new URLSearchParams();
    if (q)           qs.set('q', q);
    if (codeDossier) qs.set('code_dossier', codeDossier);
    try {
      const res = await fetch(`/api/documents/pdf?${qs}`);
      if (!res.ok) throw new Error((await res.json()).detail || res.statusText);
      setDocs(await res.json());
      setError('');
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  async function handleUpload() {
    if (!uploadFile) return;
    setUploading(true);
    const fd = new FormData();
    fd.append('fichier', uploadFile);
    fd.append('code_dossier', uploadCode);
    try {
      const res = await fetch('/api/documents/pdf/upload', { method: 'POST', body: fd });
      if (!res.ok) throw new Error((await res.json()).detail || res.statusText);
      setUploadFile(null);
      setUploadCode('');
      await load();
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(nom: string) {
    try {
      const res = await fetch(
        `/api/documents/pdf/${encodeURIComponent(nom)}`,
        { method: 'DELETE' }
      );
      if (res.status !== 204 && !res.ok) {
        const e = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(e.detail || 'Erreur suppression');
      }
      setConfirmDelete(null);
      await load();
    } catch (e: unknown) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="container mx-auto max-w-5xl px-6 py-8 space-y-8 animate-fade-in">

      {/* En-tête */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
          <FileText className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Documents PDF</h1>
          <p className="text-sm text-muted-foreground">
            Archivage et visualisation des pièces — miroir FEN_LISTE_DES_DOCUMENTS_PDF.wdw
          </p>
        </div>
        <Button variant="outline" size="sm" className="ml-auto" onClick={load}>
          <RefreshCw className="mr-2 h-4 w-4" />Actualiser
        </Button>
      </div>

      {/* Upload — archivage d'une nouvelle pièce */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Archiver un document PDF</CardTitle>
          <CardDescription>
            Stocké dans le répertoire d'archive (variable PDF_DIRECTORY).
            Nom auto : <code>code_YYYYMMDD_nom.pdf</code>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-3 items-end">
            <div className="space-y-2 flex-1">
              <Label>Fichier PDF</Label>
              <div
                className="flex items-center gap-2 rounded-lg border-2 border-dashed border-border p-3 cursor-pointer hover:border-primary/50 transition-colors"
                onClick={() => fileRef.current?.click()}
              >
                <Upload className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-sm text-muted-foreground flex-1 truncate">
                  {uploadFile ? uploadFile.name : 'Sélectionner un PDF…'}
                </span>
                {uploadFile && (
                  <button onClick={e => { e.stopPropagation(); setUploadFile(null); }}>
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <input ref={fileRef} type="file" accept=".pdf" className="hidden"
                onChange={e => setUploadFile(e.target.files?.[0] ?? null)} />
            </div>
            <div className="space-y-2 w-48">
              <Label>Code pièce (COL_Code_du_Dossier)</Label>
              <Input placeholder="ex : F2024-0001" value={uploadCode}
                onChange={e => setUploadCode(e.target.value)} />
            </div>
            <Button onClick={handleUpload} disabled={uploading || !uploadFile}>
              <Upload className="mr-2 h-4 w-4" />
              {uploading ? 'Archivage…' : 'Archiver'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Filtres */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Rechercher par nom de fichier…"
            value={q} onChange={e => setQ(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && load()} />
        </div>
        <Input className="w-48" placeholder="Code dossier…"
          value={codeDossier} onChange={e => setCodeDossier(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && load()} />
        <Button onClick={load} variant="secondary">Filtrer</Button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />{error}
        </div>
      )}

      {/* TABLE_ListeDossier — COL_Code_du_Dossier, COL_Date, COL_NomFic, COL_PourTri */}
      <Card>
        <CardHeader>
          <CardTitle>
            Documents archivés
            {docs && <Badge variant="secondary" className="ml-2">{docs.total}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading && (
            <div className="py-12 text-center text-muted-foreground">Chargement…</div>
          )}
          {!loading && docs?.items.length === 0 && (
            <div className="py-12 text-center text-muted-foreground">
              <FileText className="h-8 w-8 mx-auto mb-3 opacity-30" />
              <p>Aucun document PDF archivé.</p>
              <p className="text-xs mt-1">Archivez votre premier document ci-dessus.</p>
            </div>
          )}
          {!loading && docs && docs.items.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/50">
                  <tr>
                    {[
                      'COL_Code_du_Dossier','COL_Date','COL_NomFic','Taille','Actions'
                    ].map(h => (
                      <th key={h} className="px-4 py-3 text-left font-semibold text-muted-foreground text-xs">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {docs.items.map(doc => (
                    <tr key={doc.nom_fic} className="hover:bg-muted/30 transition-colors group">
                      <td className="px-4 py-3 font-mono text-primary font-semibold">
                        {doc.code_dossier}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                        {new Date(doc.date).toLocaleDateString('fr-FR')}
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <span className="truncate block" title={doc.nom_fic}>{doc.nom_fic}</span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                        {doc.taille_ko} Ko
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          {/* BT_SELECT → LanceAppliAssociée */}
                          <a
                            href={doc.url_download}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Ouvrir (LanceAppliAssociée)"
                          >
                            <Button variant="ghost" size="icon">
                              <Eye className="h-4 w-4" />
                            </Button>
                          </a>
                          {/* BT_SUPPRIMER */}
                          <Button
                            variant="ghost" size="icon"
                            title="Supprimer"
                            onClick={() => setConfirmDelete(doc.nom_fic)}
                          >
                            <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal confirmation suppression — miroir fSupprimeFichier */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <Card className="w-full max-w-md mx-4 shadow-2xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-destructive">
                <Trash2 className="h-5 w-5" />Supprimer le document
              </CardTitle>
              <CardDescription>
                Cette action est irréversible. Le fichier sera définitivement supprimé
                (miroir <code>fSupprimeFichier</code>).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm font-mono bg-muted rounded px-3 py-2 mb-4 break-all">
                {confirmDelete}
              </p>
              <div className="flex gap-3 justify-end">
                <Button variant="outline" onClick={() => setConfirmDelete(null)}>Annuler</Button>
                <Button variant="destructive" onClick={() => handleDelete(confirmDelete)}>
                  Supprimer
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
