import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShoppingCart, Plus, Search, ChevronRight, AlertCircle,
  TrendingUp, Package, CheckCircle, Truck, FileText,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { api, type Commande, type CommandeStats } from '@/lib/api';

const STATUTS = [
  { value: '', label: 'Tous', icon: ShoppingCart },
  { value: 'brouillon', label: 'Brouillon', icon: FileText },
  { value: 'confirmee', label: 'Confirmée', icon: CheckCircle },
  { value: 'bl', label: 'BL', icon: Truck },
  { value: 'facturee', label: 'Facturée', icon: TrendingUp },
  { value: 'annulee', label: 'Annulée', icon: AlertCircle },
];

const STATUT_VARIANT: Record<string, 'secondary' | 'default' | 'destructive'> = {
  brouillon: 'secondary',
  confirmee: 'default',
  bl: 'default',
  facturee: 'secondary',
  annulee: 'destructive',
};

export default function CommandeList() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [commandes, setCommandes] = useState<Commande[]>([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState<CommandeStats | null>(null);
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const statut = searchParams.get('statut') ?? '';
  const clientId = searchParams.get('client_id') ?? '';

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, s] = await Promise.all([
        api.commandes.list({ statut, client_id: clientId, q: debouncedQ }),
        api.commandes.stats(),
      ]);
      setCommandes(res.items);
      setTotal(res.total);
      setStats(s);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [statut, clientId, debouncedQ]);

  useEffect(() => { load(); }, [load]);

  const setStatut = (s: string) => {
    const next = new URLSearchParams(searchParams);
    if (s) next.set('statut', s); else next.delete('statut');
    setSearchParams(next);
  };

  // Totaux stats
  const totalCA = stats?.par_statut
    .filter(s => ['confirmee', 'bl', 'facturee'].includes(s._id))
    .reduce((acc, s) => acc + s.total_ht, 0) ?? 0;

  const countParStatut = Object.fromEntries(
    stats?.par_statut.map(s => [s._id, s.count]) ?? [],
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="container mx-auto max-w-5xl px-6 py-8 animate-fade-in">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <ShoppingCart className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">Commandes</h1>
                <p className="text-sm text-muted-foreground">
                  {loading ? '…' : `${total} commande${total !== 1 ? 's' : ''}`}
                  {totalCA > 0 && ` · CA ${totalCA.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}`}
                </p>
              </div>
            </div>
            <Button onClick={() => navigate('/commandes/new')} className="shrink-0">
              <Plus className="h-4 w-4" /> Nouvelle commande
            </Button>
          </div>

          {/* Stats rapides */}
          {stats && (
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {['brouillon', 'confirmee', 'bl', 'facturee'].map(s => {
                const st = STATUTS.find(x => x.value === s)!;
                const Icon = st.icon;
                return (
                  <button
                    key={s}
                    onClick={() => setStatut(statut === s ? '' : s)}
                    className={cn(
                      'flex items-center gap-2 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50',
                      statut === s && 'border-primary bg-primary/5',
                    )}
                  >
                    <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div>
                      <p className="text-xs text-muted-foreground">{st.label}</p>
                      <p className="text-lg font-bold">{countParStatut[s] ?? 0}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Filtres statut + recherche */}
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Référence, nom client…"
                className="pl-9"
                value={q}
                onChange={e => setQ(e.target.value)}
              />
            </div>
            <div className="flex gap-1 overflow-x-auto">
              {STATUTS.map(s => (
                <Button
                  key={s.value}
                  variant={statut === s.value ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setStatut(s.value)}
                  className="shrink-0"
                >
                  {s.label}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Liste */}
      <div className="container mx-auto max-w-5xl px-6 py-8">
        {error && (
          <div className="mb-6 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : commandes.length === 0 ? (
          <Card className="text-center py-16">
            <CardContent className="pt-6">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <Package className="h-6 w-6 text-muted-foreground" />
              </div>
              <h3 className="font-semibold">Aucune commande</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {statut || debouncedQ ? 'Aucun résultat pour ces filtres.' : 'Créez votre première commande.'}
              </p>
              {!statut && !debouncedQ && (
                <Button className="mt-4" onClick={() => navigate('/commandes/new')}>
                  <Plus className="h-4 w-4" /> Nouvelle commande
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {commandes.map(cmd => (
              <Link key={cmd.id} to={`/commandes/${cmd.id}`}>
                <Card className="cursor-pointer transition-all hover:shadow-md hover:border-primary/30">
                  <CardContent className="flex items-center gap-4 py-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium font-mono text-sm">{cmd.reference}</span>
                        <Badge variant={STATUT_VARIANT[cmd.statut] ?? 'secondary'} className="text-xs">
                          {STATUTS.find(s => s.value === cmd.statut)?.label ?? cmd.statut}
                        </Badge>
                        {cmd.lignes.length > 0 && (
                          <span className="text-xs text-muted-foreground">
                            {cmd.lignes.length} ligne{cmd.lignes.length > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-sm text-muted-foreground">
                        {cmd.client_nom} · {cmd.date_commande}
                        {cmd.date_livraison_prevue && ` · livraison ${cmd.date_livraison_prevue}`}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-sm font-bold">
                        {cmd.total_ttc.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        HT {cmd.total_ht.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
