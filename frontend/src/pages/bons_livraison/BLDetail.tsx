import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Truck, ArrowLeft, CheckCircle, FileText, Trash2, ClipboardList,
  Package, Calendar, AlertCircle, ArrowRight
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface BL {
  id: string;
  reference: string;
  commande_id: string;
  commande_reference: string;
  client_id: string;
  client_nom: string;
  date_bl: string;
  date_livraison?: string;
  statut: string;
  lignes: Ligne[];
  transporteur: string;
  nb_colis: number;
  poids_total: number;
  note: string;
  total_ht: number;
  total_tva: number;
  total_ttc: number;
  facture_id?: string;
  facture_reference?: string;
  adresse_livraison?: Record<string, string>;
}

interface Ligne {
  reference: string;
  designation: string;
  quantite: number;
  quantite_commandee: number;
  prix_unitaire_ht: number;
  remise_pct: number;
  taux_tva: number;
  montant_ht: number;
  unite: string;
}

const STATUTS: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; color: string }> = {
  brouillon:  { label: 'Brouillon',  variant: 'outline',     color: 'text-muted-foreground' },
  valide:     { label: 'Validé',     variant: 'secondary',   color: 'text-green-600' },
  transfere:  { label: 'Facturé',    variant: 'default',     color: 'text-primary' },
  annule:     { label: 'Annulé',     variant: 'destructive', color: 'text-destructive' },
};

export default function BLDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [bl, setBl] = useState<BL | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/bons-livraison/${id}`)
      .then(r => r.json())
      .then(data => { setBl(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [id]);

  const action = async (url: string, label: string) => {
    if (!confirm(`Confirmer : ${label} ?`)) return;
    setWorking(true); setError('');
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' } });
    if (res.ok) {
      const data = await res.json();
      if (data.facture_id) navigate(`/factures`);
      else { const fresh = await fetch(`/api/bons-livraison/${id}`).then(r => r.json()); setBl(fresh); }
    } else {
      const err = await res.json().catch(() => ({}));
      setError(err.detail || 'Erreur');
    }
    setWorking(false);
  };

  const deleteBl = async () => {
    if (!confirm('Supprimer ce bon de livraison ?')) return;
    setWorking(true);
    const res = await fetch(`/api/bons-livraison/${id}`, { method: 'DELETE' });
    if (res.ok || res.status === 204) navigate('/bons-livraison');
    else { const err = await res.json().catch(() => ({})); setError(err.detail || 'Erreur'); }
    setWorking(false);
  };

  const fmt = (n?: number) =>
    (n ?? 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
  const fmtDate = (d?: string) => d ? new Date(d).toLocaleDateString('fr-FR') : '—';

  if (loading) return (
    <div className="flex justify-center py-20 text-muted-foreground animate-fade-in">Chargement…</div>
  );
  if (!bl) return (
    <div className="flex justify-center py-20 text-destructive">BL introuvable</div>
  );

  const s = STATUTS[bl.statut] ?? { label: bl.statut, variant: 'outline' as const, color: '' };

  return (
    <div className="container mx-auto max-w-5xl px-6 py-8 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={() => navigate('/bons-livraison')}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Retour
        </Button>
        <Badge variant={s.variant} className="text-sm px-3 py-1">{s.label}</Badge>
      </div>

      {/* Titre */}
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
          <Truck className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{bl.reference}</h1>
          <p className="text-muted-foreground">{bl.client_nom}</p>
          {bl.commande_reference && (
            <div className="flex items-center gap-1 mt-1 text-sm text-muted-foreground">
              <ClipboardList className="h-3.5 w-3.5" />
              Commande : <Link to={`/commandes/${bl.commande_id}`} className="text-primary hover:underline ml-1">{bl.commande_reference}</Link>
            </div>
          )}
        </div>
      </div>

      {/* Erreur */}
      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Actions */}
      {bl.statut === 'brouillon' && (
        <div className="flex flex-wrap gap-3">
          <Button
            onClick={() => action(`/api/bons-livraison/${id}/valider`, 'Valider le BL et générer les sorties de stock')}
            disabled={working}
          >
            <CheckCircle className="h-4 w-4 mr-2" />
            Valider le BL
          </Button>
          <Button variant="destructive" onClick={deleteBl} disabled={working}>
            <Trash2 className="h-4 w-4 mr-2" />
            Supprimer
          </Button>
        </div>
      )}
      {bl.statut === 'valide' && (
        <div className="flex flex-wrap gap-3">
          <Button
            onClick={() => action(`/api/bons-livraison/${id}/transferer-facture`, 'Transférer en facture')}
            disabled={working}
          >
            <FileText className="h-4 w-4 mr-2" />
            Transférer en facture
          </Button>
        </div>
      )}
      {bl.statut === 'transfere' && bl.facture_reference && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-primary/5 text-primary text-sm font-medium">
          <FileText className="h-4 w-4" />
          Transféré en facture :
          <Link to="/factures" className="underline">{bl.facture_reference}</Link>
        </div>
      )}

      {/* Infos BL */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 mb-3 text-sm font-medium text-muted-foreground">
              <Calendar className="h-4 w-4" />
              Dates
            </div>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Date BL</span><span>{fmtDate(bl.date_bl)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Livraison prévue</span><span>{fmtDate(bl.date_livraison)}</span></div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 mb-3 text-sm font-medium text-muted-foreground">
              <Package className="h-4 w-4" />
              Expédition
            </div>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Transporteur</span><span>{bl.transporteur || '—'}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Nb colis</span><span>{bl.nb_colis || '—'}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Poids total</span><span>{bl.poids_total ? `${bl.poids_total} kg` : '—'}</span></div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 mb-3 text-sm font-medium text-muted-foreground">
              <FileText className="h-4 w-4" />
              Totaux
            </div>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">HT</span><span>{fmt(bl.total_ht)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">TVA</span><span>{fmt(bl.total_tva)}</span></div>
              <div className="flex justify-between font-semibold border-t pt-1.5 mt-1.5">
                <span>TTC</span><span className="text-primary">{fmt(bl.total_ttc)}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Lignes */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Lignes du bon de livraison</CardTitle>
          <CardDescription>{bl.lignes.length} article{bl.lignes.length > 1 ? 's' : ''}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="pb-2 text-left font-medium">Article</th>
                  <th className="pb-2 text-right font-medium">Qté BL</th>
                  {bl.lignes.some(l => l.quantite_commandee) && (
                    <th className="pb-2 text-right font-medium">Qté cmdée</th>
                  )}
                  <th className="pb-2 text-right font-medium">PU HT</th>
                  <th className="pb-2 text-right font-medium">Remise</th>
                  <th className="pb-2 text-right font-medium">TVA</th>
                  <th className="pb-2 text-right font-medium">Montant HT</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {bl.lignes.map((lg, i) => (
                  <tr key={i} className="hover:bg-muted/30 transition-colors">
                    <td className="py-2.5">
                      <p className="font-medium">{lg.designation}</p>
                      {lg.reference && <p className="text-xs text-muted-foreground">{lg.reference}</p>}
                    </td>
                    <td className="py-2.5 text-right font-semibold">
                      {lg.quantite} {lg.unite}
                    </td>
                    {bl.lignes.some(l => l.quantite_commandee) && (
                      <td className="py-2.5 text-right text-muted-foreground">
                        {lg.quantite_commandee || '—'}
                      </td>
                    )}
                    <td className="py-2.5 text-right">{fmt(lg.prix_unitaire_ht)}</td>
                    <td className="py-2.5 text-right">
                      {lg.remise_pct > 0 ? `${lg.remise_pct}%` : '—'}
                    </td>
                    <td className="py-2.5 text-right">{lg.taux_tva}%</td>
                    <td className="py-2.5 text-right font-medium">{fmt(lg.montant_ht)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t font-semibold">
                  <td colSpan={4} className="pt-3 text-muted-foreground">Total</td>
                  <td className="pt-3 text-right text-primary">{fmt(bl.total_ht)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Note */}
      {bl.note && (
        <Card>
          <CardContent className="pt-4 text-sm text-muted-foreground">{bl.note}</CardContent>
        </Card>
      )}
    </div>
  );
}
