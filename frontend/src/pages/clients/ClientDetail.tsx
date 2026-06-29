import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  ArrowLeft, Pencil, Trash2, Phone, Mail, Globe, MapPin,
  Building2, AlertCircle, ShoppingCart, Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api, type Client, type Commande } from '@/lib/api';

function InfoRow({ label, value }: { label: string; value?: string | number | null }) {
  if (!value && value !== 0) return null;
  return (
    <div className="flex justify-between gap-4 py-2 border-b border-border/50 last:border-0">
      <span className="text-sm text-muted-foreground shrink-0">{label}</span>
      <span className="text-sm font-medium text-right min-w-0 truncate">{value}</span>
    </div>
  );
}

export default function ClientDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [client, setClient] = useState<Client | null>(null);
  const [commandes, setCommandes] = useState<Commande[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api.clients.get(id!),
      api.commandes.list({ client_id: id!, limit: 10 }),
    ]).then(([c, cmd]) => {
      setClient(c);
      setCommandes(cmd.items);
    }).catch(e => setError((e as Error).message))
      .finally(() => setLoading(false));
  }, [id]);

  const handleDelete = async () => {
    if (!client) return;
    if (!confirm(`Supprimer "${client.nom}" ? Cette action est irréversible.`)) return;
    try {
      await api.clients.delete(id!);
      navigate('/clients');
    } catch (e) {
      alert((e as Error).message);
    }
  };

  if (loading) return (
    <div className="flex min-h-screen items-center justify-center">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );

  if (error || !client) return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      <AlertCircle className="h-8 w-8 text-destructive" />
      <p className="text-muted-foreground">{error ?? 'Client introuvable'}</p>
      <Button variant="outline" onClick={() => navigate('/clients')}>Retour</Button>
    </div>
  );

  const STATUT_LABELS: Record<string, string> = {
    brouillon: 'Brouillon', confirmee: 'Confirmée',
    bl: 'BL', facturee: 'Facturée', annulee: 'Annulée',
  };
  const STATUT_VARIANTS: Record<string, 'secondary' | 'default' | 'destructive'> = {
    brouillon: 'secondary', confirmee: 'default',
    bl: 'default', facturee: 'secondary', annulee: 'destructive',
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="container mx-auto max-w-5xl px-6 py-6 animate-fade-in">
          <Button variant="ghost" size="sm" onClick={() => navigate('/clients')} className="-ml-2 mb-4">
            <ArrowLeft className="h-4 w-4" /> Clients
          </Button>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-lg font-bold text-primary">
                {client.nom.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-semibold">{client.nom}</h1>
                  {client.alerte && (
                    <Badge variant="destructive" className="text-xs">{client.alerte}</Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  {[client.civilite, client.code_famille].filter(Boolean).join(' · ')}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => navigate(`/clients/${id}/edit`)}>
                <Pencil className="h-4 w-4" /> Modifier
              </Button>
              <Button variant="outline" size="sm" onClick={() => navigate(`/commandes/new?client_id=${id}&client_nom=${encodeURIComponent(client.nom)}`)}>
                <ShoppingCart className="h-4 w-4" /> Cmde
              </Button>
              <Button variant="destructive" size="sm" onClick={handleDelete}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto max-w-5xl px-6 py-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Colonne gauche */}
        <div className="space-y-6 lg:col-span-2">
          {/* Coordonnées */}
          <Card>
            <CardHeader><CardTitle>Coordonnées</CardTitle></CardHeader>
            <CardContent className="space-y-1">
              {client.email && (
                <a href={`mailto:${client.email}`} className="flex items-center gap-2 py-2 text-sm hover:text-primary">
                  <Mail className="h-4 w-4 text-muted-foreground" /> {client.email}
                </a>
              )}
              {client.portable && (
                <a href={`tel:${client.portable}`} className="flex items-center gap-2 py-2 text-sm hover:text-primary">
                  <Phone className="h-4 w-4 text-muted-foreground" /> {client.portable}
                </a>
              )}
              {client.site_internet && (
                <a href={client.site_internet} target="_blank" rel="noreferrer" className="flex items-center gap-2 py-2 text-sm hover:text-primary">
                  <Globe className="h-4 w-4 text-muted-foreground" /> {client.site_internet}
                </a>
              )}
              {(client.adresse || client.ville) && (
                <div className="flex items-start gap-2 py-2 text-sm">
                  <MapPin className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                  <div>
                    {client.adresse && <div>{client.adresse}</div>}
                    {client.adresse_suite && <div>{client.adresse_suite}</div>}
                    <div>{[client.code_postal, client.ville, client.pays !== 'FR' ? client.pays : ''].filter(Boolean).join(' ')}</div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Données juridiques */}
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Building2 className="h-4 w-4" />Données juridiques</CardTitle></CardHeader>
            <CardContent>
              <InfoRow label="SIRET" value={client.siret} />
              <InfoRow label="TVA intracom." value={client.tva_intracommunautaire} />
              <InfoRow label="IBAN" value={client.iban} />
              <InfoRow label="Registre commerce" value={client.registre_commerce} />
            </CardContent>
          </Card>

          {/* Dernières commandes */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Commandes récentes</CardTitle>
                <Link to={`/commandes?client_id=${id}`}>
                  <Button variant="ghost" size="sm">Voir tout</Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              {commandes.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">Aucune commande</p>
              ) : (
                <div className="space-y-2">
                  {commandes.map(cmd => (
                    <Link key={cmd.id} to={`/commandes/${cmd.id}`}>
                      <div className="flex items-center gap-3 rounded-lg border p-3 hover:bg-muted/50 transition-colors">
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium font-mono truncate">{cmd.reference}</div>
                          <div className="text-xs text-muted-foreground whitespace-nowrap">{cmd.date_commande}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Badge variant={STATUT_VARIANTS[cmd.statut] ?? 'secondary'} className="text-xs whitespace-nowrap">
                            {STATUT_LABELS[cmd.statut] ?? cmd.statut}
                          </Badge>
                          <span className="text-sm font-semibold whitespace-nowrap">
                            {cmd.total_ttc.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Colonne droite */}
        <div className="space-y-6">
          {/* Solde */}
          <Card className={client.solde > 0 ? 'border-destructive/30' : ''}>
            <CardHeader><CardTitle>Compte</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Solde</p>
                <p className={`text-2xl font-bold ${client.solde > 0 ? 'text-destructive' : 'text-green-600'}`}>
                  {client.solde.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                </p>
              </div>
              <InfoRow label="Encours autorisé" value={client.encours_autorise ? client.encours_autorise.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' }) : null} />
              <InfoRow label="Remise" value={client.remise_accordee ? `${client.remise_accordee}%` : null} />
            </CardContent>
          </Card>

          {/* Commercial */}
          <Card>
            <CardHeader><CardTitle>Commercial</CardTitle></CardHeader>
            <CardContent>
              <InfoRow label="Code tarif" value={client.code_tarif} />
              <InfoRow label="Représentant" value={client.representant} />
              <InfoRow label="Mode règlement" value={client.mode_reglement} />
            </CardContent>
          </Card>

          {/* Notes */}
          {(client.note || client.observation) && (
            <Card>
              <CardHeader><CardTitle>Notes</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {client.note && <p className="text-sm text-muted-foreground">{client.note}</p>}
                {client.observation && <p className="text-sm text-muted-foreground italic">{client.observation}</p>}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
