import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, Users, ShoppingCart, FileText, Bell,
  Package, Truck, ShoppingBag,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV_VENTES = [
  { to: '/dashboard',  label: 'Dashboard',   icon: LayoutDashboard },
  { to: '/clients',    label: 'Clients',     icon: Users },
  { to: '/commandes',  label: 'Commandes',   icon: ShoppingCart },
  { to: '/factures',   label: 'Factures',    icon: FileText },
  { to: '/relances',   label: 'Relances',    icon: Bell },
];

const NAV_ACHATS = [
  { to: '/articles',        label: 'Articles',     icon: Package },
  { to: '/fournisseurs',    label: 'Fournisseurs', icon: Truck },
  { to: '/commandes-achat', label: 'Achats',       icon: ShoppingBag },
];

function NavItem({ to, label, icon: Icon }: { to: string; label: string; icon: React.ElementType }) {
  return (
    <NavLink
      to={to}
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
      <span>{label}</span>
    </NavLink>
  );
}

export function Sidebar() {
  return (
    <aside className="flex h-screen w-56 shrink-0 flex-col border-r bg-card">
      {/* Logo */}
      <div className="flex h-14 items-center gap-2.5 border-b px-4">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary shrink-0">
          <LayoutDashboard className="h-4 w-4 text-primary-foreground" />
        </div>
        <span className="font-semibold text-sm tracking-tight">GestionCo</span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* Ventes */}
        <div className="space-y-1">
          <p className="px-3 mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Ventes
          </p>
          {NAV_VENTES.map(item => (
            <NavItem key={item.to} {...item} />
          ))}
        </div>

        {/* Achats */}
        <div className="space-y-1">
          <p className="px-3 mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Achats
          </p>
          {NAV_ACHATS.map(item => (
            <NavItem key={item.to} {...item} />
          ))}
        </div>
      </nav>

      {/* Pied de sidebar */}
      <div className="border-t px-4 py-3">
        <p className="text-xs text-muted-foreground">GestionCo v4</p>
      </div>
    </aside>
  );
}
