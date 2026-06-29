import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  ArrowLeft, Pencil, Trash2, AlertCircle, Loader2, User,
  Calendar, Truck, CreditCard, FileText,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api, type Commande } from '@/lib/api';

const STATUTS: Record<string, { label: string; variant: 'secondary' | 'default' | 'destructive' }> = {
  brouillon: { label: 'Brouillon', variant: 'secondary' },
  confirmee: { label: 'Confirmée', variant: 'default' },
  bl: { label: 'Bon de livraison', variant: 'default' },
  facturee: { label: 'Facturée', variant: 'secondary' },
  annulee: { label: 'Annulée', variant: 'destructive' },
};

const TRANSITIONS: Record<string, string[]> = {
  brouillon: ['confirmee', 'annulee'],
  confirmee: ['bl', 'annulee'],
  bl: ['facturee'],
  facturee: [],
  annulee: [],
};

export default function CommandeDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [commande, setCommande] = useState<Commande | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingStatut, setUpdatingStatut] = useState(false);

  useEffect(() => {
    api.commandes.get(id!).then(setCommande).catch(e => setError((e as Error).message)).finally(() => setLoading(false));
  }, [id]);

  const changeStatut = async (newStatut: string) => {
    if (!commande) return;
    setUpdatingStatut(true);
    try {
      const updated = await api.commandes.update(id!, { statut: newStatut as Commande['statut'] });
      setCommande(updated);
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setUpdatingStatut(false);
    }
  };

  const handleDelete = async () => {
    if (!commande) return;
    if (!confirm(`Supprimer la commande ${commande.reference} ?`)) return;
    try {
      await api.commandes.delete(id!);
      navigate('/commandes');
    } catch (e) {
      alert((e as Error).message);
    }
  };

  if (loading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (error || !commande) return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      <AlertCircle className="h-8 w-8 text-destructive" />
      <p className="text-muted-foreground">{error ?? 'Commande introuvable'}</p>
      <Button variant="outline" onClick={() => navigate('/commandes')}>Retour</Button>
    </div>
  );

  const statutInfo = STATUTS[commande.statut] ?? { label: commande.statut, variant: 'secondary' as const };
  const transitions = TRANSITIONS[commande.statut] ?? [];

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b bg-card">
        <div className="container mx-auto max-w-5xl px-6 py-6 animate-fade-in">
          <Button variant="ghost" size="sm" onClick={() => navigate('/commandes')} className="-ml-2 mb-4">
            <ArrowLeft className="h-4 w-4" /> Commandes
          </Button>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-semibold font-mono">{commande.reference}</h1>
                <Badge variant={statutInfo.variant}>{statutInfo.label}</Badge>
              </div>
              <Link to={`/clients/${commande.client_id}`} className="mt-1 flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
                <User className="h-3.5 w-3.5" /> {commande.client_nom}
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {/* Transitions de statut */}
              {transitions.map(s => (
                <Button
                  key={s}
                  variant="outline"
                  size="sm"
                  onClick={() => changeStatut(s)}
                  disabled={updatingStatut}
                >
                  {updatingStatut ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  → {STATUTS[s]?.label ?? s}
                </Button>
              ))}
              <Button variant="destructive" size="sm" onClick={handleDelete} disabled={['facturee', 'bl'].includes(commande.statut)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto max-w-5xl px-6 py-8 space-y-6">
        {/* Infos entête */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { icon: Calendar, label: 'Date commande', value: commande.date_commande },
            { icon: Truck, label: 'Livraison prévue', value: commande.date_livraison_prevue ?? '—' },
            { icon: CreditCard, label: 'Règlement', value: commande.mode_reglement || '—' },
            { icon: FileText, label: 'Transporteur', value: commande.transporteur || '—' },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="rounded-lg border bg-card p-3">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                <Icon className="h-3.5 w-3.5" /> {label}
              </div>
              <div className="text-sm font-medium">{value}</div>
            </div>
          ))}
        </div>

        {/* Lignes */}
        <Card>
          <CardHeader><CardTitle>Lignes de commande</CardTitle></CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[500px]">
                <thead>
                  <tr className="border-b text-xs text-muted-foreground">
                    <th className="py-2 text-left font-medium hidden sm:table-cell w-24">Réf.</th>
                    <th className="py-2 text-left font-medium">Désignation</th>
                    <th className="py-2 text-right font-medium w-20">Qté</th>
                    <th className="py-2 text-right font-medium w-24 hidden md:table-cell">PU HT</th>
                    <th className="py-2 text-right font-medium w-16 hidden lg:table-cell">Rem%</th>
                    <th className="py-2 text-right font-medium w-14 hidden lg:table-cell">TVA%</th>
                    <th className="py-2 text-right font-medium w-28 hidden md:table-cell">Mnt HT</th>
                    <th className="py-2 text-right font-medium w-28">Total TTC</th>
                  </tr>
                </thead>
                <tbody>
                  {commande.lignes.map((lg, i) => (
                    <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="py-2.5 font-mono text-xs text-muted-foreground whitespace-nowrap hidden sm:table-cell">{lg.reference || '—'}</td>
                      <td className="py-2.5 font-medium">
                        <span className="line-clamp-2">{lg.designation}</span>
                      </td>
                      <td className="py-2.5 text-right tabular-nums whitespace-nowrap">{lg.quantite} {lg.unite}</td>
                      <td className="py-2.5 text-right tabular-nums whitespace-nowrap hidden md:table-cell">
                        {lg.prix_unitaire_ht.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                      </td>
                      <td className="py-2.5 text-right tabular-nums text-muted-foreground whitespace-nowrap hidden lg:table-cell">
                        {lg.remise_pct ? `${lg.remise_pct}%` : '—'}
                      </td>
                      <td className="py-2.5 text-right tabular-nums text-muted-foreground whitespace-nowrap hidden lg:table-cell">{lg.taux_tva}%</td>
                      <td className="py-2.5 text-right tabular-nums font-medium whitespace-nowrap hidden md:table-cell">
                        {(lg.montant_ht ?? 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                      </td>
                      <td className="py-2.5 text-right tabular-nums font-semibold whitespace-nowrap">
                        {(lg.montant_ttc ?? 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Récap totaux */}
            <div className="mt-4 ml-auto max-w-xs space-y-1.5 rounded-lg border bg-muted/30 p-4">
              {[
                { label: 'Total HT', value: commande.total_ht },
                { label: 'Total TVA', value: commande.total_tva },
              ].map(({ label, value }) => (
                <div key={label} className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{label}</span>
                  <span className="tabular-nums">
                    {value.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                  </span>
                </div>
              ))}
              <div className="flex justify-between border-t pt-2 text-base font-bold">
                <span>Total TTC</span>
                <span className="text-primary tabular-nums">
                  {commande.total_ttc.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Note */}
        {commande.note && (
          <Card>
            <CardHeader><CardTitle>Note</CardTitle></CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{commande.note}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
