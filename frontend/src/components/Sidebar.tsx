import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, Users, ShoppingCart, FileText, Bell,
  Package, Truck, ShoppingBag, Menu, X, Settings, ClipboardList, BarChart3, Wallet,
  PackageCheck, Layers, ReceiptText, Package2, Layers2, UsersRound, Tag, UserCheck, Euro, BookOpen, Landmark, FileOutput, Upload,
  CalendarDays, Route, Car, MessageSquare, Send, Star, Gift, AlertTriangle, SlidersHorizontal,
  FileArchive, Leaf, FileCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV_VENTES = [
  { to: '/dashboard',       label: 'Dashboard',      icon: LayoutDashboard },
  { to: '/clients',         label: 'Clients',        icon: Users },
  { to: '/devis',           label: 'Devis',          icon: ClipboardList },
  { to: '/commandes',       label: 'Commandes',      icon: ShoppingCart },
  { to: '/bons-livraison',  label: 'Bons de livraison', icon: PackageCheck },
  { to: '/factures',        label: 'Factures',       icon: FileText },
  { to: '/avoirs',          label: 'Avoirs',         icon: ReceiptText },
  { to: '/lots',            label: 'Lots',           icon: Package2 },
  { to: '/relances',        label: 'Relances',       icon: Bell },
  { to: '/grand-livre',     label: 'Grand Livre',    icon: BookOpen },
  { to: '/remises-banque',  label: 'Remises banque', icon: Landmark },
  { to: '/export-compta',   label: 'Export comptable', icon: FileOutput },
  { to: '/encaissements',   label: 'Encaissements',  icon: Wallet },
  { to: '/statistiques',    label: 'Statistiques',   icon: BarChart3 },
];

const NAV_ACHATS = [
  { to: '/articles',        label: 'Articles',     icon: Package },
  { to: '/stocks',          label: 'Stocks',       icon: Layers },
  { to: '/fournisseurs',    label: 'Fournisseurs', icon: Truck },
  { to: '/commandes-achat', label: 'Achats',       icon: ShoppingBag },
];

const NAV_PARAMS = [
  { to: '/representants',     label: 'Représentants', icon: UserCheck },
  { to: '/commissions',       label: 'Commissions',   icon: Euro },
  { to: '/familles-articles', label: 'Fam. articles', icon: Layers2 },
  { to: '/familles-clients',  label: 'Fam. clients',  icon: UsersRound },
  { to: '/tarifs',            label: 'Grilles de tarifs', icon: Tag },
  { to: '/parametres', label: 'Paramètres', icon: Settings },
];

const NAV_IMPORTS = [
  { to: '/import/clients',   label: 'Import clients',   icon: Users },
  { to: '/import/articles',  label: 'Import articles',  icon: Package },
  { to: '/import/commandes', label: 'Import commandes', icon: Upload },
  { to: '/documents/pdf',    label: 'Documents PDF',    icon: FileText },
];

const NAV_PLANNING = [
  { to: '/planning',          label: 'Planning',          icon: CalendarDays },
  { to: '/planning/tournees', label: 'Tournées',          icon: Route },
  { to: '/planning/chauffeurs', label: 'Chauffeurs',     icon: Car },
];

const NAV_GRC = [
  { to: '/grc',                   label: 'Historique GRC',   icon: MessageSquare },
  { to: '/grc/alertes',           label: 'Alertes',          icon: AlertTriangle },
  { to: '/grc/campagnes',         label: 'Campagnes',        icon: Send },
  { to: '/grc/fidelite',          label: 'Fidélité',         icon: Star },
  { to: '/grc/cartes-cadeaux',    label: 'Cartes cadeaux',   icon: Gift },
  { to: '/grc/parametres',        label: 'Paramètres GRC',   icon: SlidersHorizontal },
];


const NAV_DOCS_LEGAUX = [
  { to: '/drm',          label: 'DRM',          icon: FileArchive },
  { to: '/dae-dsa',      label: 'DAE / DSA',    icon: FileCheck },
  { to: '/certificats',  label: 'Certificats AB', icon: Leaf },
];
interface NavItemProps {
  to: string;
  label: string;
  icon: React.ElementType;
  onClick?: () => void;
}

function NavItem({ to, label, icon: Icon, onClick }: NavItemProps) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
          isActive
            ? 'bg-primary/10 text-primary'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
        )
      }
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="truncate">{label}</span>
    </NavLink>
  );
}

function SidebarContent({ onNav }: { onNav?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      {/* Logo */}
      <div className="flex h-14 shrink-0 items-center gap-2.5 border-b px-4">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary">
          <LayoutDashboard className="h-4 w-4 text-primary-foreground" />
        </div>
        <span className="font-semibold text-sm tracking-tight truncate">GestionCo</span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div className="space-y-1">
          <p className="px-3 mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Ventes
          </p>
          {NAV_VENTES.map(item => (
            <NavItem key={item.to} {...item} onClick={onNav} />
          ))}
        </div>

        <div className="space-y-1">
          <p className="px-3 mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Achats
          </p>
          {NAV_ACHATS.map(item => (
            <NavItem key={item.to} {...item} onClick={onNav} />
          ))}
        </div>

        <div className="space-y-1">
          <p className="px-3 mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Imports & Documents
          </p>
          {NAV_IMPORTS.map(item => (
            <NavItem key={item.to} {...item} onClick={onNav} />
          ))}
        </div>

        <div className="space-y-1">
          <p className="px-3 mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Planning & Livraisons
          </p>
          {NAV_PLANNING.map(item => (
            <NavItem key={item.to} {...item} onClick={onNav} />
          ))}
        </div>

        <div className="space-y-1">
          <p className="px-3 mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            GRC & Fidélité
          </p>
          {NAV_GRC.map(item => (
            <NavItem key={item.to} {...item} onClick={onNav} />
          ))}
        </div>

        <div className="space-y-1">
          <p className="px-3 mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Documents légaux
          </p>
          {NAV_DOCS_LEGAUX.map(item => (
            <NavItem key={item.to} {...item} onClick={onNav} />
          ))}
        </div>

        <div className="space-y-1">
          <p className="px-3 mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Configuration
          </p>
          {NAV_PARAMS.map(item => (
            <NavItem key={item.to} {...item} onClick={onNav} />
          ))}
        </div>
      </nav>

      {/* Pied */}
      <div className="shrink-0 border-t px-4 py-3">
        <p className="text-xs text-muted-foreground">GestionCo v6</p>
      </div>
    </div>
  );
}

// ─── Sidebar desktop ────────────────────────────────────────────────────────
export function Sidebar() {
  return (
    <aside className="hidden lg:flex w-56 shrink-0 flex-col border-r bg-card h-screen sticky top-0">
      <SidebarContent />
    </aside>
  );
}

// ─── Barre mobile + drawer ──────────────────────────────────────────────────
export function MobileNav() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Top bar mobile */}
      <header className="lg:hidden sticky top-0 z-40 flex h-14 items-center gap-3 border-b bg-card/90 backdrop-blur-sm px-4">
        <button
          onClick={() => setOpen(true)}
          className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-muted transition-colors"
          aria-label="Ouvrir le menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded bg-primary">
            <LayoutDashboard className="h-3.5 w-3.5 text-primary-foreground" />
          </div>
          <span className="font-semibold text-sm">GestionCo</span>
        </div>
      </header>

      {/* Overlay */}
      {open && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Drawer */}
      <div className={cn(
        'lg:hidden fixed inset-y-0 left-0 z-50 w-64 bg-card shadow-xl transition-transform duration-200',
        open ? 'translate-x-0' : '-translate-x-full',
      )}>
        <div className="absolute right-3 top-3">
          <button
            onClick={() => setOpen(false)}
            className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-muted transition-colors"
            aria-label="Fermer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <SidebarContent onNav={() => setOpen(false)} />
      </div>
    </>
  );
}
