/**
 * Page Import Articles — Phase 13
 * Miroir de FEN_IMPORT_ARTICLES.wdw :
 *   - SAI_CHEMIN (BT_CHEMIN) : sélection fichier
 *   - BT_IMPORT → PL_TARIF + HLitRecherchePremier(ARTICLE, Code)
 *   - Info("Nombre d'articles importés : " + nAjoute)
 */
import { useRef, useState } from 'react';
import { Upload, Download, Package, CheckCircle, AlertCircle, FileText, X } from 'lucide-react';
import { Button }  from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label }   from '@/components/ui/label';
import { Badge }   from '@/components/ui/badge';

type ImportResult = {
  nb_crees: number; nb_maj: number; nb_ignores: number; nb_erreurs: number;
  erreurs: { ligne: number; message: string }[];
};

export default function ImportArticlesPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [fichier,         setFichier]         = useState<File | null>(null);
  const [ignorerDoublons, setIgnorerDoublons] = useState(false);
  const [loading,         setLoading]         = useState(false);
  const [result,          setResult]          = useState<ImportResult | null>(null);
  const [error,           setError]           = useState('');

  async function handleImport() {
    if (!fichier) { setError('Veuillez sélectionner un fichier CSV.'); return; }
    setError(''); setResult(null); setLoading(true);
    const fd = new FormData();
    fd.append('fichier', fichier);
    fd.append('ignorer_doublons', String(ignorerDoublons));
    try {
      const res = await fetch('/api/import/articles', { method: 'POST', body: fd });
      if (!res.ok) {
        const e = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(e.detail || 'Erreur serveur');
      }
      setResult(await res.json());
    } catch (e: unknown) { setError((e as Error).message); }
    finally { setLoading(false); }
  }

  return (
    <div className="container mx-auto max-w-3xl px-6 py-8 space-y-8 animate-fade-in">

      <div className="flex items-center gap-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
          <Package className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Import articles</h1>
          <p className="text-sm text-muted-foreground">
            Importation en masse depuis un fichier CSV — miroir FEN_IMPORT_ARTICLES.wdw
          </p>
        </div>
        <a href="/api/import/modeles/articles" download="modele_articles.csv" className="ml-auto">
          <Button variant="outline" size="sm">
            <Download className="mr-2 h-4 w-4" />Modèle CSV
          </Button>
        </a>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sélection du fichier</CardTitle>
          <CardDescription>
            CSV avec en-tête. Les colonnes <code>tarif_XXX</code> alimentent les grilles tarifaires (PL_TARIF).
            Création si code absent, mise à jour si code existant.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div
            className="flex items-center gap-3 rounded-lg border-2 border-dashed border-border p-4 cursor-pointer hover:border-primary/50 transition-colors"
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="h-5 w-5 text-muted-foreground shrink-0" />
            <span className="text-sm text-muted-foreground flex-1">
              {fichier ? fichier.name : 'Cliquez pour sélectionner un fichier CSV…'}
            </span>
            {fichier && (
              <button onClick={e => { e.stopPropagation(); setFichier(null); }}>
                <X className="h-4 w-4 text-muted-foreground hover:text-destructive" />
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept=".csv,.txt" className="hidden"
            onChange={e => setFichier(e.target.files?.[0] ?? null)} />

          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={ignorerDoublons}
              onChange={e => setIgnorerDoublons(e.target.checked)}
              className="h-4 w-4 rounded border-input accent-primary" />
            <span className="text-sm">Ignorer les articles déjà existants (code en doublon)</span>
          </label>

          {error && (
            <div className="flex items-center gap-2 rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" />{error}
            </div>
          )}

          <Button onClick={handleImport} disabled={loading || !fichier}>
            <Upload className="mr-2 h-4 w-4" />
            {loading ? 'Import en cours…' : 'Importer les articles'}
          </Button>
        </CardContent>
      </Card>

      {/* Résultat — miroir Info("Nombre d'articles importés : " + nAjoute) */}
      {result && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              Résultat de l'import
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Créés',     val: result.nb_crees,   cls: 'text-green-700 bg-green-50 border-green-200' },
                { label: 'Mis à jour', val: result.nb_maj,    cls: 'text-blue-700 bg-blue-50 border-blue-200' },
                { label: 'Ignorés',   val: result.nb_ignores, cls: 'text-foreground bg-muted border-border' },
                { label: 'Erreurs',   val: result.nb_erreurs, cls: result.nb_erreurs > 0 ? 'text-destructive bg-destructive/10 border-destructive/20' : 'text-foreground bg-muted border-border' },
              ].map(({ label, val, cls }) => (
                <div key={label} className={`rounded-lg border p-3 text-center ${cls}`}>
                  <p className="text-2xl font-bold">{val}</p>
                  <p className="text-xs mt-1">{label}</p>
                </div>
              ))}
            </div>
            {result.erreurs.length > 0 && (
              <div className="max-h-40 overflow-y-auto space-y-1">
                {result.erreurs.map((e, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs text-destructive bg-destructive/5 rounded px-3 py-2">
                    <span className="font-mono shrink-0">L.{e.ligne}</span>
                    <span>{e.message}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="text-sm flex items-center gap-2"><FileText className="h-4 w-4" />Format CSV attendu</CardTitle></CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground mb-3">
            Colonnes obligatoires : <strong>code</strong>, <strong>libelle</strong>.
            Les colonnes <code>tarif_XXX</code> (ex: tarif_TF1=12.50) alimentent les grilles de prix (PL_TARIF).
          </p>
          <div className="flex flex-wrap gap-1.5">
            {['code*','libelle*','code_barres','type','code_tva_vente','taux_tva','compte_vente',
              'descriptif','code_conditionnement','zone1','prix_unitaire_ht','famille_code',
              'tarif_TF1','tarif_TF2','…'].map(c => (
              <Badge key={c} variant={c.includes('*') ? 'default' : 'secondary'} className="font-mono text-xs">{c}</Badge>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
