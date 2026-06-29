/**
 * Grand Livre par client — FICHE_GRANDLIVRE_CLIENT.wdw
 *
 * Miroir WLangage :
 *  - TABLE_CLIENT    : sélection du client (gauche)
 *  - Table_Grandlivre: mouvements DEBIT/CREDIT avec solde courant (droite)
 *  - Colonnes        : COL_DATE | COL_PIECE | COL_REFERENCE | COL_MODEREG |
 *                      COL_CHEQUE | COL_DEBIT | COL_CREDIT | COL_SOLDE
 *  - Filtres         : SAI_CodeClient, SAI_DATEDEB, SAI_DateFin
 */
import { useState } from 'react';
import {
  BookOpen, Search, RefreshCw, ArrowUpRight, ArrowDownLeft, FileText,
  TrendingDown, TrendingUp,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';

// ─── Types locaux ─────────────────────────────────────────────────────────────

type LigneGL = {
  date: string;
  type: 'facture' | 'encaissement' | 'avoir';
  piece: string;
  reference: string;
  mode_reglement: string;
  num_cheque: string;
  debit: number;
  credit: number;
  solde: number;
  document_id: string;
  client_id: string;
  client_nom: string;
};

type GrandLivreResult = {
  client_id: string;
  date_debut: string;
  date_fin: string;
  solde_final: number;
  nb_lignes: number;
  lignes: LigneGL[];
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

const fmt = (v: number) =>
  v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const BADGE: Record<string, { label: string; icon: typeof FileText; cls: string }> = {
  facture:      { label: 'Facture',      icon: FileText,      cls: 'bg-red-50 text-red-700 border-red-200' },
  encaissement: { label: 'Encaissement', icon: ArrowDownLeft, cls: 'bg-green-50 text-green-700 border-green-200' },
  avoir:        { label: 'Avoir',        icon: ArrowUpRight,  cls: 'bg-blue-50 text-blue-700 border-blue-200' },
};

// ─── Composant principal ──────────────────────────────────────────────────────

export default function GrandLivre() {
  const [clientId,  setClientId]  = useState('');
  const [dateDeb,   setDateDeb]   = useState('');
  const [dateFin,   setDateFin]   = useState('');
  const [result,    setResult]    = useState<GrandLivreResult | null>(null);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState('');

  const actualiser = async () => {
    setError('');
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (clientId) qs.set('client_id', clientId);
      if (dateDeb)  qs.set('date_debut', dateDeb);
      if (dateFin)  qs.set('date_fin',   dateFin);
      const data = await api.request<GrandLivreResult>(`/api/grand-livre?${qs}`);
      setResult(data);
    } catch (e: any) {
      setError(e.message || 'Erreur');
    } finally {
      setLoading(false);
    }
  };

  const soldePositif = (result?.solde_final ?? 0) >= 0;

  return (
    <div className="container mx-auto max-w-6xl px-6 py-10 space-y-8 animate-fade-in">
      {/* En-tête */}
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10">
          <BookOpen className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Grand Livre</h1>
          <p className="text-muted-foreground mt-1">
            Historique complet des mouvements financiers par client
          </p>
        </div>
      </div>

      {/* Filtres */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filtres</CardTitle>
          <CardDescription>SAI_CodeClient · SAI_DATEDEB · SAI_DateFin</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="client_id">ID client</Label>
              <Input
                id="client_id"
                value={clientId}
                onChange={e => setClientId(e.target.value)}
                placeholder="Vide = tous les clients"
                className="font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="date_deb">Date début</Label>
              <Input
                id="date_deb"
                type="date"
                value={dateDeb}
                onChange={e => setDateDeb(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="date_fin">Date fin</Label>
              <Input
                id="date_fin"
                type="date"
                value={dateFin}
                onChange={e => setDateFin(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button onClick={actualiser} disabled={loading} className="w-full">
                {loading
                  ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  : <Search className="h-4 w-4 mr-2" />
                }
                {loading ? 'Chargement…' : 'Actualiser'}
              </Button>
            </div>
          </div>
          {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
        </CardContent>
      </Card>

      {/* Résultat */}
      {result && (
        <>
          {/* Bande récap */}
          <div className="flex flex-wrap gap-4">
            <Card className="flex-1 min-w-[180px]">
              <CardContent className="pt-5 pb-4">
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Mouvements</p>
                <p className="text-2xl font-bold">{result.nb_lignes}</p>
              </CardContent>
            </Card>
            <Card className={cn('flex-1 min-w-[220px]', soldePositif ? '' : 'border-green-300')}>
              <CardContent className="pt-5 pb-4">
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Solde final</p>
                <div className="flex items-center gap-2">
                  {soldePositif
                    ? <TrendingUp className="h-5 w-5 text-red-500" />
                    : <TrendingDown className="h-5 w-5 text-green-500" />
                  }
                  <p className={cn(
                    'text-2xl font-bold',
                    soldePositif ? 'text-red-600' : 'text-green-600',
                  )}>
                    {fmt(result.solde_final)} €
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Table des mouvements */}
          <Card>
            <CardContent className="p-0">
              {result.lignes.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <BookOpen className="h-10 w-10 mx-auto text-muted-foreground/30" />
                  <p className="text-muted-foreground text-sm">
                    Aucun mouvement sur la période
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b bg-muted/30">
                      <tr>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground w-28">Date</th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">Type</th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">Pièce</th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">Client</th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">Mode règl.</th>
                        <th className="px-4 py-3 text-right font-medium text-muted-foreground">Débit</th>
                        <th className="px-4 py-3 text-right font-medium text-muted-foreground">Crédit</th>
                        <th className="px-4 py-3 text-right font-medium text-muted-foreground">Solde</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {result.lignes.map((lg, i) => {
                        const b = BADGE[lg.type] ?? BADGE.facture;
                        const Icon = b.icon;
                        return (
                          <tr key={i} className="hover:bg-muted/20 transition-colors">
                            <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                              {lg.date}
                            </td>
                            <td className="px-4 py-2.5">
                              <span className={cn(
                                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium border',
                                b.cls,
                              )}>
                                <Icon className="h-3 w-3" />
                                {b.label}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 font-mono text-xs">{lg.piece}</td>
                            <td className="px-4 py-2.5 text-xs text-muted-foreground max-w-[160px] truncate">
                              {lg.client_nom}
                            </td>
                            <td className="px-4 py-2.5 text-xs text-muted-foreground">
                              {lg.mode_reglement}
                              {lg.num_cheque && (
                                <span className="ml-1 font-mono text-muted-foreground/60">
                                  #{lg.num_cheque}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-sm">
                              {lg.debit > 0
                                ? <span className="text-red-600">{fmt(lg.debit)}</span>
                                : <span className="text-muted-foreground/30">—</span>
                              }
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-sm">
                              {lg.credit > 0
                                ? <span className="text-green-600">{fmt(lg.credit)}</span>
                                : <span className="text-muted-foreground/30">—</span>
                              }
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-sm font-semibold">
                              <span className={lg.solde > 0 ? 'text-red-600' : lg.solde < 0 ? 'text-green-600' : ''}>
                                {fmt(lg.solde)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot className="border-t bg-muted/20">
                      <tr>
                        <td colSpan={5} className="px-4 py-3 text-sm font-semibold">
                          SOLDE FINAL (SOLDE_FIN)
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-sm font-bold text-red-600">
                          {fmt(result.lignes.reduce((s, l) => s + l.debit, 0))}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-sm font-bold text-green-600">
                          {fmt(result.lignes.reduce((s, l) => s + l.credit, 0))}
                        </td>
                        <td className={cn(
                          'px-4 py-3 text-right font-mono text-sm font-bold',
                          result.solde_final > 0 ? 'text-red-600' : 'text-green-600',
                        )}>
                          {fmt(result.solde_final)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {!result && !loading && (
        <div className="py-24 text-center space-y-4">
          <BookOpen className="h-12 w-12 mx-auto text-muted-foreground/30" />
          <p className="text-muted-foreground">
            Sélectionnez un client et une période, puis cliquez sur <strong>Actualiser</strong>.
          </p>
        </div>
      )}
    </div>
  );
}
