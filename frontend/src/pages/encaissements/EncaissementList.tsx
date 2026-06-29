import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search, Wallet, Scale, Trash2, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

interface Encaissement {
  id: string;
  reference: string;
  client_nom: string;
  client_id: string;
  date_encaissement: string;
  montant: number;
  mode_paiement: string;
  reference_banque: string;
  affectations: Array<{ facture_id: string; facture_numero: string; montant_affecte: number }>;
}

export default function EncaissementList() {
  const navigate = useNavigate();
  const [items,   setItems]   = useState<Encaissement[]>([]);
  const [total,   setTotal]   = useState(0);
  const [q,       setQ]       = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res  = await fetch(`/api/encaissements?q=${encodeURIComponent(q)}&limit=100`);
      const data = await res.json();
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
    } finally {
      setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const supprimer = async (enc: Encaissement) => {
    if (!confirm(`Supprimer ${enc.reference} ? Les factures affectées seront remises à leur état précédent.`)) return;
    const res = await fetch(`/api/encaissements/${enc.id}`, { method: 'DELETE' });
    if (res.ok) load();
    else { const d = await res.json(); alert(d.detail); }
  };

  const fmt     = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2 });
  const fmtDate = (s: string) => s ? new Date(s).toLocaleDateString('fr-FR') : '—';

  const totalMontant = items.reduce((s, e) => s + e.montant, 0);

  return (
    <div className="container mx-auto max-w-5xl px-6 py-8 space-y-6 animate-fade-in">

      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Encaissements</h1>
          <p className="text-muted-foreground text-sm mt-0.5">{total} règlement(s) enregistré(s)</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Link to="/encaissements/balance">
            <Button variant="outline" size="sm" className="gap-1.5">
              <Scale className="h-4 w-4" />Balance clients
            </Button>
          </Link>
          <Button onClick={() => navigate('/encaissements/new')}>
            <Plus className="h-4 w-4 mr-2" />Nouveau règlement
          </Button>
        </div>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground">Total encaissé</p>
            <p className="text-2xl font-bold font-mono text-primary mt-1">{fmt(totalMontant)} €</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground">Nombre de règlements</p>
            <p className="text-2xl font-bold mt-1">{total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground">Factures soldées</p>
            <p className="text-2xl font-bold mt-1 text-green-600">
              {items.reduce((s, e) => s + e.affectations.length, 0)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Recherche */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Référence, client, virement…"
              value={q}
              onChange={e => setQ(e.target.value)}
              className="pl-9"
            />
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
              <Wallet className="h-10 w-10 mx-auto text-muted-foreground/30" />
              <p className="text-muted-foreground text-sm">Aucun encaissement trouvé</p>
              <Button size="sm" onClick={() => navigate('/encaissements/new')}>
                <Plus className="h-4 w-4 mr-1" />Enregistrer un règlement
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[560px]">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground w-36">Référence</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Client</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell w-28">Date</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden lg:table-cell w-28">Mode</th>
                    <th className="text-center px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell w-24">Factures</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground w-32">Montant</th>
                    <th className="px-4 py-3 w-10" />
                  </tr>
                </thead>
                <tbody>
                  {items.map(enc => (
                    <tr key={enc.id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3">
                        <span className="font-mono text-xs font-semibold whitespace-nowrap">{enc.reference}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium line-clamp-1">{enc.client_nom}</div>
                        {enc.reference_banque && (
                          <div className="text-xs text-muted-foreground">Réf : {enc.reference_banque}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap hidden md:table-cell">
                        {fmtDate(enc.date_encaissement)}
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell">
                        {enc.mode_paiement ? (
                          <Badge variant="secondary" className="text-xs gap-1">
                            <CreditCard className="h-3 w-3" />{enc.mode_paiement}
                          </Badge>
                        ) : '—'}
                      </td>
                      <td className="px-4 py-3 text-center hidden sm:table-cell">
                        <Badge variant="outline" className="text-xs">
                          {enc.affectations.length} fact.
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-primary whitespace-nowrap">
                        {fmt(enc.montant)} €
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost" size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={() => supprimer(enc)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
