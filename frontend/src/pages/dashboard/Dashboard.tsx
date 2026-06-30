import { Link } from 'react-router-dom';
import { useState } from 'react';
import {
  Package, ClipboardList, Bell, RefreshCw,
  Users, ShoppingBag, Landmark, UsersRound,
  Mail, PackageCheck, CalendarDays, Star,
  Layers, ReceiptText,
} from 'lucide-react';
import { GescomNavbar } from '@/components/GescomNavbar';

// ─── Définition des modules ──────────────────────────────────────────────────

type ModuleDef = {
  label: string;
  icon: React.ElementType;
  href: string;
  badge?: boolean;   // badge "+" creation rapide
  coral?: boolean;   // tuile coral (action spéciale)
};

const MODULES: ModuleDef[] = [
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
];

// ─── Tuile individuelle ──────────────────────────────────────────────────────

function ModuleTile({ label, icon: Icon, href, badge, coral }: ModuleDef) {
  const bg = coral ? 'bg-[#e8664a] hover:bg-[#d95a3e]' : 'bg-[#009688] hover:bg-[#00877a]';

  return (
    <Link
      to={href}
      className={`
        relative flex flex-col items-center justify-center gap-2
        rounded-lg ${bg} text-white
        aspect-square w-full
        transition-all duration-150 active:scale-95 shadow-sm hover:shadow-md
        group
      `}
    >
      {/* Badge "+" en haut à gauche */}
      {badge && (
        <span className="
          absolute top-2 left-2.5
          text-white font-bold text-base leading-none
          opacity-90 group-hover:opacity-100
        ">
          +
        </span>
      )}

      {/* Icône */}
      <Icon
        className="h-10 w-10 text-white"
        strokeWidth={1.5}
        aria-hidden
      />

      {/* Label */}
      <span className="text-[11px] font-semibold text-center leading-tight px-1 tracking-wide">
        {label}
      </span>
    </Link>
  );
}

// ─── Placeholder widget (Phase 2) ────────────────────────────────────────────

function WidgetPlaceholder({ title }: { title: string }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
      <div className="flex items-center justify-between px-3 py-2 bg-[#009688]">
        <span className="text-xs font-semibold text-white tracking-wide">{title}</span>
        <RefreshCw className="h-3.5 w-3.5 text-white/70" />
      </div>
      <div className="px-3 py-4 flex items-center justify-center min-h-[80px]">
        <div className="h-2 w-24 rounded bg-gray-100 animate-pulse" />
      </div>
    </div>
  );
}

// ─── Dashboard principal ─────────────────────────────────────────────────────

export default function Dashboard() {
  const [activeMenu, setActiveMenu] = useState<string | undefined>(undefined);

  return (
    <div className="flex flex-col min-h-screen bg-[#f2f2f2]">

      {/* Navbar + barre société */}
      <GescomNavbar activeMenu={activeMenu} onMenuClick={setActiveMenu} />

      {/* Contenu principal — layout 60/40 */}
      <div className="flex flex-1 overflow-hidden lg:flex-row flex-col">

        {/* ── Colonne gauche : grille de modules (60%) ── */}
        <section
          className="
            lg:w-[60%] w-full
            flex flex-col
            bg-[#f2f2f2]
            p-4 md:p-6
            overflow-y-auto
          "
        >
          {/* Grille 4 colonnes → 2 colonnes sur mobile */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 md:gap-4">
            {MODULES.map(mod => (
              <ModuleTile key={mod.label} {...mod} />
            ))}
          </div>

          {/* Version en bas de la zone modules */}
          <p className="mt-auto pt-6 text-[10px] text-gray-400 text-right pr-1">
            3.27.7.6 du 30/06/2026
          </p>
        </section>

        {/* ── Séparateur vertical (desktop) ── */}
        <div className="hidden lg:block w-px bg-gray-300 shrink-0" />

        {/* ── Colonne droite : widgets KPI (40%) ── */}
        {/* Phase 2 remplira ces widgets avec données réelles */}
        <section
          className="
            lg:w-[40%] w-full
            bg-[#f7f7f7]
            p-4 md:p-5
            overflow-y-auto
            flex flex-col gap-3
          "
        >
          {/* Rangée haute : 2 widgets côte à côte */}
          <div className="grid grid-cols-2 gap-3">
            <WidgetPlaceholder title="Dernier client" />
            <WidgetPlaceholder title="Chiffre d'affaires" />
          </div>

          {/* Rangée milieu */}
          <div className="grid grid-cols-2 gap-3">
            <WidgetPlaceholder title="Nombre de passages" />
            <WidgetPlaceholder title="Top 10 ventes" />
          </div>

          {/* Panier moyen */}
          <WidgetPlaceholder title="Panier moyen journalier" />

          {/* Actualités */}
          <WidgetPlaceholder title="Actualités" />

          {/* Horloge */}
          <WidgetPlaceholder title="Horloge" />
        </section>

      </div>
    </div>
  );
}
