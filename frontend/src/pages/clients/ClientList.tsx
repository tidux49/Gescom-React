import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users, Plus, Search, ChevronRight, Trash2, Phone, Mail, MapPin, AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { api, type Client } from '@/lib/api';

export default function ClientList() {
  const navigate = useNavigate();
  const [clients, setClients] = useState<Client[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.clients.list(debouncedQ);
      setClients(res.items);
      setTotal(res.total);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [debouncedQ]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (e: React.MouseEvent, id: string, nom: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm(`Supprimer le client "${nom}" ? Cette action est irréversible.`)) return;
    setDeleting(id);
    try {
      await api.clients.delete(id);
      setClients(prev => prev.filter(c => c.id !== id));
      setTotal(t => t - 1);
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <div className="border-b bg-card">
        <div className="container mx-auto max-w-5xl px-6 py-8 animate-fade-in">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">Clients</h1>
                <p className="text-sm text-muted-foreground">
                  {loading ? '…' : `${total} client${total !== 1 ? 's' : ''}`}
                </p>
              </div>
            </div>
            <Button onClick={() => navigate('/clients/new')} className="shrink-0">
              <Plus className="h-4 w-4" />
              Nouveau client
            </Button>
          </div>

          {/* Barre de recherche */}
          <div className="relative mt-6">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Rechercher par nom, email, ville, SIRET…"
              className="pl-9"
              value={q}
              onChange={e => setQ(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Liste */}
      <div className="container mx-auto max-w-5xl px-6 py-8">
        {error && (
          <div className="mb-6 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : clients.length === 0 ? (
          <Card className="text-center py-16">
            <CardContent className="pt-6">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <Users className="h-6 w-6 text-muted-foreground" />
              </div>
              <h3 className="font-semibold">
                {debouncedQ ? 'Aucun résultat' : 'Aucun client'}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {debouncedQ
                  ? `Aucun client ne correspond à « ${debouncedQ} »`
                  : 'Commencez par créer votre premier client.'}
              </p>
              {!debouncedQ && (
                <Button className="mt-4" onClick={() => navigate('/clients/new')}>
                  <Plus className="h-4 w-4" /> Nouveau client
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {clients.map(client => (
              <Link key={client.id} to={`/clients/${client.id}`}>
                <Card className={cn(
                  'cursor-pointer transition-all hover:shadow-md hover:border-primary/30',
                  deleting === client.id && 'opacity-40 pointer-events-none',
                )}>
                  <CardContent className="flex items-center gap-4 py-4">
                    {/* Avatar initiale */}
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                      {client.nom.charAt(0).toUpperCase()}
                    </div>

                    {/* Infos principales */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium truncate">{client.nom}</span>
                        {client.code_famille && (
                          <Badge variant="secondary" className="shrink-0 text-xs">
                            {client.code_famille}
                          </Badge>
                        )}
                        {client.alerte && (
                          <Badge variant="destructive" className="shrink-0 text-xs">
                            Alerte
                          </Badge>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
                        {client.email && (
                          <span className="flex items-center gap-1">
                            <Mail className="h-3 w-3" />
                            {client.email}
                          </span>
                        )}
                        {client.portable && (
                          <span className="flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            {client.portable}
                          </span>
                        )}
                        {(client.ville || client.code_postal) && (
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {[client.code_postal, client.ville].filter(Boolean).join(' ')}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Solde */}
                    {client.solde !== 0 && (
                      <div className={cn(
                        'shrink-0 text-right text-sm font-semibold',
                        client.solde > 0 ? 'text-destructive' : 'text-green-600',
                      )}>
                        {client.solde.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={e => handleDelete(e, client.id, client.nom)}
                        title="Supprimer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
