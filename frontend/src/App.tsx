import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { Users, ShoppingCart, LayoutDashboard, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';

import Dashboard from '@/pages/dashboard/Dashboard';
import ClientList from '@/pages/clients/ClientList';
import ClientForm from '@/pages/clients/ClientForm';
import ClientDetail from '@/pages/clients/ClientDetail';
import CommandeList from '@/pages/commandes/CommandeList';
import CommandeForm from '@/pages/commandes/CommandeForm';
import CommandeDetail from '@/pages/commandes/CommandeDetail';
import FactureList from '@/pages/factures/FactureList';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/clients', label: 'Clients', icon: Users },
  { to: '/commandes', label: 'Commandes', icon: ShoppingCart },
  { to: '/factures', label: 'Factures', icon: FileText },
];

function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b bg-card/90 backdrop-blur-sm">
        <div className="container mx-auto max-w-5xl px-6">
          <div className="flex h-14 items-center gap-2">
            {/* Logo */}
            <div className="flex items-center gap-2 mr-4 shrink-0">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary">
                <LayoutDashboard className="h-4 w-4 text-primary-foreground" />
              </div>
              <span className="font-semibold text-sm tracking-tight">GestionCo</span>
            </div>

            {/* Nav */}
            <nav className="flex items-center gap-0.5 overflow-x-auto">
              {NAV.map(({ to, label, icon: Icon }) => (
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

          {/* Commandes */}
          <Route path="/commandes" element={<CommandeList />} />
          <Route path="/commandes/new" element={<CommandeForm />} />
          <Route path="/commandes/:id" element={<CommandeDetail />} />

          {/* Factures */}
          <Route path="/factures" element={<FactureList />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
