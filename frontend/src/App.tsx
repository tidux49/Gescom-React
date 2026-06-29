import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import {
  Users, ShoppingCart, LayoutDashboard, FileText,
  Package, Truck, ShoppingBag, Bell,
} from 'lucide-react';
import { cn } from '@/lib/utils';

import Dashboard from '@/pages/dashboard/Dashboard';
import ClientList from '@/pages/clients/ClientList';
import ClientForm from '@/pages/clients/ClientForm';
import ClientDetail from '@/pages/clients/ClientDetail';
import CommandeList from '@/pages/commandes/CommandeList';
import CommandeForm from '@/pages/commandes/CommandeForm';
import CommandeDetail from '@/pages/commandes/CommandeDetail';
import FactureList from '@/pages/factures/FactureList';

// Phase 4
import ArticleList from '@/pages/articles/ArticleList';
import ArticleForm from '@/pages/articles/ArticleForm';
import FournisseurList from '@/pages/fournisseurs/FournisseurList';
import FournisseurForm from '@/pages/fournisseurs/FournisseurForm';
import CommandeAchatList from '@/pages/commandes_achat/CommandeAchatList';
import CommandeAchatForm from '@/pages/commandes_achat/CommandeAchatForm';
import CommandeAchatDetail from '@/pages/commandes_achat/CommandeAchatDetail';
import RelanceList from '@/pages/relances/RelanceList';
import NiveauxConfig from '@/pages/relances/NiveauxConfig';

const NAV_VENTES = [
  { to: '/dashboard',  label: 'Dashboard',  icon: LayoutDashboard },
  { to: '/clients',    label: 'Clients',    icon: Users },
  { to: '/commandes',  label: 'Commandes',  icon: ShoppingCart },
  { to: '/factures',   label: 'Factures',   icon: FileText },
  { to: '/relances',   label: 'Relances',   icon: Bell },
];

const NAV_ACHATS = [
  { to: '/articles',        label: 'Articles',    icon: Package },
  { to: '/fournisseurs',    label: 'Fournisseurs',icon: Truck },
  { to: '/commandes-achat', label: 'Achats',      icon: ShoppingBag },
];

function NavSection({ items }: { items: typeof NAV_VENTES }) {
  return (
    <>
      {items.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap',
              isActive
                ? 'bg-primary/10 text-primary'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )
          }
        >
          <Icon className="h-4 w-4" />
          {label}
        </NavLink>
      ))}
    </>
  );
}

function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b bg-card/90 backdrop-blur-sm">
        <div className="container mx-auto max-w-6xl px-6">
          <div className="flex h-14 items-center gap-2">
            {/* Logo */}
            <div className="flex items-center gap-2 mr-3 shrink-0">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary">
                <LayoutDashboard className="h-4 w-4 text-primary-foreground" />
              </div>
              <span className="font-semibold text-sm tracking-tight">GestionCo</span>
            </div>

            {/* Nav ventes */}
            <nav className="flex items-center gap-0.5 overflow-x-auto">
              <NavSection items={NAV_VENTES} />
            </nav>

            {/* Séparateur */}
            <div className="h-5 w-px bg-border mx-1 shrink-0" />

            {/* Nav achats */}
            <nav className="flex items-center gap-0.5 overflow-x-auto">
              <NavSection items={NAV_ACHATS} />
            </nav>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />

          {/* Dashboard */}
          <Route path="/dashboard" element={<Dashboard />} />

          {/* Clients */}
          <Route path="/clients" element={<ClientList />} />
          <Route path="/clients/new" element={<ClientForm />} />
          <Route path="/clients/:id" element={<ClientDetail />} />
          <Route path="/clients/:id/edit" element={<ClientForm />} />

          {/* Commandes vente */}
          <Route path="/commandes" element={<CommandeList />} />
          <Route path="/commandes/new" element={<CommandeForm />} />
          <Route path="/commandes/:id" element={<CommandeDetail />} />

          {/* Factures */}
          <Route path="/factures" element={<FactureList />} />

          {/* Relances */}
          <Route path="/relances" element={<RelanceList />} />
          <Route path="/relances/niveaux" element={<NiveauxConfig />} />

          {/* Articles */}
          <Route path="/articles" element={<ArticleList />} />
          <Route path="/articles/new" element={<ArticleForm />} />
          <Route path="/articles/:id/edit" element={<ArticleForm />} />

          {/* Fournisseurs */}
          <Route path="/fournisseurs" element={<FournisseurList />} />
          <Route path="/fournisseurs/new" element={<FournisseurForm />} />
          <Route path="/fournisseurs/:id/edit" element={<FournisseurForm />} />

          {/* Commandes achat */}
          <Route path="/commandes-achat" element={<CommandeAchatList />} />
          <Route path="/commandes-achat/new" element={<CommandeAchatForm />} />
          <Route path="/commandes-achat/:id" element={<CommandeAchatDetail />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
