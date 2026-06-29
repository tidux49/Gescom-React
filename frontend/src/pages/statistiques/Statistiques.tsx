import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3, Package, Users, TrendingUp,
  ArrowDownToLine, ArrowUpFromLine, Search,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

// ─── Types ────────────────────────────────────────────────────────────────────

interface MoisData { mois: number; label: string; n: number; n1: number; n2: number; }
interface CaMensuel {
  annee_n: number; annee_n1: number; annee_n2: number;
  mois: MoisData[];
  total_n: number; total_n1: number; total_n2: number;
}
interface Article {
  reference: string; designation: string;
  ca_ht: number; quantite: number; nb_lignes: number;
}
interface Client {
  client_id: string; client_nom: string;
  ca_ht: number; ca_ttc: number; nb_factures: number; panier_moyen: number;
}
interface Mouvement {
  date: string; sens: string; type: string; type_doc: string;
  reference_doc: string; designation: string; article_ref: string;
  quantite: number; unite: string; tiers: string;
}
interface ArticleRef { code: string; designation: string; }

// ─── SVG Bar Chart (CA mensuel) ───────────────────────────────────────────────

function CaChart({ data }: { data: MoisData[] }) {
  const maxVal = Math.max(...data.flatMap(d => [d.n, d.n1, d.n2]), 1);
  const H = 180;
  const BAR_W = 11;
  const GAP   = 2;
  const GROUP  = BAR_W * 3 + GAP * 4 + 8; // group width + inter-group gap
  const PAD_L  = 54;
  const W      = PAD_L + 12 * GROUP + 4;

  const fmt = (v: number) =>
    v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M`
    : v >= 1000    ? `${(v / 1000).toFixed(0)}k`
    : v.toFixed(0);

  const ticks = [0.25, 0.5, 0.75, 1.0].map(f => ({
    y:     H - Math.round(f * H),
    label: fmt(maxVal * f),
  }));

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${W} ${H + 32}`}
        className="w-full min-w-[560px] select-none"
        style={{ fontFamily: 'inherit' }}
      >
        {/* Gridlines & Y labels */}
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={PAD_L} x2={W - 4} y1={t.y} y2={t.y} stroke="#e5e7eb" strokeWidth={0.8} />
            <text x={PAD_L - 5} y={t.y + 3.5} textAnchor="end" fontSize={9} fill="#9ca3af">{t.label}</text>
          </g>
        ))}

        {/* Bars */}
        {data.map((d, i) => {
          const bx   = PAD_L + i * GROUP + GAP * 2;
          const n2H  = (d.n2 / maxVal) * H;
          const n1H  = (d.n1 / maxVal) * H;
          const nH   = (d.n  / maxVal) * H;
          return (
            <g key={i}>
              {/* N-2 gris */}
              <rect x={bx}                  y={H - n2H} width={BAR_W} height={n2H} fill="#e5e7eb" rx={2} />
              {/* N-1 indigo clair */}
              <rect x={bx + BAR_W + GAP}    y={H - n1H} width={BAR_W} height={n1H} fill="#a5b4fc" rx={2} />
              {/* N  indigo */}
              <rect x={bx + 2*(BAR_W+GAP)} y={H - nH}  width={BAR_W} height={nH}  fill="#6366f1" rx={2} />
              {/* Mois label */}
              <text
                x={bx + BAR_W + GAP / 2}
                y={H + 14}
                textAnchor="middle"
                fontSize={9}
                fill="#6b7280"
              >
                {d.label}
              </text>
            </g>
          );
        })}

        {/* Baseline */}
        <line x1={PAD_L} x2={W - 4} y1={H} y2={H} stroke="#d1d5db" strokeWidth={1} />
      </svg>
    </div>
  );
}

// ─── Horizontal progress bar ──────────────────────────────────────────────────

function HBar({ value, max, color = 'bg-primary' }: { value: number; max: number; color?: string }) {
  const pct = max > 0 ? Math.max(2, (value / max) * 100) : 2;
  return (
    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
      <div className={cn('h-full rounded-full', color)} style={{ width: `${pct}%` }} />
    </div>
  );
}

// ─── Tabs config ──────────────────────────────────────────────────────────────

const TABS = [
  { key: 'ca',       label: 'CA Mensuel',    icon: BarChart3 },
  { key: 'articles', label: 'Top Articles',  icon: Package },
  { key: 'clients',  label: 'Top Clients',   icon: Users },
  { key: 'stock',    label: 'Mouvements',    icon: TrendingUp },
];

const PERIODES = [
  { value: 3,  label: '3 mois' },
  { value: 6,  label: '6 mois' },
  { value: 12, label: '12 mois' },
  { value: 24, label: '24 mois' },
];

// ─── Page principale ──────────────────────────────────────────────────────────

export default function Statistiques() {
  const [tab,           setTab]           = useState('ca');
  const [periode,       setPeriode]       = useState(12);
  const [articleSearch, setArticleSearch] = useState('');

  const [ca,           setCa]           = useState<CaMensuel | null>(null);
  const [topArticles,  setTopArticles]  = useState<Article[]>([]);
  const [topClients,   setTopClients]   = useState<Client[]>([]);
  const [mouvements,   setMouvements]   = useState<Mouvement[]>([]);
  const [articlesRef,  setArticlesRef]  = useState<ArticleRef[]>([]);
  const [loading,      setLoading]      = useState(false);

  const fmt     = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2 });
  const fmtDate = (s: string) => s ? new Date(s).toLocaleDateString('fr-FR') : '—';

  // ── CA mensuel
  useEffect(() => {
    if (tab !== 'ca') return;
    setLoading(true);
    fetch('/api/stats/ca-mensuel')
      .then(r => r.json())
      .then(d => { setCa(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [tab]);

  // ── Top articles
  useEffect(() => {
    if (tab !== 'articles') return;
    setLoading(true);
    fetch(`/api/stats/top-articles?limit=15&mois=${periode}`)
      .then(r => r.json())
      .then(d => { setTopArticles(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [tab, periode]);

  // ── Top clients
  useEffect(() => {
    if (tab !== 'clients') return;
    setLoading(true);
    fetch(`/api/stats/top-clients?limit=15&mois=${periode}`)
      .then(r => r.json())
      .then(d => { setTopClients(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [tab, periode]);

  // ── Mouvements stock
  useEffect(() => {
    if (tab !== 'stock') return;
    setLoading(true);
    fetch(`/api/stats/stock-mouvements?article=${encodeURIComponent(articleSearch)}`)
      .then(r => r.json())
      .then(d => {
        setMouvements(d.mouvements ?? []);
        setArticlesRef(d.articles ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [tab, articleSearch]);

  return (
    <div className="container mx-auto max-w-6xl px-6 py-8 space-y-6 animate-fade-in">

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Statistiques</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Analyses de performance commerciale</p>
      </div>

      {/* Navigation onglets */}
      <div className="flex flex-wrap gap-2">
        {TABS.map(({ key, label, icon: Icon }) => (
          <Button key={key} size="sm"
            variant={tab === key ? 'default' : 'outline'}
            onClick={() => setTab(key)}
            className="gap-1.5">
            <Icon className="h-3.5 w-3.5" />{label}
          </Button>
        ))}
      </div>

      {/* ════════════════════════════════════════
          Onglet 1 — CA Mensuel
      ════════════════════════════════════════ */}
      {tab === 'ca' && (
        <div className="space-y-6">
          {loading || !ca ? (
            <Card>
              <CardContent className="py-20 text-center text-muted-foreground text-sm">Chargement…</CardContent>
            </Card>
          ) : (
            <>
              {/* KPI cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { label: `CA ${ca.annee_n} (HT)`,  value: ca.total_n,  cls: 'text-primary',           bg: 'border-primary/20 bg-primary/5' },
                  { label: `CA ${ca.annee_n1} (HT)`, value: ca.total_n1, cls: 'text-indigo-500',        bg: 'border-indigo-100 bg-indigo-50/50' },
                  { label: `CA ${ca.annee_n2} (HT)`, value: ca.total_n2, cls: 'text-muted-foreground',  bg: '' },
                ].map(({ label, value, cls, bg }) => (
                  <Card key={label} className={bg}>
                    <CardContent className="pt-4 pb-3">
                      <p className="text-xs text-muted-foreground">{label}</p>
                      <p className={cn('text-2xl font-bold font-mono mt-1 truncate', cls)}>{fmt(value)} €</p>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Graphique */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <CardTitle className="text-base">Chiffre d'affaires mensuel HT</CardTitle>
                    <div className="flex items-center gap-4 text-xs text-muted-foreground shrink-0">
                      <span className="flex items-center gap-1.5">
                        <span className="inline-block h-2.5 w-5 rounded bg-[#e5e7eb]" />{ca.annee_n2}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="inline-block h-2.5 w-5 rounded bg-[#a5b4fc]" />{ca.annee_n1}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="inline-block h-2.5 w-5 rounded bg-[#6366f1]" />{ca.annee_n}
                      </span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pb-6">
                  <CaChart data={ca.mois} />
                </CardContent>
              </Card>

              {/* Tableau détaillé */}
              <Card>
                <CardHeader><CardTitle className="text-base">Détail par mois</CardTitle></CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm min-w-[500px]">
                      <thead>
                        <tr className="border-b bg-muted/40">
                          <th className="text-left   px-4 py-2.5 font-medium text-muted-foreground">Mois</th>
                          <th className="text-right  px-4 py-2.5 font-medium text-muted-foreground">{ca.annee_n2}</th>
                          <th className="text-right  px-4 py-2.5 font-medium text-indigo-500">{ca.annee_n1}</th>
                          <th className="text-right  px-4 py-2.5 font-medium text-primary">{ca.annee_n}</th>
                          <th className="text-right  px-4 py-2.5 font-medium text-muted-foreground hidden sm:table-cell">Évol. N/N-1</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ca.mois.map(m => {
                          const evol = m.n1 > 0 ? ((m.n - m.n1) / m.n1) * 100 : null;
                          return (
                            <tr key={m.mois} className="border-b last:border-0 hover:bg-muted/20">
                              <td className="px-4 py-2.5 font-medium">{m.label}</td>
                              <td className="px-4 py-2.5 text-right font-mono text-xs text-muted-foreground whitespace-nowrap">{fmt(m.n2)} €</td>
                              <td className="px-4 py-2.5 text-right font-mono text-xs whitespace-nowrap">{fmt(m.n1)} €</td>
                              <td className="px-4 py-2.5 text-right font-mono text-sm font-semibold text-primary whitespace-nowrap">{fmt(m.n)} €</td>
                              <td className="px-4 py-2.5 text-right text-xs whitespace-nowrap hidden sm:table-cell">
                                {evol !== null ? (
                                  <span className={evol >= 0 ? 'text-green-600 font-medium' : 'text-destructive font-medium'}>
                                    {evol >= 0 ? '+' : ''}{evol.toFixed(1)} %
                                  </span>
                                ) : <span className="text-muted-foreground">—</span>}
                              </td>
                            </tr>
                          );
                        })}
                        {/* Ligne total */}
                        <tr className="border-t-2 bg-muted/30 font-semibold">
                          <td className="px-4 py-2.5">Total</td>
                          <td className="px-4 py-2.5 text-right font-mono text-xs text-muted-foreground whitespace-nowrap">{fmt(ca.total_n2)} €</td>
                          <td className="px-4 py-2.5 text-right font-mono text-xs whitespace-nowrap">{fmt(ca.total_n1)} €</td>
                          <td className="px-4 py-2.5 text-right font-mono text-sm text-primary whitespace-nowrap">{fmt(ca.total_n)} €</td>
                          <td className="px-4 py-2.5 text-right text-xs whitespace-nowrap hidden sm:table-cell">
                            {ca.total_n1 > 0 ? (() => {
                              const pct = (ca.total_n - ca.total_n1) / ca.total_n1 * 100;
                              return (
                                <span className={pct >= 0 ? 'text-green-600 font-medium' : 'text-destructive font-medium'}>
                                  {pct >= 0 ? '+' : ''}{pct.toFixed(1)} %
                                </span>
                              );
                            })() : <span className="text-muted-foreground">—</span>}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════
          Onglet 2 — Top Articles
      ════════════════════════════════════════ */}
      {tab === 'articles' && (
        <div className="space-y-4">
          {/* Filtre période */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm text-muted-foreground">Période :</span>
            {PERIODES.map(p => (
              <Button key={p.value} size="sm"
                variant={periode === p.value ? 'default' : 'outline'}
                onClick={() => setPeriode(p.value)}>
                {p.label}
              </Button>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Top articles par CA HT</CardTitle>
              <CardDescription>Sur les {periode} derniers mois · issu des factures émises</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <div className="py-16 text-center text-muted-foreground text-sm">Chargement…</div>
              ) : topArticles.length === 0 ? (
                <div className="py-16 text-center">
                  <Package className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
                  <p className="text-muted-foreground text-sm">Aucune donnée disponible pour cette période</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm min-w-[480px]">
                    <thead>
                      <tr className="border-b bg-muted/40">
                        <th className="text-center px-4 py-2.5 font-medium text-muted-foreground w-8">#</th>
                        <th className="text-left   px-4 py-2.5 font-medium text-muted-foreground hidden sm:table-cell w-24">Réf.</th>
                        <th className="text-left   px-4 py-2.5 font-medium text-muted-foreground">Désignation</th>
                        <th className="text-right  px-4 py-2.5 font-medium text-muted-foreground w-24 hidden md:table-cell">Qté</th>
                        <th className="text-right  px-4 py-2.5 font-medium text-muted-foreground w-36">CA HT</th>
                        <th className="px-4 py-2.5 w-32 hidden lg:table-cell" />
                      </tr>
                    </thead>
                    <tbody>
                      {topArticles.map((a, i) => {
                        const maxCA = topArticles[0]?.ca_ht || 1;
                        return (
                          <tr key={i} className="border-b last:border-0 hover:bg-muted/20">
                            <td className="px-4 py-2.5 text-center text-muted-foreground text-xs font-mono">{i + 1}</td>
                            <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground whitespace-nowrap hidden sm:table-cell">
                              {a.reference || '—'}
                            </td>
                            <td className="px-4 py-2.5 font-medium line-clamp-1">{a.designation}</td>
                            <td className="px-4 py-2.5 text-right font-mono text-xs whitespace-nowrap hidden md:table-cell">
                              {a.quantite.toLocaleString('fr-FR')}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-semibold text-primary whitespace-nowrap">
                              {fmt(a.ca_ht)} €
                            </td>
                            <td className="px-4 py-2.5 hidden lg:table-cell pr-6">
                              <HBar value={a.ca_ht} max={maxCA} />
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
      )}

      {/* ════════════════════════════════════════
          Onglet 3 — Top Clients
      ════════════════════════════════════════ */}
      {tab === 'clients' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm text-muted-foreground">Période :</span>
            {PERIODES.map(p => (
              <Button key={p.value} size="sm"
                variant={periode === p.value ? 'default' : 'outline'}
                onClick={() => setPeriode(p.value)}>
                {p.label}
              </Button>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Top clients par CA TTC</CardTitle>
              <CardDescription>Sur les {periode} derniers mois · issu des factures émises</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <div className="py-16 text-center text-muted-foreground text-sm">Chargement…</div>
              ) : topClients.length === 0 ? (
                <div className="py-16 text-center">
                  <Users className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
                  <p className="text-muted-foreground text-sm">Aucune donnée disponible pour cette période</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm min-w-[520px]">
                    <thead>
                      <tr className="border-b bg-muted/40">
                        <th className="text-center px-4 py-2.5 font-medium text-muted-foreground w-8">#</th>
                        <th className="text-left   px-4 py-2.5 font-medium text-muted-foreground">Client</th>
                        <th className="text-center px-4 py-2.5 font-medium text-muted-foreground hidden sm:table-cell w-24">Factures</th>
                        <th className="text-right  px-4 py-2.5 font-medium text-muted-foreground hidden md:table-cell w-36">Panier moyen</th>
                        <th className="text-right  px-4 py-2.5 font-medium text-muted-foreground w-36">CA TTC</th>
                        <th className="px-4 py-2.5 w-40 hidden lg:table-cell" />
                      </tr>
                    </thead>
                    <tbody>
                      {topClients.map((c, i) => {
                        const maxCA   = topClients[0]?.ca_ttc || 1;
                        const totalCA = topClients.reduce((s, x) => s + x.ca_ttc, 0);
                        const part    = totalCA > 0 ? (c.ca_ttc / totalCA) * 100 : 0;
                        return (
                          <tr key={c.client_id || i} className="border-b last:border-0 hover:bg-muted/20">
                            <td className="px-4 py-2.5 text-center text-muted-foreground text-xs font-mono">{i + 1}</td>
                            <td className="px-4 py-2.5">
                              {c.client_id ? (
                                <Link to={`/clients/${c.client_id}`}
                                  className="font-medium hover:text-primary hover:underline">
                                  {c.client_nom}
                                </Link>
                              ) : (
                                <span className="font-medium">{c.client_nom}</span>
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-center hidden sm:table-cell">
                              <Badge variant="secondary" className="text-xs">{c.nb_factures}</Badge>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-xs text-muted-foreground whitespace-nowrap hidden md:table-cell">
                              {fmt(c.panier_moyen)} €
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-semibold text-primary whitespace-nowrap">
                              {fmt(c.ca_ttc)} €
                            </td>
                            <td className="px-4 py-2.5 hidden lg:table-cell pr-4">
                              <div className="flex items-center gap-2">
                                <HBar value={c.ca_ttc} max={maxCA} color="bg-indigo-500" />
                                <span className="text-xs text-muted-foreground whitespace-nowrap w-10 text-right">
                                  {part.toFixed(1)} %
                                </span>
                              </div>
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
      )}

      {/* ════════════════════════════════════════
          Onglet 4 — Mouvements de stock
      ════════════════════════════════════════ */}
      {tab === 'stock' && (
        <div className="space-y-4">
          {/* Recherche article */}
          <Card>
            <CardContent className="pt-4 pb-4 space-y-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Rechercher un article</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Référence ou désignation…"
                    value={articleSearch}
                    onChange={e => setArticleSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
              {/* Pills raccourcis */}
              {articlesRef.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {articlesRef.slice(0, 24).map(a => (
                    <button
                      key={a.code}
                      onClick={() => setArticleSearch(a.code)}
                      title={a.designation}
                      className={cn(
                        'inline-flex items-center rounded-md border px-2 py-0.5 text-xs transition-colors',
                        articleSearch === a.code
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'text-muted-foreground hover:border-primary/50 hover:text-foreground',
                      )}>
                      {a.code}
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Résultats */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Mouvements de stock</CardTitle>
              <CardDescription>
                {articleSearch
                  ? `${mouvements.length} mouvement(s) pour « ${articleSearch} »`
                  : 'Saisissez une référence ou désignation pour afficher les entrées / sorties'}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <div className="py-16 text-center text-muted-foreground text-sm">Chargement…</div>
              ) : !articleSearch ? (
                <div className="py-16 text-center space-y-2">
                  <TrendingUp className="h-10 w-10 mx-auto text-muted-foreground/30" />
                  <p className="text-muted-foreground text-sm">
                    Recherchez un article pour voir ses entrées et sorties
                  </p>
                </div>
              ) : mouvements.length === 0 ? (
                <div className="py-16 text-center text-muted-foreground text-sm">
                  Aucun mouvement trouvé pour « {articleSearch} »
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm min-w-[520px]">
                    <thead>
                      <tr className="border-b bg-muted/40">
                        <th className="text-left   px-4 py-2.5 font-medium text-muted-foreground w-28">Date</th>
                        <th className="text-center px-4 py-2.5 font-medium text-muted-foreground w-24">Type</th>
                        <th className="text-left   px-4 py-2.5 font-medium text-muted-foreground">Document</th>
                        <th className="text-left   px-4 py-2.5 font-medium text-muted-foreground hidden md:table-cell">Tiers</th>
                        <th className="text-right  px-4 py-2.5 font-medium text-muted-foreground w-24">Quantité</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mouvements.map((m, i) => (
                        <tr key={i} className="border-b last:border-0 hover:bg-muted/20">
                          <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                            {fmtDate(m.date)}
                          </td>
                          <td className="px-4 py-2.5 text-center">
                            {m.sens === 'entree' ? (
                              <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium bg-green-50 text-green-700 whitespace-nowrap">
                                <ArrowDownToLine className="h-3 w-3" />Entrée
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium bg-blue-50 text-blue-700 whitespace-nowrap">
                                <ArrowUpFromLine className="h-3 w-3" />Sortie
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="font-mono text-xs font-semibold whitespace-nowrap">{m.reference_doc}</div>
                            <div className="text-xs text-muted-foreground line-clamp-1">{m.designation}</div>
                          </td>
                          <td className="px-4 py-2.5 text-sm hidden md:table-cell truncate max-w-[160px]">
                            {m.tiers || '—'}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-semibold whitespace-nowrap">
                            <span className={m.sens === 'entree' ? 'text-green-700' : 'text-blue-700'}>
                              {m.sens === 'entree' ? '+' : '−'}{m.quantite} {m.unite}
                            </span>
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
      )}
    </div>
  );
}
