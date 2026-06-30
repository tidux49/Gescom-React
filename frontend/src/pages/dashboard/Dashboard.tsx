import { Link } from 'react-router-dom';
import { useState, useEffect, useCallback } from 'react';
import {
  Package, ClipboardList, Bell, RefreshCw,
  Users, ShoppingBag, Landmark, UsersRound,
  Mail, PackageCheck, CalendarDays, Star,
  Layers, ReceiptText, ShoppingBasket, Trophy,
} from 'lucide-react';
import { GescomNavbar } from '@/components/GescomNavbar';

// ─── Types ────────────────────────────────────────────────────────────────────

type KPIData = {
  dernier_client: { nom: string; montant: number; date: string } | null;
  ca_par_mois: { mois: string; ca_emis: number; ca_encaisse: number }[];
  passages_par_jour: { jour: string; nb: number }[];
  panier_moyen: { montant: number; date_label: string };
  top10: { code: string; libelle: string; qte: number; ca: number }[];
  actualites: {
    date: string;
    titre: string;
    texte: string;
    bullets: { icon: string; text: string }[];
  }[];
};

// ─── Modules (colonne gauche) ─────────────────────────────────────────────────

const MODULES = [
  { label: 'Articles',         icon: Package,      href: '/articles' },
  { label: 'Devis',            icon: ClipboardList, href: '/devis',          badge: true },
  { label: 'Échéances',        icon: Bell,          href: '/encaissements' },
  { label: 'Envoi gestion co', icon: RefreshCw,     href: '#',               coral: true },
  { label: 'Clients',          icon: Users,         href: '/clients' },
  { label: 'Commandes',        icon: ShoppingBag,   href: '/commandes',      badge: true },
  { label: 'Caisse',           icon: Landmark,      href: '/encaissements' },
  { label: 'Salon',            icon: UsersRound,    href: '/grc' },
  { label: 'Mailing',          icon: Mail,          href: '#' },
  { label: 'BL',               icon: PackageCheck,  href: '/bons-livraison', badge: true },
  { label: 'Planning',         icon: CalendarDays,  href: '/planning' },
  { label: 'GRC',              icon: Star,          href: '/grc' },
  { label: 'Stocks',           icon: Layers,        href: '/stocks' },
  { label: 'Factures',         icon: ReceiptText,   href: '/factures',       badge: true },
] as const;

const TEAL = '#009688';
const VIOLET = '#8B5CF6';

// ─── Composant : en-tête teal partagée par tous les widgets ──────────────────

function WidgetHeader({ title, onRefresh }: { title: string; onRefresh?: () => void }) {
  return (
    <div className="flex items-center justify-between px-3 py-[7px] bg-[#009688] shrink-0">
      <span className="text-[11px] font-semibold text-white tracking-wide">{title}</span>
      <button
        onClick={onRefresh}
        className="text-white/70 hover:text-white transition-colors"
        aria-label="Rafraîchir"
      >
        <RefreshCw className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

// ─── Tuile module ─────────────────────────────────────────────────────────────

function ModuleTile({
  label, icon: Icon, href, badge, coral,
}: { label: string; icon: React.ElementType; href: string; badge?: boolean; coral?: boolean }) {
  const bg = coral
    ? 'bg-[#e8664a] hover:bg-[#d95a3e]'
    : 'bg-[#009688] hover:bg-[#00877a]';
  return (
    <Link
      to={href}
      className={`relative flex flex-col items-center justify-center gap-2 rounded-lg
        ${bg} text-white aspect-square w-full
        transition-all duration-150 active:scale-95 shadow-sm hover:shadow-md group`}
    >
      {badge && (
        <span className="absolute top-2 left-2.5 text-white font-bold text-base leading-none opacity-90">
          +
        </span>
      )}
      <Icon className="h-10 w-10 text-white" strokeWidth={1.5} aria-hidden />
      <span className="text-[11px] font-semibold text-center leading-tight px-1 tracking-wide">
        {label}
      </span>
    </Link>
  );
}

// ─── Widget : Dernier client ──────────────────────────────────────────────────

function DernierClientWidget({
  data, onRefresh,
}: { data: KPIData['dernier_client']; onRefresh: () => void }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm shrink-0">
      <WidgetHeader title="Dernier client" onRefresh={onRefresh} />
      <div className="px-3 py-3 min-h-[56px]">
        {data ? (
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-bold text-gray-800 truncate uppercase">{data.nom}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">
                {data.date
                  ? `Le ${data.date.slice(0, 10).split('-').reverse().join('/')} à 00:00`
                  : '—'}
              </p>
            </div>
            <span
              className={`text-sm font-bold shrink-0 tabular-nums ${
                data.montant < 0 ? 'text-red-600' : 'text-gray-700'
              }`}
            >
              {data.montant.toLocaleString('fr-FR', {
                style: 'currency',
                currency: 'EUR',
                minimumFractionDigits: 2,
              })}
            </span>
          </div>
        ) : (
          <p className="text-xs text-gray-400 text-center py-2">Aucune donnée</p>
        )}
      </div>
    </div>
  );
}

// ─── Widget : Chiffre d'affaires bi-couleur (SVG natif) ──────────────────────

function SvgGroupedBars({
  data,
  keys,
  colors,
  height = 140,
}: {
  data: { label: string; [k: string]: number | string }[];
  keys: string[];
  colors: string[];
  height?: number;
}) {
  const W = 280; // viewBox width
  const PL = 28; const PR = 4; const PT = 8; const PB = 20;
  const chartW = W - PL - PR;
  const chartH = height - PT - PB;
  const maxVal = Math.max(...data.flatMap(d => keys.map(k => Number(d[k]))), 1);
  const groupW = chartW / data.length;
  const barW = Math.max(2, (groupW / (keys.length + 1)) - 1);

  // Y-axis ticks
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(p => ({
    v: maxVal * p,
    y: PT + chartH * (1 - p),
  }));

  const fmt = (v: number) =>
    v >= 1000 ? `${Math.round(v / 1000)}k` : String(Math.round(v));

  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="w-full" style={{ height }}>
      {/* Y grid + labels */}
      {ticks.map(({ v, y }, i) => (
        <g key={i}>
          <line x1={PL} x2={W - PR} y1={y} y2={y} stroke="#e5e7eb" strokeWidth={0.5} />
          <text x={PL - 3} y={y + 3} textAnchor="end" fontSize={8} fill="#9ca3af">
            {fmt(v)}
          </text>
        </g>
      ))}
      {/* Bars */}
      {data.map((d, gi) => {
        const gx = PL + gi * groupW + groupW / (keys.length + 2);
        return (
          <g key={gi}>
            {keys.map((k, ki) => {
              const val = Number(d[k]);
              const bh = ((val / maxVal) * chartH) || 0;
              const bx = gx + ki * (barW + 1);
              const by = PT + chartH - bh;
              return (
                <rect
                  key={ki}
                  x={bx}
                  y={by}
                  width={barW}
                  height={bh}
                  fill={colors[ki]}
                  rx={1}
                />
              );
            })}
            {/* X label */}
            <text
              x={gx + ((keys.length - 1) * (barW + 1)) / 2}
              y={PT + chartH + 12}
              textAnchor="middle"
              fontSize={8}
              fill="#9ca3af"
            >
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function CAWidget({ data, onRefresh }: { data: KPIData['ca_par_mois']; onRefresh: () => void }) {
  const chartData = data.map(d => ({
    label: d.mois,
    ca_emis: d.ca_emis,
    ca_encaisse: d.ca_encaisse,
  }));

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm flex flex-col">
      <WidgetHeader title="Chiffre d'affaires" onRefresh={onRefresh} />
      <div className="px-2 pt-2 pb-1">
        {data.length === 0 ? (
          <div className="flex items-center justify-center h-36 text-xs text-gray-400">
            Aucune donnée
          </div>
        ) : (
          <>
            <SvgGroupedBars
              data={chartData}
              keys={['ca_emis', 'ca_encaisse']}
              colors={[TEAL, VIOLET]}
              height={148}
            />
            {/* Légende */}
            <div className="flex items-center gap-3 px-1 pb-1 justify-center">
              {[{ label: 'Émis', color: TEAL }, { label: 'Encaissé', color: VIOLET }].map(l => (
                <div key={l.label} className="flex items-center gap-1">
                  <span className="inline-block h-2 w-3 rounded-sm" style={{ background: l.color }} />
                  <span className="text-[9px] text-gray-500">{l.label}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Widget : Nombre de passages (SVG natif) ─────────────────────────────────

function PassagesWidget({
  data, onRefresh,
}: { data: KPIData['passages_par_jour']; onRefresh: () => void }) {
  const maxNb = Math.max(...data.map(d => d.nb), 1);
  const W = 280; const H = 90;
  const PL = 4; const PR = 4; const PT = 6; const PB = 16;
  const chartW = W - PL - PR;
  const chartH = H - PT - PB;
  const barW = chartW / data.length - 4;

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm flex flex-col">
      <WidgetHeader title="Nombre de passages" onRefresh={onRefresh} />
      <div className="px-2 pt-1 pb-1">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: 90 }}>
          {data.map((d, i) => {
            const bh = maxNb > 0 ? ((d.nb / maxNb) * chartH) || 0 : 0;
            const bx = PL + i * (chartW / data.length) + 2;
            const by = PT + chartH - bh;
            const isMax = d.nb === maxNb && maxNb > 0;
            return (
              <g key={i}>
                <rect
                  x={bx}
                  y={bh > 0 ? by : PT + chartH}
                  width={barW}
                  height={bh || 1}
                  fill={isMax ? VIOLET : TEAL}
                  rx={1}
                />
                <text
                  x={bx + barW / 2}
                  y={H - 3}
                  textAnchor="middle"
                  fontSize={9}
                  fill="#9ca3af"
                >
                  {d.jour}
                </text>
                {d.nb > 0 && (
                  <text
                    x={bx + barW / 2}
                    y={by - 2}
                    textAnchor="middle"
                    fontSize={8}
                    fill={isMax ? VIOLET : '#6b7280'}
                    fontWeight={isMax ? 'bold' : 'normal'}
                  >
                    {d.nb}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

// ─── Widget : Panier moyen journalier ────────────────────────────────────────

function PanierMoyenWidget({
  data, onRefresh,
}: { data: KPIData['panier_moyen']; onRefresh: () => void }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm shrink-0">
      <WidgetHeader title="Panier moyen journalier" onRefresh={onRefresh} />
      <div className="px-3 py-3">
        <div className="flex items-center gap-2 mb-0.5">
          <ShoppingBasket className="h-4 w-4 text-[#009688] shrink-0" />
          <span className="text-xl font-bold text-gray-800 tabular-nums">
            {data.montant.toLocaleString('fr-FR', {
              style: 'currency', currency: 'EUR', minimumFractionDigits: 2,
            })}
          </span>
        </div>
        <p className="text-[10px] text-gray-400">{data.date_label}</p>
      </div>
    </div>
  );
}

// ─── Widget : Actualités ──────────────────────────────────────────────────────

const BULLET_ICONS: Record<string, string> = {
  warning: '🚩',
  error: '❌',
  point: '👉',
  check: '✅',
  info: 'ℹ️',
};

function ActualitesWidget({
  data, onRefresh,
}: { data: KPIData['actualites']; onRefresh: () => void }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm flex flex-col">
      <WidgetHeader title="Actualités" onRefresh={onRefresh} />
      <div className="overflow-y-auto divide-y divide-gray-100" style={{ maxHeight: 240 }}>
        {data.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-4">Aucune actualité</p>
        ) : (
          data.map((news, i) => (
            <div key={i} className="px-3 py-2.5">
              <p className="text-[10px] text-gray-400 text-center mb-1.5">
                Publié le {news.date}
              </p>
              <p className="text-xs font-bold text-gray-800 mb-1">{news.titre}</p>
              <p className="text-[11px] text-gray-600 leading-relaxed mb-2">{news.texte}</p>
              {news.bullets.map((b, bi) => (
                <p key={bi} className="text-[11px] text-gray-600 leading-relaxed mb-1">
                  <span className="mr-1">{BULLET_ICONS[b.icon] ?? '•'}</span>
                  {b.text}
                </p>
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ─── Widget : Top 10 ventes ───────────────────────────────────────────────────

function Top10Widget({
  data, onRefresh,
}: { data: KPIData['top10']; onRefresh: () => void }) {
  const maxQte = Math.max(...data.map(d => d.qte), 1);
  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm flex flex-col">
      <WidgetHeader title="Top 10 ventes" onRefresh={onRefresh} />
      <div className="overflow-y-auto" style={{ maxHeight: 190 }}>
        {data.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-5 gap-2 text-gray-300">
            <Trophy className="h-7 w-7" />
            <p className="text-xs text-gray-400">Aucune donnée</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {data.map((item, i) => (
              <div key={i} className="px-2.5 py-1.5 flex items-center gap-2 hover:bg-gray-50">
                <span className="text-[10px] font-bold text-gray-400 w-4 shrink-0">{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-medium text-gray-700 truncate">{item.libelle}</p>
                  <div className="h-1 bg-gray-100 rounded-full mt-0.5 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#009688] transition-all"
                      style={{ width: `${(item.qte / maxQte) * 100}%` }}
                    />
                  </div>
                </div>
                <span className="text-[10px] text-gray-500 shrink-0 tabular-nums">{item.qte} u.</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Widget : Horloge temps réel ──────────────────────────────────────────────

function HorlogeWidget() {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const heure = now.toLocaleTimeString('fr-FR', { hour12: false });
  const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const MOIS = [
    'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
    'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
  ];
  const dateStr = `${JOURS[now.getDay()]}, ${now.getDate()} ${MOIS[now.getMonth()]}`;

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
      <div className="px-4 py-4 text-center">
        <p className="text-[2rem] font-mono font-bold text-gray-800 leading-none tracking-tight tabular-nums">
          {heure}
        </p>
        <p className="text-sm font-medium text-[#009688] mt-1.5 capitalize">{dateStr}</p>
      </div>
    </div>
  );
}

// ─── État initial ─────────────────────────────────────────────────────────────

const INITIAL_KPI: KPIData = {
  dernier_client: null,
  ca_par_mois: [],
  passages_par_jour: [
    { jour: 'l', nb: 0 }, { jour: 'm', nb: 0 }, { jour: 'm', nb: 0 },
    { jour: 'j', nb: 0 }, { jour: 'v', nb: 0 }, { jour: 's', nb: 0 },
    { jour: 'd', nb: 0 },
  ],
  panier_moyen: { montant: 0, date_label: '—' },
  top10: [],
  actualites: [],
};

// ─── Dashboard principal ──────────────────────────────────────────────────────

export default function Dashboard() {
  const [activeMenu, setActiveMenu] = useState<string | undefined>(undefined);
  const [kpi, setKpi] = useState<KPIData>(INITIAL_KPI);
  const [loading, setLoading] = useState(true);

  const fetchKpi = useCallback(() => {
    setLoading(true);
    fetch('/api/dashboard/kpi')
      .then(r => r.json())
      .then(data => setKpi(data))
      .catch(() => {/* silencieux — données gardées */})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetchKpi(); }, [fetchKpi]);

  return (
    <div className="flex flex-col bg-[#f2f2f2]" style={{ minHeight: '100dvh' }}>

      {/* Navbar + barre société */}
      <GescomNavbar activeMenu={activeMenu} onMenuClick={setActiveMenu} />

      {/* Corps — layout 60 / 40 */}
      <div className="flex flex-1 lg:flex-row flex-col" style={{ minHeight: 0 }}>

        {/* ── Colonne gauche : grille modules ─────────────────────── */}
        <section className="lg:w-[60%] w-full flex flex-col bg-[#f2f2f2] p-4 md:p-6 overflow-y-auto">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 md:gap-4">
            {MODULES.map(mod => (
              <ModuleTile key={mod.label} {...mod} />
            ))}
          </div>
          <p className="mt-auto pt-6 text-[10px] text-gray-400 text-right pr-1 select-none">
            3.27.7.6 du 30/06/2026
          </p>
        </section>

        {/* séparateur vertical */}
        <div className="hidden lg:block w-px bg-gray-300 shrink-0" />

        {/* ── Colonne droite : widgets KPI ────────────────────────── */}
        <section
          className="lg:w-[40%] w-full bg-[#f7f7f7] overflow-y-auto p-2.5"
          style={{ opacity: loading ? 0.75 : 1, transition: 'opacity 0.2s' }}
        >
          {/* 2 sous-colonnes internes */}
          <div className="grid grid-cols-2 gap-2">

            {/* Sous-colonne gauche (Dernier client / Passages / Panier / Actualités) */}
            <div className="flex flex-col gap-2">
              <DernierClientWidget data={kpi.dernier_client} onRefresh={fetchKpi} />
              <PassagesWidget      data={kpi.passages_par_jour} onRefresh={fetchKpi} />
              <PanierMoyenWidget   data={kpi.panier_moyen} onRefresh={fetchKpi} />
              <ActualitesWidget    data={kpi.actualites} onRefresh={fetchKpi} />
            </div>

            {/* Sous-colonne droite (CA / Top10 / Horloge) */}
            <div className="flex flex-col gap-2">
              <CAWidget    data={kpi.ca_par_mois} onRefresh={fetchKpi} />
              <Top10Widget data={kpi.top10} onRefresh={fetchKpi} />
              <HorlogeWidget />
            </div>

          </div>
        </section>

      </div>
    </div>
  );
}
