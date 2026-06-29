import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Package, AlertTriangle, TrendingUp, BarChart2, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface Article {
  id: string;
  code: string;
  designation: string;
  famille_code: string;
  famille_libelle: string;
  unite: string;
  taux_tva: number;
  prix_vente_ht: number;
  prix_vente_ttc: number;
  prix_achat_ht: number;
  stock_actuel: number;
  stock_min: number;
  stock_max: number;
  actif: boolean;
}

interface Stats {
  total: number;
  actifs: number;
  stock_bas: number;
  valeur_stock_achat: number;
  valeur_stock_vente: number;
}

interface Famille {
  id: string;
  code: string;
  libelle: string;
}

function stockBadge(article: Article) {
  if (article.stock_actuel <= 0) return <Badge variant="destructive">Rupture</Badge>;
  if (article.stock_min > 0 && article.stock_actuel < article.stock_min)
    return <Badge variant="destructive">Stock bas</Badge>;
  return <Badge variant="secondary" className="bg-green-100 text-green-700">OK</Badge>;
}

export default function ArticleList() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [familles, setFamilles] = useState<Famille[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [famille, setFamille] = useState('');
  const [stockBas, setStockBas] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchArticles = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ q, famille, limit: '100' });
      if (stockBas) params.set('stock_bas', 'true');
      const [listRes, statsRes] = await Promise.all([
        fetch(`/api/articles?${params}`),
        fetch('/api/articles/stats'),
      ]);
      const listData = await listRes.json();
      const statsData = await statsRes.json();
      setArticles(listData.items ?? []);
      setTotal(listData.total ?? 0);
      setStats(statsData);
    } finally {
      setLoading(false);
    }
  }, [q, famille, stockBas]);

  useEffect(() => {
    fetch('/api/familles-articles').then(r => r.json()).then(setFamilles);
  }, []);

  useEffect(() => {
    const timer = setTimeout(fetchArticles, 250);
    return () => clearTimeout(timer);
  }, [fetchArticles]);

  const fmt = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2 });

  return (
    <div className="container mx-auto max-w-5xl px-6 py-8 space-y-6 animate-fade-in">
      {/* Hero */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">Catalogue articles</h1>
          <p className="text-muted-foreground text-sm mt-0.5">{total} article{total !== 1 ? 's' : ''}</p>
        </div>
        <Link to="/articles/new">
          <Button><Plus className="h-4 w-4 mr-2" />Nouvel article</Button>
        </Link>
      </div>

      {/* KPIs */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Articles actifs', value: stats.actifs, icon: Package, color: 'text-primary' },
            { label: 'Stock bas / rupture', value: stats.stock_bas, icon: AlertTriangle, color: 'text-destructive' },
            { label: 'Valeur stock (achat)', value: `${fmt(stats.valeur_stock_achat)} €`, icon: BarChart2, color: 'text-blue-600' },
            { label: 'Valeur stock (vente)', value: `${fmt(stats.valeur_stock_vente)} €`, icon: TrendingUp, color: 'text-green-600' },
          ].map(({ label, value, icon: Icon, color }) => (
            <Card key={label}>
              <CardContent className="pt-4 pb-3">
                <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
                  <Icon className={cn('h-3.5 w-3.5', color)} />
                  {label}
                </div>
                <div className="text-xl font-bold">{value}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Filtres */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher (code, désignation…)"
                value={q}
                onChange={e => setQ(e.target.value)}
                className="pl-9"
              />
            </div>
            <select
              value={famille}
              onChange={e => setFamille(e.target.value)}
              className="rounded-md border border-input bg-background px-3 py-2 text-sm min-w-[160px]"
            >
              <option value="">Toutes familles</option>
              {familles.map(f => (
                <option key={f.id} value={f.code}>{f.libelle}</option>
              ))}
            </select>
            <Button
              variant={stockBas ? 'default' : 'outline'}
              onClick={() => setStockBas(!stockBas)}
              className="shrink-0"
            >
              <AlertTriangle className="h-4 w-4 mr-2" />
              Stock bas
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-16 text-center text-muted-foreground text-sm">Chargement…</div>
          ) : articles.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <Package className="h-10 w-10 mx-auto text-muted-foreground/40" />
              <p className="text-muted-foreground text-sm">Aucun article trouvé</p>
              <Link to="/articles/new">
                <Button size="sm"><Plus className="h-4 w-4 mr-1" />Créer un article</Button>
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[540px]">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground w-24">Code</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Désignation</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell w-32">Famille</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground w-24">PV HT</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground w-24">Stock</th>
                    <th className="text-center px-4 py-3 font-medium text-muted-foreground w-24">État</th>
                    <th className="px-4 py-3 w-24" />
                  </tr>
                </thead>
                <tbody>
                  {articles.map(a => (
                    <tr key={a.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground truncate max-w-[80px]">{a.code}</td>
                      <td className="px-4 py-3 font-medium">
                        <span className="line-clamp-1">{a.designation}</span>
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        {a.famille_libelle ? (
                          <Badge variant="outline" className="text-xs truncate max-w-[120px] block">{a.famille_libelle}</Badge>
                        ) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs whitespace-nowrap">{fmt(a.prix_vente_ht)} €</td>
                      <td className="px-4 py-3 text-right font-mono whitespace-nowrap">
                        <span className={cn(
                          a.stock_actuel <= 0 ? 'text-destructive' :
                          a.stock_min > 0 && a.stock_actuel < a.stock_min ? 'text-orange-600' : ''
                        )}>
                          {a.stock_actuel} {a.unite}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">{stockBadge(a)}</td>
                      <td className="px-4 py-3 text-right">
                        <Link to={`/articles/${a.id}/edit`}>
                          <Button variant="ghost" size="sm">Modifier</Button>
                        </Link>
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
