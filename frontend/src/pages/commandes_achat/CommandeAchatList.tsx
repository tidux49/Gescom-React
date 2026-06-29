import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, ShoppingBag, Clock, CheckCircle, Truck, XCircle, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface CommandeAchat {
  id: string;
  reference: string;
  fournisseur_nom: string;
  date_commande: string;
  date_livraison_prevue?: string;
  statut: string;
  total_ttc: number;
  total_ht: number;
}

const STATUTS: Record<string, { label: string; color: string; icon: any }> = {
  brouillon:    { label: 'Brouillon',    color: 'bg-gray-100 text-gray-600',    icon: Clock },
  confirmee:    { label: 'Confirmée',    color: 'bg-blue-100 text-blue-700',    icon: CheckCircle },
  en_livraison: { label: 'En livraison', color: 'bg-orange-100 text-orange-700', icon: Truck },
  receptionnee: { label: 'Réceptionnée', color: 'bg-green-100 text-green-700',  icon: Package },
  annulee:      { label: 'Annulée',      color: 'bg-red-100 text-red-700',      icon: XCircle },
};

export default function CommandeAchatList() {
  const [commandes, setCommandes] = useState<CommandeAchat[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [statut, setStatut] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ q, limit: '100' });
      if (statut) params.set('statut', statut);
      const res = await fetch(`/api/commandes-achat?${params}`);
      const data = await res.json();
      setCommandes(data.items ?? []);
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

  return (
    <div className="container mx-auto max-w-5xl px-6 py-8 space-y-6 animate-fade-in">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">Commandes fournisseurs</h1>
          <p className="text-muted-foreground text-sm mt-0.5">{total} commande{total !== 1 ? 's' : ''}</p>
        </div>
        <Link to="/commandes-achat/new">
          <Button><Plus className="h-4 w-4 mr-2" />Nouvelle commande</Button>
        </Link>
      </div>

      {/* Filtres */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Référence, fournisseur…" value={q}
                onChange={e => setQ(e.target.value)} className="pl-9" />
            </div>
            <div className="flex gap-2 flex-wrap">
              {[
                { value: '', label: 'Tous' },
                { value: 'brouillon', label: 'Brouillon' },
                { value: 'confirmee', label: 'Confirmée' },
                { value: 'en_livraison', label: 'En livraison' },
                { value: 'receptionnee', label: 'Réceptionné' },
              ].map(opt => (
                <Button key={opt.value} size="sm"
                  variant={statut === opt.value ? 'default' : 'outline'}
                  onClick={() => setStatut(opt.value)}
                  className="whitespace-nowrap"
                >
                  {opt.label}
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
          ) : commandes.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <ShoppingBag className="h-10 w-10 mx-auto text-muted-foreground/40" />
              <p className="text-muted-foreground text-sm">Aucune commande fournisseur</p>
              <Link to="/commandes-achat/new">
                <Button size="sm"><Plus className="h-4 w-4 mr-1" />Créer une commande</Button>
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[520px]">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground w-32">Référence</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Fournisseur</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell w-28">Date</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden lg:table-cell w-28">Livraison</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground w-28">Total TTC</th>
                    <th className="text-center px-4 py-3 font-medium text-muted-foreground w-32">Statut</th>
                    <th className="px-4 py-3 w-20" />
                  </tr>
                </thead>
                <tbody>
                  {commandes.map(c => {
                    const s = STATUTS[c.statut] ?? { label: c.statut, color: 'bg-gray-100 text-gray-600', icon: Clock };
                    const Icon = s.icon;
                    return (
                      <tr key={c.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3 font-mono text-xs font-medium whitespace-nowrap">{c.reference}</td>
                        <td className="px-4 py-3 font-medium">
                          <span className="line-clamp-1">{c.fournisseur_nom}</span>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground hidden md:table-cell whitespace-nowrap text-xs">{fmtDate(c.date_commande)}</td>
                        <td className="px-4 py-3 text-muted-foreground hidden lg:table-cell whitespace-nowrap text-xs">{fmtDate(c.date_livraison_prevue)}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold whitespace-nowrap">{fmt(c.total_ttc)} €</td>
                        <td className="px-4 py-3 text-center">
                          <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap', s.color)}>
                            <Icon className="h-3 w-3 shrink-0" />{s.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link to={`/commandes-achat/${c.id}`}>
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
