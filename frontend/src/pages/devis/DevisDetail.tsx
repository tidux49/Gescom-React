import { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  ArrowLeft, Pencil, Trash2, Send, CheckCircle, XCircle,
  AlertTriangle, ArrowRight, Clock, FileCheck, ShoppingCart,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface Devis {
  id: string;
  reference: string;
  client_id: string;
  client_nom: string;
  objet: string;
  date_devis: string;
  date_validite?: string;
  statut: string;
  transfere: boolean;
  commande_id?: string;
  vendeur: string;
  mode_reglement: string;
  note: string;
  lignes: Array<{
    reference: string; designation: string; quantite: number; unite: string;
    prix_unitaire_ht: number; remise_pct: number; taux_tva: number;
    montant_ht: number; montant_ttc: number;
  }>;
  total_ht: number;
  total_tva: number;
  total_ttc: number;
}

const STATUTS: Record<string, { label: string; color: string; icon: any }> = {
  brouillon: { label: 'Brouillon', color: 'bg-gray-100 text-gray-700',    icon: Clock },
  envoye:    { label: 'Envoyé',    color: 'bg-blue-100 text-blue-700',    icon: FileCheck },
  accepte:   { label: 'Accepté',   color: 'bg-green-100 text-green-700',  icon: CheckCircle },
  refuse:    { label: 'Refusé',    color: 'bg-red-100 text-red-700',      icon: XCircle },
  expire:    { label: 'Expiré',    color: 'bg-orange-100 text-orange-700', icon: AlertTriangle },
};

const TRANSITIONS: Record<string, Array<{ to: string; label: string; variant: any; icon: any }>> = {
  brouillon: [
    { to: 'envoye', label: 'Marquer envoyé', variant: 'default',     icon: Send },
    { to: 'accepte', label: 'Accepté direct', variant: 'outline',    icon: CheckCircle },
    { to: 'refuse',  label: 'Refusé',         variant: 'destructive', icon: XCircle },
  ],
  envoye: [
    { to: 'accepte', label: 'Accepté', variant: 'default',     icon: CheckCircle },
    { to: 'refuse',  label: 'Refusé',  variant: 'destructive', icon: XCircle },
    { to: 'expire',  label: 'Expiré',  variant: 'outline',     icon: AlertTriangle },
  ],
};

export default function DevisDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [devis, setDevis] = useState<Devis | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [transfering, setTransfering] = useState(false);

  const load = async () => {
    const res = await fetch(`/api/devis/${id}`);
    if (!res.ok) { navigate('/devis'); return; }
    setDevis(await res.json());
    setLoading(false);
  };

  useEffect(() => { load(); }, [id]);

  const changeStatut = async (statut: string) => {
    setActing(true);
    await fetch(`/api/devis/${id}/statut`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ statut }),
    });
    await load();
    setActing(false);
  };

  const transferer = async () => {
    if (!confirm('Transférer ce devis en commande vente ? Le devis sera marqué comme transféré.')) return;
    setTransfering(true);
    const res = await fetch(`/api/devis/${id}/transferer`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      navigate(`/commandes/${data.commande_id}`);
    } else {
      const d = await res.json();
      alert(d.detail ?? 'Erreur lors du transfert');
      setTransfering(false);
    }
  };

  const supprimer = async () => {
    if (!devis || !confirm(`Supprimer le devis ${devis.reference} ?`)) return;
    const res = await fetch(`/api/devis/${id}`, { method: 'DELETE' });
    if (res.ok) navigate('/devis');
    else { const d = await res.json(); alert(d.detail); }
  };

  const fmt     = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2 });
  const fmtDate = (s?: string) => s ? new Date(s).toLocaleDateString('fr-FR') : '—';

  if (loading) return <div className="py-16 text-center text-muted-foreground">Chargement…</div>;
  if (!devis)  return null;

  const s = STATUTS[devis.statut] ?? STATUTS.brouillon;
  const SIcon = s.icon;
  const transitions = TRANSITIONS[devis.statut] ?? [];
  const canEdit = ['brouillon', 'envoye'].includes(devis.statut) && !devis.transfere;
  const canTransfer = ['brouillon', 'envoye', 'accepte'].includes(devis.statut) && !devis.transfere;
  const isExpired = devis.date_validite && devis.statut === 'envoye' && new Date(devis.date_validite) < new Date();

  return (
    <div className="container mx-auto max-w-5xl px-6 py-8 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/devis')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold font-mono">{devis.reference}</h1>
              <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium', s.color)}>
                <SIcon className="h-3 w-3" />{s.label}
              </span>
              {devis.transfere && (
                <Badge variant="secondary" className="text-xs gap-1 bg-green-100 text-green-700">
                  <ArrowRight className="h-3 w-3" />Transféré en commande
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground mt-0.5">
              <Link to={`/clients/${devis.client_id}`} className="hover:text-primary hover:underline">
                {devis.client_nom}
              </Link>
              {devis.objet && <span> · {devis.objet}</span>}
            </p>
            {isExpired && (
              <p className="text-xs text-destructive font-medium mt-1 flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" />Validité expirée le {fmtDate(devis.date_validite)}
              </p>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-2 shrink-0">
          {transitions.map(t => {
            const TIcon = t.icon;
            return (
              <Button key={t.to} size="sm" variant={t.variant} disabled={acting}
                onClick={() => changeStatut(t.to)}>
                <TIcon className="h-3.5 w-3.5 mr-1" />{t.label}
              </Button>
            );
          })}
          {canTransfer && (
            <Button size="sm" variant="default" disabled={transfering} onClick={transferer}
              className="bg-green-600 hover:bg-green-700">
              <ShoppingCart className="h-3.5 w-3.5 mr-1" />
              {transfering ? 'Transfert…' : 'Transférer en commande'}
            </Button>
          )}
          {devis.transfere && devis.commande_id && (
            <Link to={`/commandes/${devis.commande_id}`}>
              <Button size="sm" variant="outline">
                <ShoppingCart className="h-3.5 w-3.5 mr-1" />Voir la commande
              </Button>
            </Link>
          )}
          {canEdit && (
            <Link to={`/devis/${id}/edit`}>
              <Button size="sm" variant="outline"><Pencil className="h-3.5 w-3.5 mr-1" />Modifier</Button>
            </Link>
          )}
          {!devis.transfere && (
            <Button size="sm" variant="destructive" onClick={supprimer}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Infos */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Date du devis',  value: fmtDate(devis.date_devis) },
          { label: 'Validité',       value: fmtDate(devis.date_validite) },
          { label: 'Mode règlement', value: devis.mode_reglement || '—' },
          { label: 'Vendeur',        value: devis.vendeur || '—' },
        ].map(({ label, value }) => (
          <Card key={label}>
            <CardContent className="pt-4 pb-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="font-medium text-sm mt-0.5 truncate">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Lignes */}
      <Card>
        <CardHeader><CardTitle className="text-base">Lignes du devis</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[520px]">
              <thead>
                <tr className="border-b bg-muted/40">
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell w-24">Réf.</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Désignation</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground w-24">Qté</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground hidden md:table-cell w-28">PU HT</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground hidden md:table-cell w-20">Rem%</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground hidden md:table-cell w-16">TVA%</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground w-28">Total TTC</th>
                </tr>
              </thead>
              <tbody>
                {devis.lignes.map((l, i) => (
                  <tr key={i} className="border-b last:border-0 hover:bg-muted/20">
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground hidden sm:table-cell whitespace-nowrap">{l.reference || '—'}</td>
                    <td className="px-4 py-3 font-medium">
                      <span className="line-clamp-2">{l.designation}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs whitespace-nowrap">{l.quantite} {l.unite}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs whitespace-nowrap hidden md:table-cell">{fmt(l.prix_unitaire_ht)} €</td>
                    <td className="px-4 py-3 text-right text-xs text-muted-foreground whitespace-nowrap hidden md:table-cell">
                      {l.remise_pct ? `${l.remise_pct}%` : '—'}
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-muted-foreground whitespace-nowrap hidden md:table-cell">{l.taux_tva}%</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold whitespace-nowrap">{fmt(l.montant_ttc)} €</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totaux */}
          <div className="px-4 py-3 border-t bg-muted/20 space-y-1 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Total HT</span><span className="font-mono">{fmt(devis.total_ht)} €</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>TVA</span><span className="font-mono">{fmt(devis.total_tva)} €</span>
            </div>
            <div className="flex justify-between font-bold text-base pt-1 border-t">
              <span>Total TTC</span>
              <span className="font-mono text-primary">{fmt(devis.total_ttc)} €</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Note */}
      {devis.note && (
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-muted-foreground mb-1">Note interne</p>
            <p className="text-sm">{devis.note}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
