import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft, TrendingUp, TrendingDown, RefreshCw, Package,
  ClipboardList, Truck, ShoppingBag, AlertCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';
import AjustementModal from './AjustementModal';

interface Mouvement {
  id: string;
  type_mouvement: string;
  quantite: number;
  stock_avant: number;
  stock_apres: number;
  date_mouvement: string;
  origine: string;
  origine_reference: string;
  note: string;
}

interface ArticleInfo {
  id: string;
  code: string;
  designation: string;
  stock_actuel: number;
  stock_min: number;
  stock_max: number;
  unite: string;
}

const TYPE_CONFIG: Record<string, { label: string; icon: React.ElementType; color: string; bg: string }> = {
  entree:     { label: 'Entrée',     icon: TrendingUp,   color: 'text-green-600',  bg: 'bg-green-100 dark:bg-green-900/30' },
  sortie:     { label: 'Sortie',     icon: TrendingDown, color: 'text-red-600',    bg: 'bg-red-100 dark:bg-red-900/30' },
  inventaire: { label: 'Inventaire', icon: RefreshCw,    color: 'text-blue-600',   bg: 'bg-blue-100 dark:bg-blue-900/30' },
  ajustement: { label: 'Ajustement', icon: Package,      color: 'text-orange-600', bg: 'bg-orange-100 dark:bg-orange-900/30' },
  retour:     { label: 'Retour',     icon: TrendingUp,   color: 'text-purple-600', bg: 'bg-purple-100 dark:bg-purple-900/30' },
};

const ORIGINE_CONFIG: Record<string, { label: string; icon: React.ElementType }> = {
  BL:          { label: 'Bon de livraison', icon: Truck },
  CMD_ACHAT:   { label: 'Réception achat',  icon: ShoppingBag },
  INVENTAIRE:  { label: 'Inventaire',       icon: ClipboardList },
  MANUEL:      { label: 'Saisie manuelle',  icon: Package },
};

export default function MouvementsArticle() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<{ article: ArticleInfo | null; mouvements: Mouvement[]; total: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    const res = await fetch(`/api/stocks/${id}/mouvements?limit=100`);
    if (res.ok) setData(await res.json());
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [id]);

  const fmtDate = (d: string) => new Date(d).toLocaleDateString('fr-FR');
  const fmtQte = (n: number, u = '') => `${Math.abs(n).toLocaleString('fr-FR', { maximumFractionDigits: 3 })} ${u}`;

  if (loading) return <div className="flex justify-center py-20 text-muted-foreground animate-fade-in">Chargement…</div>;
  if (!data?.article) return <div className="flex justify-center py-20 text-destructive">Article introuvable</div>;

  const { article, mouvements, total } = data;

  return (
    <div className="container mx-auto max-w-4xl px-6 py-8 space-y-6 animate-fade-in">
      <Button variant="ghost" size="sm" onClick={() => navigate('/stocks')}>
        <ArrowLeft className="h-4 w-4 mr-2" />
        Retour aux stocks
      </Button>

      {/* Header article */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
            <Package className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">{article.designation}</h1>
            <p className="text-sm text-muted-foreground">{article.code}</p>
          </div>
        </div>
        <Button onClick={() => setShowModal(true)}>
          <TrendingUp className="h-4 w-4 mr-2" />
          Nouveau mouvement
        </Button>
      </div>

      {/* Stock actuel */}
      <div className="grid grid-cols-3 gap-4">
        <Card className={cn('border-none', article.stock_actuel <= 0 ? 'bg-destructive/5' : article.stock_actuel < article.stock_min && article.stock_min > 0 ? 'bg-orange-50 dark:bg-orange-950/20' : 'bg-green-50 dark:bg-green-950/20')}>
          <CardContent className="pt-4 pb-3 text-center">
            <p className="text-2xl font-bold">{article.stock_actuel.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}</p>
            <p className="text-xs text-muted-foreground">{article.unite} en stock</p>
          </CardContent>
        </Card>
        <Card className="border-none bg-muted/30">
          <CardContent className="pt-4 pb-3 text-center">
            <p className="text-2xl font-bold">{article.stock_min > 0 ? article.stock_min : '—'}</p>
            <p className="text-xs text-muted-foreground">Seuil minimum</p>
          </CardContent>
        </Card>
        <Card className="border-none bg-muted/30">
          <CardContent className="pt-4 pb-3 text-center">
            <p className="text-2xl font-bold">{article.stock_max > 0 ? article.stock_max : '—'}</p>
            <p className="text-xs text-muted-foreground">Seuil maximum</p>
          </CardContent>
        </Card>
      </div>

      {/* Historique mouvements */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Historique des mouvements</CardTitle>
          <CardDescription>{total} mouvement{total > 1 ? 's' : ''}</CardDescription>
        </CardHeader>
        <CardContent>
          {mouvements.length === 0 ? (
            <div className="flex flex-col items-center py-10 gap-3 text-muted-foreground">
              <ClipboardList className="h-10 w-10 opacity-30" />
              <p className="text-sm">Aucun mouvement enregistré</p>
            </div>
          ) : (
            <div className="space-y-2">
              {mouvements.map(mv => {
                const tc = TYPE_CONFIG[mv.type_mouvement] ?? { label: mv.type_mouvement, icon: Package, color: 'text-foreground', bg: 'bg-muted' };
                const oc = ORIGINE_CONFIG[mv.origine] ?? { label: mv.origine, icon: Package };
                const TIcon = tc.icon;
                const OIcon = oc.icon;
                const delta = mv.stock_apres - mv.stock_avant;

                return (
                  <div key={mv.id} className="flex items-start gap-3 p-3 rounded-lg hover:bg-muted/30 transition-colors border">
                    {/* Icône type */}
                    <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full', tc.bg)}>
                      <TIcon className={cn('h-4 w-4', tc.color)} />
                    </div>

                    {/* Contenu */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm">{tc.label}</span>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <OIcon className="h-3 w-3" />
                          {mv.origine_reference || oc.label}
                        </div>
                      </div>
                      {mv.note && <p className="text-xs text-muted-foreground mt-0.5 truncate">{mv.note}</p>}
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {fmtDate(mv.date_mouvement)} · avant : {fmtQte(mv.stock_avant, article.unite)}
                      </p>
                    </div>

                    {/* Quantité & stock après */}
                    <div className="text-right shrink-0">
                      <p className={cn('font-semibold text-sm', delta >= 0 ? 'text-green-600' : 'text-red-600')}>
                        {delta >= 0 ? '+' : ''}{delta.toLocaleString('fr-FR', { maximumFractionDigits: 3 })} {article.unite}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        → {fmtQte(mv.stock_apres, article.unite)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {showModal && (
        <AjustementModal
          article={article}
          onClose={() => setShowModal(false)}
          onSuccess={() => { setShowModal(false); fetchData(); }}
        />
      )}
    </div>
  );
}
