/**
 * Page Import Commandes Excel — Phase 13
 * Miroir de FEN_IMPORTATION_COMMANDES_EXCEL.wdw :
 *   - SAI_CHEMIN (BT_CHEMIN) : sélection fichier Excel
 *   - Choix format colonnes (Format 1 : col.1/6 | Format 2 : col.8/13)
 *   - BT_IMPORT → PL_RECUP_FICHIER → PL_ENREG_ENTETE + PL_RECUP_LIGNE + pl_trt_Client
 */
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload, ShoppingCart, CheckCircle, AlertCircle, ArrowRight, FileText, X,
} from 'lucide-react';
import { Button }  from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label }   from '@/components/ui/label';
import { Input }   from '@/components/ui/input';
import { Badge }   from '@/components/ui/badge';
import { cn }      from '@/lib/utils';

type ImportResult = {
  commande_id:    string;
  reference:      string;
  client_id:      string;
  client_nom:     string;
  client_cree:    boolean;
  nb_lignes:      number;
  total_ttc:      number;
  erreurs_lignes: { ligne: number; message: string }[];
};

const FORMATS = [
  {
    value: 1,
    label: 'Format 1',
    description: 'Code article col.1 — Quantité col.6',
  },
  {
    value: 2,
    label: 'Format 2',
    description: 'Code article col.8 — Quantité col.13',
  },
];

function fmt(n: number) { return n.toFixed(2).replace('.', ','); }

export default function ImportCommandesPage() {
  const navigate  = useNavigate();
  const fileRef   = useRef<HTMLInputElement>(null);
  const [fichier,        setFichier]        = useState<File | null>(null);
  const [formatCol,      setFormatCol]      = useState(1);
  const [codeVendeur,    setCodeVendeur]    = useState('');
  const [loading,        setLoading]        = useState(false);
  const [result,         setResult]         = useState<ImportResult | null>(null);
  const [error,          setError]          = useState('');

  async function handleImport() {
    if (!fichier) { setError('Veuillez sélectionner un fichier Excel ou CSV.'); return; }
    setError(''); setResult(null); setLoading(true);
    const fd = new FormData();
    fd.append('fichier', fichier);
    fd.append('format_colonnes', String(formatCol));
    fd.append('code_vendeur', codeVendeur);
    try {
      const res = await fetch('/api/import/commandes', { method: 'POST', body: fd });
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
          <ShoppingCart className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Import commandes Excel</h1>
          <p className="text-sm text-muted-foreground">
            Miroir de FEN_IMPORTATION_COMMANDES_EXCEL.wdw — PL_RECUP_FICHIER
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Paramètres d'import</CardTitle>
          <CardDescription>
            Sélectionnez le fichier Excel (.xlsx) ou CSV et le format de colonnes.
            Le client est recherché par email (ligne 19, col.4) — créé si absent (famille PART).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">

          {/* Fichier */}
          <div
            className="flex items-center gap-3 rounded-lg border-2 border-dashed border-border p-4 cursor-pointer hover:border-primary/50 transition-colors"
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="h-5 w-5 text-muted-foreground shrink-0" />
            <span className="text-sm text-muted-foreground flex-1">
              {fichier ? fichier.name : 'Cliquez pour sélectionner un fichier Excel (.xlsx) ou CSV…'}
            </span>
            {fichier && (
              <button onClick={e => { e.stopPropagation(); setFichier(null); }}>
                <X className="h-4 w-4 text-muted-foreground hover:text-destructive" />
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv,.txt" className="hidden"
            onChange={e => setFichier(e.target.files?.[0] ?? null)} />

          {/* Format colonnes (2 formats WLangage) */}
          <div>
            <Label className="mb-2 block text-sm font-medium">Format des colonnes</Label>
            <div className="grid sm:grid-cols-2 gap-3">
              {FORMATS.map(f => (
                <button key={f.value} onClick={() => setFormatCol(f.value)}
                  className={cn(
                    'text-left rounded-lg border p-4 transition-colors',
                    formatCol === f.value
                      ? 'border-primary bg-primary/5 ring-1 ring-primary'
                      : 'border-border hover:bg-muted',
                  )}>
                  <div className="font-medium text-sm">{f.label}</div>
                  <div className="text-xs text-muted-foreground mt-1">{f.description}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="code_vendeur">Code vendeur (optionnel)</Label>
            <Input id="code_vendeur" placeholder="ex : VEN01"
              value={codeVendeur} onChange={e => setCodeVendeur(e.target.value)} />
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" />{error}
            </div>
          )}

          <Button onClick={handleImport} disabled={loading || !fichier}>
            <Upload className="mr-2 h-4 w-4" />
            {loading ? 'Import en cours…' : 'Importer la commande'}
          </Button>
        </CardContent>
      </Card>

      {/* Résultat — miroir PL_ENREG_INSTANCE */}
      {result && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              Commande importée
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="rounded-lg bg-green-50 border border-green-200 p-4">
                <p className="text-xs text-green-600 mb-1">Référence commande</p>
                <p className="font-bold text-green-700">{result.reference}</p>
              </div>
              <div className="rounded-lg bg-muted p-4">
                <p className="text-xs text-muted-foreground mb-1">
                  Client {result.client_cree && <Badge variant="secondary" className="ml-1">Créé</Badge>}
                </p>
                <p className="font-semibold">{result.client_nom}</p>
              </div>
              <div className="rounded-lg bg-muted p-4">
                <p className="text-xs text-muted-foreground mb-1">Lignes</p>
                <p className="text-2xl font-bold">{result.nb_lignes}</p>
              </div>
              <div className="rounded-lg bg-primary/5 border border-primary/20 p-4">
                <p className="text-xs text-primary mb-1">Total TTC</p>
                <p className="text-2xl font-bold text-primary">{fmt(result.total_ttc)} €</p>
              </div>
            </div>

            {result.erreurs_lignes.length > 0 && (
              <div>
                <p className="text-sm font-semibold text-amber-600 mb-2">
                  Avertissements ({result.erreurs_lignes.length} lignes ignorées) :
                </p>
                <div className="max-h-32 overflow-y-auto space-y-1">
                  {result.erreurs_lignes.map((e, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-amber-700 bg-amber-50 rounded px-3 py-2">
                      <span className="font-mono shrink-0">L.{e.ligne}</span>
                      <span>{e.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <Button onClick={() => navigate(`/commandes`)} variant="outline" size="sm">
              Voir les commandes
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Aide format */}
      <Card>
        <CardHeader><CardTitle className="text-sm flex items-center gap-2"><FileText className="h-4 w-4" />Structure du fichier Excel</CardTitle></CardHeader>
        <CardContent className="text-xs text-muted-foreground space-y-2">
          <p>Les données client sont lues sur les lignes 13 à 20, colonne 4 :</p>
          <div className="grid grid-cols-2 gap-1 font-mono bg-muted rounded p-3">
            {[['L.13','Nom'],['L.14','Prénom'],['L.15','Adresse'],['L.16','Adresse suite'],
              ['L.17','Code postal'],['L.18','Ville'],['L.19 *','Email (obligatoire)'],['L.20','Téléphone']
            ].map(([l, v]) => (
              <><span className="text-primary">{l}</span><span>{v}</span></>
            ))}
          </div>
          <p>À partir de la <strong>ligne 21</strong> : lignes de commande (code article + quantité selon le format sélectionné).</p>
        </CardContent>
      </Card>
    </div>
  );
}
