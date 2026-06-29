/**
 * Page Import Clients — Phase 13
 * Miroir de FEN_IMPORTATION_CLIENT.wdw :
 *   - SAI_CHEMIN : sélection fichier CSV
 *   - BT_FAMILLE : famille client par défaut
 *   - BT_REGLEMENT : mode règlement par défaut
 *   - BT_REPRESENTANT : représentant par défaut
 *   - BT_TRANSPORT : transporteur par défaut
 *   - BT_VALIDER → PL_VALIDE_ECRAN + PL_COPIE_DONNEES_FAMILLE_EN_CREATION
 */
import { useRef, useState } from 'react';
import {
  Upload, Download, Users, CheckCircle, AlertCircle, FileText, X,
} from 'lucide-react';
import { Button }  from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input }   from '@/components/ui/input';
import { Label }   from '@/components/ui/label';
import { Badge }   from '@/components/ui/badge';

type ImportResult = {
  nb_crees:   number;
  nb_maj:     number;
  nb_ignores: number;
  nb_erreurs: number;
  erreurs:    { ligne: number; message: string; avertissement?: boolean }[];
};

export default function ImportClientsPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [fichier,            setFichier]            = useState<File | null>(null);
  const [familleDefaut,      setFamilleDefaut]      = useState('');
  const [modeReglementDefaut, setModeReglementDefaut] = useState('');
  const [representantDefaut, setRepresentantDefaut] = useState('');
  const [transporteurDefaut, setTransporteurDefaut] = useState('');
  const [ignorerDoublons,    setIgnorerDoublons]    = useState(true);
  const [loading,            setLoading]            = useState(false);
  const [result,             setResult]             = useState<ImportResult | null>(null);
  const [error,              setError]              = useState('');

  async function handleImport() {
    if (!fichier) { setError('Veuillez sélectionner un fichier CSV.'); return; }
    setError('');
    setResult(null);
    setLoading(true);

    const fd = new FormData();
    fd.append('fichier', fichier);
    fd.append('famille_defaut',       familleDefaut);
    fd.append('mode_reglement_defaut', modeReglementDefaut);
    fd.append('representant_defaut',  representantDefaut);
    fd.append('transporteur_defaut',  transporteurDefaut);
    fd.append('ignorer_doublons',     String(ignorerDoublons));

    try {
      const res = await fetch('/api/import/clients', { method: 'POST', body: fd });
      if (!res.ok) {
        const e = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(e.detail || 'Erreur serveur');
      }
      setResult(await res.json());
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const erreurs_bloquantes = result?.erreurs.filter(e => !e.avertissement) ?? [];
  const avertissements     = result?.erreurs.filter(e => e.avertissement)  ?? [];

  return (
    <div className="container mx-auto max-w-3xl px-6 py-8 space-y-8 animate-fade-in">

      {/* En-tête */}
      <div className="flex items-center gap-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
          <Users className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Import clients</h1>
          <p className="text-sm text-muted-foreground">
            Importation en masse depuis un fichier CSV (séparateur ; ou ,)
          </p>
        </div>
        <a
          href="/api/import/modeles/clients"
          download="modele_clients.csv"
          className="ml-auto"
        >
          <Button variant="outline" size="sm">
            <Download className="mr-2 h-4 w-4" />
            Modèle CSV
          </Button>
        </a>
      </div>

      {/* Formulaire — miroir BT_FAMILLE, BT_REGLEMENT, BT_REPRESENTANT… */}
      <Card>
        <CardHeader>
          <CardTitle>Paramètres d'import</CardTitle>
          <CardDescription>
            Valeurs par défaut appliquées si les colonnes correspondantes sont absentes du fichier.
            Miroir de PL_COPIE_DONNEES_FAMILLE_EN_CREATION.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">

          {/* Fichier CSV (SAI_CHEMIN) */}
          <div className="space-y-2">
            <Label>Fichier CSV clients</Label>
            <div
              className="flex items-center gap-3 rounded-lg border-2 border-dashed border-border p-4 cursor-pointer hover:border-primary/50 transition-colors"
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="h-5 w-5 text-muted-foreground shrink-0" />
              <span className="text-sm text-muted-foreground">
                {fichier ? fichier.name : 'Cliquez pour sélectionner un fichier CSV…'}
              </span>
              {fichier && (
                <button
                  className="ml-auto"
                  onClick={e => { e.stopPropagation(); setFichier(null); }}
                >
                  <X className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                </button>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.txt"
              className="hidden"
              onChange={e => setFichier(e.target.files?.[0] ?? null)}
            />
          </div>

          {/* Valeurs par défaut */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="famille_defaut">Famille par défaut (BT_FAMILLE)</Label>
              <Input id="famille_defaut" placeholder="ex : GRAND"
                value={familleDefaut} onChange={e => setFamilleDefaut(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="mr_defaut">Mode règlement par défaut</Label>
              <Input id="mr_defaut" placeholder="ex : CB"
                value={modeReglementDefaut} onChange={e => setModeReglementDefaut(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="rep_defaut">Représentant par défaut</Label>
              <Input id="rep_defaut" placeholder="ex : REP01"
                value={representantDefaut} onChange={e => setRepresentantDefaut(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="transp_defaut">Transporteur par défaut</Label>
              <Input id="transp_defaut" placeholder="ex : TRP01"
                value={transporteurDefaut} onChange={e => setTransporteurDefaut(e.target.value)} />
            </div>
          </div>

          {/* Option doublons */}
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={ignorerDoublons}
              onChange={e => setIgnorerDoublons(e.target.checked)}
              className="h-4 w-4 rounded border-input accent-primary" />
            <span className="text-sm">Ignorer les doublons (email ou code déjà présent)</span>
          </label>

          {error && (
            <div className="flex items-center gap-2 rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" />{error}
            </div>
          )}

          <Button onClick={handleImport} disabled={loading || !fichier}>
            <Upload className="mr-2 h-4 w-4" />
            {loading ? 'Import en cours…' : 'Importer les clients'}
          </Button>
        </CardContent>
      </Card>

      {/* Résultats */}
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
              <div className="rounded-lg bg-green-50 border border-green-200 p-3 text-center">
                <p className="text-2xl font-bold text-green-700">{result.nb_crees}</p>
                <p className="text-xs text-green-600 mt-1">Créés</p>
              </div>
              <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-center">
                <p className="text-2xl font-bold text-blue-700">{result.nb_maj}</p>
                <p className="text-xs text-blue-600 mt-1">Mis à jour</p>
              </div>
              <div className="rounded-lg bg-muted p-3 text-center">
                <p className="text-2xl font-bold">{result.nb_ignores}</p>
                <p className="text-xs text-muted-foreground mt-1">Ignorés</p>
              </div>
              <div className={`rounded-lg p-3 text-center ${result.nb_erreurs > 0 ? 'bg-destructive/10 border border-destructive/20' : 'bg-muted'}`}>
                <p className={`text-2xl font-bold ${result.nb_erreurs > 0 ? 'text-destructive' : ''}`}>{result.nb_erreurs}</p>
                <p className="text-xs text-muted-foreground mt-1">Erreurs</p>
              </div>
            </div>

            {erreurs_bloquantes.length > 0 && (
              <div className="space-y-1">
                <p className="text-sm font-semibold text-destructive">Erreurs bloquantes :</p>
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {erreurs_bloquantes.map((e, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-destructive bg-destructive/5 rounded px-3 py-2">
                      <span className="font-mono shrink-0">L.{e.ligne}</span>
                      <span>{e.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {avertissements.length > 0 && (
              <div className="space-y-1">
                <p className="text-sm font-semibold text-amber-600">Avertissements :</p>
                <div className="max-h-32 overflow-y-auto space-y-1">
                  {avertissements.map((e, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-amber-700 bg-amber-50 rounded px-3 py-2">
                      <span className="font-mono shrink-0">L.{e.ligne}</span>
                      <span>{e.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Format attendu */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <FileText className="h-4 w-4" />Format du fichier CSV
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground mb-3">
            Première ligne = en-tête. Colonnes reconnues (ordre libre) :
          </p>
          <div className="flex flex-wrap gap-1.5">
            {['code','nom','civilite','adresse','adresse_suite','code_postal','ville','pays',
              'email','portable','telecopie','siret','tva_intracommunautaire','famille',
              'mode_reglement','representant','transporteur','tarif','remise_accordee',
              'encours_autorise','note'].map(c => (
              <Badge key={c} variant="secondary" className="font-mono text-xs">{c}</Badge>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
