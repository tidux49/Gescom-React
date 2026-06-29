import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus, Search, FileCheck, Clock, CheckCircle, XCircle,
  AlertTriangle, ArrowRight, Copy,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface Devis {
  id: string;
  reference: string;
  client_nom: string;
  objet: string;
  date_devis: string;
  date_validite?: string;
  statut: string;
  transfere: boolean;
  commande_id?: string;
  total_ht: number;
  total_ttc: number;
}

const STATUTS: Record<string, { label: string; color: string; icon: any }> = {
  brouillon: { label: 'Brouillon',  color: 'bg-gray-100 text-gray-600',    icon: Clock },
  envoye:    { label: 'Envoyé',     color: 'bg-blue-100 text-blue-700',    icon: FileCheck },
  accepte:   { label: 'Accepté',    color: 'bg-green-100 text-green-700',  icon: CheckCircle },
  refuse:    { label: 'Refusé',     color: 'bg-red-100 text-red-700',      icon: XCircle },
  expire:    { label: 'Expiré',     color: 'bg-orange-100 text-orange-700', icon: AlertTriangle },
};

const FILTRES = [
  { value: '',         label: 'Tous' },
  { value: 'brouillon', label: 'Brouillon' },
  { value: 'envoye',   label: 'Envoyés' },
  { value: 'accepte',  label: 'Acceptés' },
  { value: 'refuse',   label: 'Refusés' },
  { value: 'expire',   label: 'Expirés' },
];

export default function DevisList() {
  const navigate = useNavigate();
  const [items, setItems] = useState<Devis[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [statut, setStatut] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ q, limit: '100' });
      if (statut) params.set('statut', statut);
      const res = await fetch(`/api/devis?${params}`);
      const data = await res.json();
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
    } finally {
      setLoading(false);
    }
  }, [q, statut]);

  useEffect(() => {
    const t = setTimeout(fetchData, 250);
    return () => clearTimeout(t);
  }, [fetchData]);

  const fmt = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2 });
  const fmtDate = (s?: string) => s ? new Date(s).toLocaleDateString('fr-FR') : '—';

  const isExpired = (d: Devis) =>
    d.date_validite && d.statut === 'envoye' &&
    new Date(d.date_validite) < new Date();

  // Compteurs par statut
  const counts = items.reduce((acc, d) => {
    acc[d.statut] = (acc[d.statut] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="container mx-auto max-w-5xl px-6 py-8 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Devis</h1>
          <p className="text-muted-foreground text-sm mt-0.5">{total} devis</p>
        </div>
        <Button onClick={() => navigate('/devis/new')}>
          <Plus className="h-4 w-4 mr-2" />Nouveau devis
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { key: 'brouillon', label: 'Brouillons', color: 'text-gray-600' },
          { key: 'envoye',    label: 'Envoyés',    color: 'text-blue-600' },
          { key: 'accepte',   label: 'Acceptés',   color: 'text-green-600' },
          { key: 'refuse',    label: 'Refusés',    color: 'text-red-600' },
        ].map(({ key, label, color }) => (
          <Card key={key} className="cursor-pointer hover:border-primary/30 transition-colors"
            onClick={() => setStatut(statut === key ? '' : key)}>
            <CardContent className="pt-4 pb-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className={cn('text-2xl font-bold mt-1', color)}>{counts[key] ?? 0}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filtres */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Référence, client, objet…" value={q}
                onChange={e => setQ(e.target.value)} className="pl-9" />
            </div>
            <div className="flex gap-2 flex-wrap">
              {FILTRES.map(f => (
                <Button key={f.value} size="sm"
                  variant={statut === f.value ? 'default' : 'outline'}
                  onClick={() => setStatut(f.value)}
                  className="whitespace-nowrap">
                  {f.label}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Liste */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-16 text-center text-muted-foreground text-sm">Chargement…</div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <FileCheck className="h-10 w-10 mx-auto text-muted-foreground/40" />
              <p className="text-muted-foreground text-sm">Aucun devis trouvé</p>
              <Button size="sm" onClick={() => navigate('/devis/new')}>
                <Plus className="h-4 w-4 mr-1" />Créer un devis
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[560px]">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground w-36">Référence</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Client / Objet</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell w-28">Date</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden lg:table-cell w-28">Validité</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground w-28">Total TTC</th>
                    <th className="text-center px-4 py-3 font-medium text-muted-foreground w-28">Statut</th>
                    <th className="px-4 py-3 w-24" />
                  </tr>
                </thead>
                <tbody>
                  {items.map(d => {
                    const s = STATUTS[d.statut] ?? STATUTS.brouillon;
                    const Icon = s.icon;
                    const expired = isExpired(d);
                    return (
                      <tr key={d.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs font-semibold whitespace-nowrap">{d.reference}</span>
                          {d.transfere && (
                            <span className="ml-2 inline-flex items-center gap-0.5 text-xs text-green-700 font-medium whitespace-nowrap">
                              <ArrowRight className="h-3 w-3" />CMD
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium line-clamp-1">{d.client_nom}</div>
                          {d.objet && <div className="text-xs text-muted-foreground line-clamp-1">{d.objet}</div>}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground text-xs whitespace-nowrap hidden md:table-cell">
                          {fmtDate(d.date_devis)}
                        </td>
                        <td className="px-4 py-3 hidden lg:table-cell">
                          <span className={cn('text-xs whitespace-nowrap', expired ? 'text-destructive font-medium' : 'text-muted-foreground')}>
                            {d.date_validite ? fmtDate(d.date_validite) : '—'}
                            {expired && ' ⚠'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold whitespace-nowrap">
                          {fmt(d.total_ttc)} €
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap', s.color)}>
                            <Icon className="h-3 w-3 shrink-0" />{s.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link to={`/devis/${d.id}`}>
                            <Button variant="ghost" size="sm">Détail</Button>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
