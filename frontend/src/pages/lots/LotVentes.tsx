import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Package2, ArrowLeft, RefreshCw, AlertCircle, ShoppingCart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { api, type VenteLot, type Lot } from '@/lib/api';
import { cn } from '@/lib/utils';

const fmtQte = (v: number) =>
  v.toLocaleString('fr-FR', { maximumFractionDigits: 3 });

const fmtDate = (s: string) => {
  if (!s) return '—';
  try {
    return new Date(s).toLocaleDateString('fr-FR');
  } catch {
    return s;
  }
};

export default function LotVentes() {
  const navigate = useNavigate();
  const { code_lot } = useParams<{ code_lot: string }>();

  const [ventes, setVentes] = useState<VenteLot[]>([]);
  const [lot, setLot] = useState<Lot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!code_lot) return;
    setLoading(true);
    setError(null);
    try {
      const [ventesData, lotData] = await Promise.all([
        api.lots.ventes(code_lot),
        api.lots.get(code_lot),
      ]);
      setVentes(ventesData);
      setLot(lotData);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [code_lot]);

  useEffect(() => { load(); }, [load]);

  const totalQte = ventes.reduce((s, v) => s + (v.quantite || 0), 0);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="container mx-auto max-w-5xl px-6 py-6">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate('/lots')}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Package2 className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-semibold tracking-tight">
                  Ventes — Lot <span className="font-mono">{code_lot}</span>
                </h1>
                {lot && (
                  <Badge variant="outline" className="text-xs">
                    {lot.lib_variete || lot.code_variete}
                  </Badge>
                )}
              </div>
              {lot && (
                <p className="text-sm text-muted-foreground mt-0.5">
                  {lot.lib_producteur || lot.code_fournisseur}
                  {lot.annee_recolte ? ` · Récolte ${lot.annee_recolte}` : ''}
                </p>
              )}
            </div>
            <Button variant="outline" size="icon" onClick={load} title="Actualiser">
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            </Button>
          </div>
        </div>
      </div>

      {/* Contenu */}
      <div className="container mx-auto max-w-5xl px-6 py-8">
        {error && (
          <div className="mb-6 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-2">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-12 animate-pulse rounded bg-muted" />
            ))}
          </div>
        ) : ventes.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
              <ShoppingCart className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold">Aucune vente</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Aucun mouvement de stock n'est rattaché à ce lot.
            </p>
            <Button variant="outline" className="mt-4" onClick={() => navigate('/lots')}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Retour aux lots
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Tableau */}
            <div className="overflow-x-auto rounded-md border bg-card">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground whitespace-nowrap">Type Pièce</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground whitespace-nowrap">N° Pièce</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground whitespace-nowrap">Date</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground whitespace-nowrap">Client</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground whitespace-nowrap">Désignation</th>
                    <th className="px-4 py-3 text-right font-medium text-muted-foreground whitespace-nowrap">Quantité</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {ventes.map((v, idx) => (
                    <tr key={idx} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <Badge variant="outline" className="text-xs">{v.type_piece || '—'}</Badge>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">{v.num_piece || '—'}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{fmtDate(v.date)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{v.client || '—'}</td>
                      <td className="px-4 py-3">
                        <span className="block max-w-[240px] truncate">{v.designation || '—'}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-medium tabular-nums whitespace-nowrap">
                        {fmtQte(v.quantite)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Total */}
            <div className="flex justify-end">
              <div className="rounded-lg border bg-card px-5 py-3 text-right">
                <p className="text-xs text-muted-foreground mb-0.5">Total quantité vendue</p>
                <p className="text-xl font-bold tabular-nums">{fmtQte(totalQte)}</p>
              </div>
            </div>

            {/* Retour */}
            <div className="flex justify-start pt-2">
              <Button variant="outline" onClick={() => navigate('/lots')}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Retour aux lots
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
