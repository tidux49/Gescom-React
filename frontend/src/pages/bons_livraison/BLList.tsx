import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Truck, Plus, Search, RefreshCw, FileText, CheckCircle,
  ClipboardList, ArrowRight, Package
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface BL {
  id: string;
  reference: string;
  commande_reference: string;
  client_nom: string;
  date_bl: string;
  date_livraison?: string;
  statut: string;
  total_ttc: number;
  nb_colis: number;
  transporteur: string;
  facture_reference?: string;
}

const STATUTS: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  brouillon:  { label: 'Brouillon',  variant: 'outline' },
  valide:     { label: 'Validé',     variant: 'secondary' },
  transfere:  { label: 'Facturé',    variant: 'default' },
  annule:     { label: 'Annulé',     variant: 'destructive' },
};

export default function BLList() {
  const navigate = useNavigate();
  const [bls, setBls] = useState<BL[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statut, setStatut] = useState('');

  const fetchBls = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ limit: '50' });
    if (q) params.set('q', q);
    if (statut) params.set('statut', statut);
    const res = await fetch(`/api/bons-livraison?${params}`);
    if (res.ok) {
      const data = await res.json();
      setBls(data.items || []);
      setTotal(data.total || 0);
    }
    setLoading(false);
  }, [q, statut]);

  useEffect(() => { fetchBls(); }, [fetchBls]);

  const formatDate = (d?: string) => d
    ? new Date(d).toLocaleDateString('fr-FR')
    : '—';

  const formatMoney = (n: number) =>
    n?.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' }) ?? '—';

  return (
    <div className="container mx-auto max-w-6xl px-6 py-8 space-y-8 animate-fade-in">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <Truck className="h-5 w-5 text-primary" />
            </div>
            <h1 className="text-2xl font-bold">Bons de Livraison</h1>
          </div>
          <p className="text-muted-foreground text-sm ml-12">
            {total} bon{total > 1 ? 's' : ''} — chaîne : Commande → <strong>BL</strong> → Facture
          </p>
        </div>
        <Button onClick={() => navigate('/bons-livraison/new')}>
          <Plus className="h-4 w-4 mr-2" />
          Nouveau BL
        </Button>
      </div>

      {/* Filtres */}
      <Card>
        <CardContent className="pt-5 pb-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Référence, client…"
                value={q}
                onChange={e => setQ(e.target.value)}
                className="pl-9"
              />
            </div>
            <select
              value={statut}
              onChange={e => setStatut(e.target.value)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm min-w-[140px]"
            >
              <option value="">Tous les statuts</option>
              {Object.entries(STATUTS).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
            <Button variant="outline" onClick={fetchBls} size="icon">
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Liste */}
      {loading ? (
        <div className="flex justify-center py-16 text-muted-foreground">Chargement…</div>
      ) : bls.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 gap-4">
            <Truck className="h-12 w-12 text-muted-foreground/30" />
            <div className="text-center">
              <p className="font-medium">Aucun bon de livraison</p>
              <p className="text-sm text-muted-foreground mt-1">
                Créez un BL depuis une commande ou manuellement
              </p>
            </div>
            <Button onClick={() => navigate('/bons-livraison/new')}>
              <Plus className="h-4 w-4 mr-2" />
              Nouveau BL
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {bls.map(bl => {
            const s = STATUTS[bl.statut] ?? { label: bl.statut, variant: 'outline' as const };
            return (
              <Card key={bl.id} className="hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => navigate(`/bons-livraison/${bl.id}`)}>
                <CardContent className="p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    {/* Colonne gauche */}
                    <div className="flex items-start gap-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <Package className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold">{bl.reference}</span>
                          <Badge variant={s.variant}>{s.label}</Badge>
                          {bl.commande_reference && (
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <ClipboardList className="h-3 w-3" />
                              {bl.commande_reference}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mt-0.5">{bl.client_nom}</p>
                        <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                          <span>BL : {formatDate(bl.date_bl)}</span>
                          {bl.date_livraison && (
                            <span>Livraison : {formatDate(bl.date_livraison)}</span>
                          )}
                          {bl.nb_colis > 0 && (
                            <span>{bl.nb_colis} colis</span>
                          )}
                          {bl.transporteur && (
                            <span className="flex items-center gap-1">
                              <Truck className="h-3 w-3" />
                              {bl.transporteur}
                            </span>
                          )}
                        </div>
                        {bl.facture_reference && (
                          <div className="flex items-center gap-1 mt-1 text-xs text-primary">
                            <FileText className="h-3 w-3" />
                            Facture : {bl.facture_reference}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Colonne droite */}
                    <div className="flex items-center gap-4 ml-14 sm:ml-0">
                      <div className="text-right">
                        <p className="font-semibold">{formatMoney(bl.total_ttc)}</p>
                        <p className="text-xs text-muted-foreground">TTC</p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
