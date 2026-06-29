import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp, FileText, ShoppingCart, Users, AlertTriangle,
  Truck, CheckCircle, Euro, BarChart3,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api, type FactureStats, type CommandeStats } from '@/lib/api';

type Stats = {
  factures: FactureStats;
  commandes: CommandeStats;
  nbClients: number;
};

function StatCard({
  icon: Icon, label, value, sub, color = 'primary', href,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  sub?: string;
  color?: 'primary' | 'green' | 'destructive' | 'amber';
  href?: string;
}) {
  const colorMap = {
    primary: 'bg-primary/10 text-primary',
    green: 'bg-green-100 text-green-700',
    destructive: 'bg-destructive/10 text-destructive',
    amber: 'bg-amber-100 text-amber-700',
  };
  const inner = (
    <Card className="hover:shadow-md transition-shadow cursor-pointer">
      <CardContent className="flex items-center gap-4 py-5">
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${colorMap[color]}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
          <p className="text-2xl font-bold leading-tight">{value}</p>
          {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
        </div>
      </CardContent>
    </Card>
  );
  return href ? <Link to={href}>{inner}</Link> : inner;
}

function MiniBar({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground truncate max-w-[120px]">{label}</span>
        <span className="font-medium tabular-nums">
          {value.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })}
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
        <div
          className="h-full rounded-full bg-primary transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api.factures.stats(),
      api.commandes.stats(),
      api.clients.list('', 0, 1),
    ]).then(([factures, commandes, clients]) => {
      setStats({ factures, commandes, nbClients: clients.total });
    }).catch(e => setError((e as Error).message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="container mx-auto max-w-5xl px-6 py-12">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 mb-8">
        {[...Array(4)].map((_, i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />)}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {[...Array(4)].map((_, i) => <div key={i} className="h-52 animate-pulse rounded-xl bg-muted" />)}
      </div>
    </div>
  );

  if (error) return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
      <AlertTriangle className="h-8 w-8 text-destructive" />
      <p className="text-muted-foreground">{error}</p>
    </div>
  );

  if (!stats) return null;

  const { factures, commandes } = stats;

  // Calculs agrégés
  const caPayé = factures.par_statut.find(s => s._id === 'payee')?.total_ttc ?? 0;
  const caEmis = factures.par_statut
    .filter(s => ['emise', 'partiellement_payee'].includes(s._id))
    .reduce((a, s) => a + s.total_ttc - (s.montant_paye ?? 0), 0);
  const nbFacturesEnRetard = factures.nb_retard;
  const nbCommandesCours = factures.nb_commandes_cours;

  // CA mensuel
  const parMois = factures.par_mois;
  const maxMois = Math.max(...parMois.map(m => m.ca_ttc), 1);

  // Top clients commandes
  const topClients = commandes.top_clients.slice(0, 5);
  const maxCA = Math.max(...topClients.map(c => c.ca_ht), 1);

  // Statuts commandes
  const cmdParStatut = Object.fromEntries(
    commandes.par_statut.map(s => [s._id, s])
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <div className="border-b bg-card">
        <div className="container mx-auto max-w-5xl px-6 py-8 animate-fade-in">
          <div className="flex items-center gap-3 mb-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <BarChart3 className="h-5 w-5 text-primary" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight">Tableau de bord</h1>
          </div>
          <p className="text-sm text-muted-foreground pl-13">
            Vue d'ensemble de l'activité commerciale
          </p>
        </div>
      </div>

      <div className="container mx-auto max-w-5xl px-6 py-8 space-y-8 animate-fade-in">

        {/* KPIs */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatCard
            icon={Euro} label="CA encaissé" color="green"
            value={caPayé.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })}
            href="/factures?statut=payee"
          />
          <StatCard
            icon={AlertTriangle} label="Impayés" color="destructive"
            value={caEmis.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })}
            sub={nbFacturesEnRetard > 0 ? `${nbFacturesEnRetard} en retard` : undefined}
            href="/factures?statut=emise"
          />
          <StatCard
            icon={ShoppingCart} label="Cmdes en cours" color="amber"
            value={String(nbCommandesCours)}
            href="/commandes?statut=confirmee"
          />
          <StatCard
            icon={Users} label="Clients" color="primary"
            value={String(stats.nbClients)}
            href="/clients"
          />
        </div>

        {/* Alertes impayés en retard */}
        {nbFacturesEnRetard > 0 && (
          <div className="flex items-center justify-between gap-4 rounded-xl border border-destructive/30 bg-destructive/5 px-5 py-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-destructive shrink-0" />
              <div>
                <p className="font-medium text-sm">
                  {nbFacturesEnRetard} facture{nbFacturesEnRetard > 1 ? 's' : ''} en retard de paiement
                </p>
                <p className="text-xs text-muted-foreground">Échéance dépassée, relance recommandée</p>
              </div>
            </div>
            <Link to="/factures?statut=emise">
              <Button variant="destructive" size="sm">Voir</Button>
            </Link>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">

          {/* CA mensuel */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" /> CA mensuel (TTC)
              </CardTitle>
              <CardDescription>12 derniers mois — factures émises</CardDescription>
            </CardHeader>
            <CardContent>
              {parMois.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">Aucune donnée</p>
              ) : (
                <div className="space-y-3">
                  {parMois.map(m => (
                    <MiniBar key={m._id} label={m._id} value={m.ca_ttc} max={maxMois} />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Top clients */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" /> Top clients
              </CardTitle>
              <CardDescription>Chiffre d'affaires HT — commandes confirmées</CardDescription>
            </CardHeader>
            <CardContent>
              {topClients.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">Aucune donnée</p>
              ) : (
                <div className="space-y-3">
                  {topClients.map(c => (
                    <MiniBar key={c._id} label={c.client_nom} value={c.ca_ht} max={maxCA} />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Statuts commandes */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-primary" /> Commandes par statut
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { key: 'brouillon', label: 'Brouillon', icon: FileText, color: 'text-muted-foreground' },
                  { key: 'confirmee', label: 'Confirmées', icon: CheckCircle, color: 'text-primary' },
                  { key: 'bl', label: 'BL', icon: Truck, color: 'text-amber-600' },
                  { key: 'facturee', label: 'Facturées', icon: FileText, color: 'text-green-600' },
                ].map(({ key, label, icon: Icon, color }) => (
                  <Link key={key} to={`/commandes?statut=${key}`}>
                    <div className="flex items-center gap-3 rounded-lg border p-3 hover:bg-muted/50 transition-colors">
                      <Icon className={`h-5 w-5 shrink-0 ${color}`} />
                      <div>
                        <p className="text-xs text-muted-foreground">{label}</p>
                        <p className="text-xl font-bold">{cmdParStatut[key]?.count ?? 0}</p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Statuts factures */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" /> Factures par statut
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {[
                  { key: 'emise', label: 'Émises', color: 'bg-primary' },
                  { key: 'partiellement_payee', label: 'Partiellement réglées', color: 'bg-amber-500' },
                  { key: 'payee', label: 'Payées', color: 'bg-green-500' },
                  { key: 'annulee', label: 'Annulées', color: 'bg-muted-foreground' },
                ].map(({ key, label, color }) => {
                  const s = factures.par_statut.find(x => x._id === key);
                  const count = s?.count ?? 0;
                  const total = factures.par_statut.reduce((a, x) => a + x.count, 0) || 1;
                  return (
                    <Link key={key} to={`/factures?statut=${key}`}>
                      <div className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-muted/50 transition-colors">
                        <div className={`h-2.5 w-2.5 rounded-full shrink-0 ${color}`} />
                        <span className="text-sm flex-1">{label}</span>
                        <Badge variant="secondary" className="text-xs">{count}</Badge>
                        <span className="text-xs text-muted-foreground w-10 text-right">
                          {Math.round((count / total) * 100)}%
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
