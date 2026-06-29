import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Package, Search, RefreshCw, AlertTriangle, TrendingUp, TrendingDown,
  BarChart3, Plus, ArrowRight, ClipboardList
} from 'lucide-react';
import { cn } from '@/lib/utils';
import AjustementModal from './AjustementModal';

interface StockItem {
  id: string;
  code: string;
  designation: string;
  famille_libelle: string;
  stock_actuel: number;
  stock_min: number;
  stock_max: number;
  unite: string;
  prix_achat_ht: number;
  valeur_stock: number;
  en_alerte: boolean;
}

export default function StockList() {
  const navigate = useNavigate();
  const [items, setItems] = useState<StockItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [alerteOnly, setAlerteOnly] = useState(false);
  const [selectedArticle, setSelectedArticle] = useState<StockItem | null>(null);
  const [showModal, setShowModal] = useState(false);

  const fetchStocks = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ limit: '200' });
    if (q) params.set('q', q);
    if (alerteOnly) params.set('alerte_seulement', 'true');
    const res = await fetch(`/api/stocks?${params}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.items || []);
      setTotal(data.total || 0);
    }
    setLoading(false);
  }, [q, alerteOnly]);

  useEffect(() => { fetchStocks(); }, [fetchStocks]);

  const nbAlertes = items.filter(i => i.en_alerte).length;
  const valeurTotale = items.reduce((s, i) => s + (i.valeur_stock || 0), 0);

  const fmt = (n: number) => n?.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' }) ?? '—';
  const fmtQte = (n: number, u: string) => `${(n ?? 0).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} ${u}`;

  return (
    <div className="container mx-auto max-w-6xl px-6 py-8 space-y-8 animate-fade-in">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-1">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
            <Package className="h-5 w-5 text-primary" />
          </div>
          <h1 className="text-2xl font-bold">Gestion des Stocks</h1>
        </div>
        <p className="text-muted-foreground text-sm ml-12">
          Suivi des niveaux, mouvements et alertes — comme dans l'onglet Stocks de GestionCo
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-none bg-primary/5">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <BarChart3 className="h-8 w-8 text-primary" />
              <div>
                <p className="text-2xl font-bold">{total}</p>
                <p className="text-xs text-muted-foreground">Articles en stock</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className={cn('border-none', nbAlertes > 0 ? 'bg-destructive/5' : 'bg-muted/30')}>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className={cn('h-8 w-8', nbAlertes > 0 ? 'text-destructive' : 'text-muted-foreground')} />
              <div>
                <p className="text-2xl font-bold">{nbAlertes}</p>
                <p className="text-xs text-muted-foreground">Alertes de réappro.</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-none bg-green-50 dark:bg-green-950/20">
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <TrendingUp className="h-8 w-8 text-green-600" />
              <div>
                <p className="text-2xl font-bold">{fmt(valeurTotale)}</p>
                <p className="text-xs text-muted-foreground">Valeur totale (PA)</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filtres */}
      <Card>
        <CardContent className="pt-5 pb-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Code, désignation…"
                value={q}
                onChange={e => setQ(e.target.value)}
                className="pl-9"
              />
            </div>
            <Button
              variant={alerteOnly ? 'destructive' : 'outline'}
              onClick={() => setAlerteOnly(!alerteOnly)}
            >
              <AlertTriangle className="h-4 w-4 mr-2" />
              Alertes seulement
              {nbAlertes > 0 && <Badge variant="outline" className="ml-2 text-xs">{nbAlertes}</Badge>}
            </Button>
            <Button variant="outline" onClick={() => navigate('/stocks/ajustement')}>
              <Plus className="h-4 w-4 mr-2" />
              Ajustement
            </Button>
            <Button variant="outline" onClick={fetchStocks} size="icon">
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Tableau */}
      {loading ? (
        <div className="flex justify-center py-16 text-muted-foreground">Chargement…</div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 gap-4">
            <Package className="h-12 w-12 text-muted-foreground/30" />
            <div className="text-center">
              <p className="font-medium">Aucun article en stock</p>
              <p className="text-sm text-muted-foreground mt-1">
                Créez des articles dans le catalogue, puis enregistrez des entrées de stock
              </p>
            </div>
            <Button variant="outline" onClick={() => navigate('/articles')}>
              <Package className="h-4 w-4 mr-2" />
              Aller au catalogue
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">Article</th>
                    <th className="px-4 py-3 text-right font-medium text-muted-foreground">Stock actuel</th>
                    <th className="px-4 py-3 text-right font-medium text-muted-foreground">Seuil min</th>
                    <th className="px-4 py-3 text-right font-medium text-muted-foreground">Seuil max</th>
                    <th className="px-4 py-3 text-right font-medium text-muted-foreground">Valeur (PA)</th>
                    <th className="px-4 py-3 text-center font-medium text-muted-foreground">État</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {items.map(item => (
                    <tr key={item.id}
                      className={cn(
                        'hover:bg-muted/30 transition-colors',
                        item.en_alerte && 'bg-destructive/5 hover:bg-destructive/10'
                      )}
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium">{item.designation}</p>
                        <p className="text-xs text-muted-foreground">{item.code}
                          {item.famille_libelle && ` · ${item.famille_libelle}`}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className={cn(
                          'font-semibold',
                          item.stock_actuel <= 0 ? 'text-destructive'
                            : item.en_alerte ? 'text-orange-600'
                              : 'text-foreground'
                        )}>
                          {fmtQte(item.stock_actuel, item.unite)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground">
                        {item.stock_min > 0 ? fmtQte(item.stock_min, item.unite) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground">
                        {item.stock_max > 0 ? fmtQte(item.stock_max, item.unite) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground text-xs">
                        {fmt(item.valeur_stock)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {item.stock_actuel <= 0 ? (
                          <Badge variant="destructive">Épuisé</Badge>
                        ) : item.en_alerte ? (
                          <Badge variant="destructive" className="bg-orange-500">Alerte</Badge>
                        ) : (
                          <Badge variant="secondary">OK</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1 justify-end">
                          <Button variant="ghost" size="icon" title="Mouvements"
                            onClick={() => navigate(`/stocks/${item.id}/mouvements`)}>
                            <ClipboardList className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" title="Ajustement"
                            onClick={() => { setSelectedArticle(item); setShowModal(true); }}>
                            <TrendingUp className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Modal ajustement rapide */}
      {showModal && selectedArticle && (
        <AjustementModal
          article={selectedArticle}
          onClose={() => { setShowModal(false); setSelectedArticle(null); }}
          onSuccess={() => { setShowModal(false); setSelectedArticle(null); fetchStocks(); }}
        />
      )}
    </div>
  );
}
