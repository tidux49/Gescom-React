import { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle, Truck, Package, XCircle, Clock, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface CommandeAchat {
  id: string;
  reference: string;
  fournisseur_id: string;
  fournisseur_nom: string;
  fournisseur_code: string;
  date_commande: string;
  date_livraison_prevue?: string;
  date_reception?: string;
  statut: string;
  lignes: Array<{
    article_id: string;
    article_code: string;
    designation: string;
    unite: string;
    qte_commandee: number;
    qte_recue: number;
    prix_achat_ht: number;
    taux_tva: number;
    montant_ht: number;
    montant_ttc: number;
  }>;
  total_ht: number;
  total_tva: number;
  total_ttc: number;
  note: string;
  lieu_livraison: string;
}

const STATUTS: Record<string, { label: string; color: string; icon: any }> = {
  brouillon:    { label: 'Brouillon',    color: 'bg-gray-100 text-gray-600',    icon: Clock },
  confirmee:    { label: 'Confirmée',    color: 'bg-blue-100 text-blue-700',    icon: CheckCircle },
  en_livraison: { label: 'En livraison', color: 'bg-orange-100 text-orange-700', icon: Truck },
  receptionnee: { label: 'Réceptionnée', color: 'bg-green-100 text-green-700',  icon: Package },
  annulee:      { label: 'Annulée',      color: 'bg-red-100 text-red-700',      icon: XCircle },
};

const TRANSITIONS: Record<string, string[]> = {
  brouillon: ['confirmee', 'annulee'],
  confirmee: ['en_livraison', 'annulee'],
  en_livraison: ['receptionnee'],
  receptionnee: [],
  annulee: [],
};

export default function CommandeAchatDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [commande, setCommande] = useState<CommandeAchat | null>(null);
  const [loading, setLoading] = useState(true);
  const [changingStatut, setChangingStatut] = useState(false);
  const [showReception, setShowReception] = useState(false);
  const [qtesRecues, setQtesRecues] = useState<Record<number, string>>({});
  const [dateReception, setDateReception] = useState(new Date().toISOString().split('T')[0]);
  const [receptionnant, setReceptionnant] = useState(false);

  const reload = async () => {
    const res = await fetch(`/api/commandes-achat/${id}`);
    const data = await res.json();
    setCommande(data);
    setLoading(false);
  };

  useEffect(() => { reload(); }, [id]);

  const changeStatut = async (statut: string) => {
    setChangingStatut(true);
    await fetch(`/api/commandes-achat/${id}/statut`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ statut }),
    });
    await reload();
    setChangingStatut(false);
  };

  const handleReception = async () => {
    setReceptionnant(true);
    const lignesRecu = commande!.lignes.map((l, i) => ({
      article_id: l.article_id,
      article_code: l.article_code,
      designation: l.designation,
      qte_recue: parseFloat(qtesRecues[i] ?? '0') || 0,
    }));
    await fetch(`/api/commandes-achat/${id}/reception`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date_reception: dateReception, lignes: lignesRecu, mise_a_jour_stock: true }),
    });
    await reload();
    setShowReception(false);
    setReceptionnant(false);
  };

  const fmt = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2 });
  const fmtDate = (s?: string) => s ? new Date(s).toLocaleDateString('fr-FR') : '—';

  if (loading) return <div className="py-16 text-center text-muted-foreground">Chargement…</div>;
  if (!commande) return <div className="py-16 text-center text-muted-foreground">Commande introuvable</div>;

  const s = STATUTS[commande.statut] ?? { label: commande.statut, color: 'bg-gray-100 text-gray-600', icon: Clock };
  const SIcon = s.icon;
  const transitions = TRANSITIONS[commande.statut] ?? [];

  return (
    <div className="container mx-auto max-w-5xl px-6 py-8 space-y-6 animate-fade-in">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/commandes-achat')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold font-mono">{commande.reference}</h1>
              <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium', s.color)}>
                <SIcon className="h-3 w-3" />{s.label}
              </span>
            </div>
            <p className="text-sm text-muted-foreground">{commande.fournisseur_nom}</p>
          </div>
        </div>
        {/* Actions workflow */}
        <div className="flex gap-2">
          {transitions.includes('confirmee') && (
            <Button size="sm" disabled={changingStatut} onClick={() => changeStatut('confirmee')}>
              <CheckCircle className="h-4 w-4 mr-1" />Confirmer
            </Button>
          )}
          {transitions.includes('en_livraison') && (
            <Button size="sm" variant="outline" disabled={changingStatut} onClick={() => changeStatut('en_livraison')}>
              <Truck className="h-4 w-4 mr-1" />En livraison
            </Button>
          )}
          {(transitions.includes('receptionnee') || commande.statut === 'en_livraison') && (
            <Button size="sm" variant="outline" onClick={() => setShowReception(!showReception)}>
              <Package className="h-4 w-4 mr-1" />Réceptionner
            </Button>
          )}
          {transitions.includes('annulee') && (
            <Button size="sm" variant="destructive" disabled={changingStatut} onClick={() => changeStatut('annulee')}>
              <XCircle className="h-4 w-4 mr-1" />Annuler
            </Button>
          )}
        </div>
      </div>

      {/* Infos */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Date commande', value: fmtDate(commande.date_commande) },
          { label: 'Livraison prévue', value: fmtDate(commande.date_livraison_prevue) },
          { label: 'Réception', value: fmtDate(commande.date_reception) },
          { label: 'Lieu livraison', value: commande.lieu_livraison || '—' },
        ].map(({ label, value }) => (
          <Card key={label}>
            <CardContent className="pt-4 pb-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="font-medium text-sm mt-0.5">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Réception panel */}
      {showReception && (
        <Card className="border-orange-200 bg-orange-50/50">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <RotateCcw className="h-4 w-4" />Saisir les quantités reçues
            </CardTitle>
            <CardDescription>Le stock des articles sera mis à jour automatiquement.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Date de réception</Label>
              <Input type="date" value={dateReception} onChange={e => setDateReception(e.target.value)} className="max-w-xs" />
            </div>
            <div className="space-y-2">
              {commande.lignes.map((l, i) => (
                <div key={i} className="flex items-center gap-4 py-2 border-b last:border-0">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{l.designation}</p>
                    <p className="text-xs text-muted-foreground">Commandé : {l.qte_commandee} — Déjà reçu : {l.qte_recue}</p>
                  </div>
                  <div className="w-28 shrink-0">
                    <Input type="number" step="0.01" min="0" placeholder="0"
                      value={qtesRecues[i] ?? ''}
                      onChange={e => setQtesRecues(q => ({ ...q, [i]: e.target.value }))}
                      className="text-sm" />
                  </div>
                  <span className="text-xs text-muted-foreground w-6 shrink-0">{l.unite}</span>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Button onClick={handleReception} disabled={receptionnant}>
                <Package className="h-4 w-4 mr-2" />
                {receptionnant ? 'Traitement…' : 'Valider la réception'}
              </Button>
              <Button variant="outline" onClick={() => setShowReception(false)}>Annuler</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Lignes */}
      <Card>
        <CardHeader><CardTitle className="text-base">Lignes de commande</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[540px]">
            <thead>
              <tr className="border-b bg-muted/40">
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Article</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground w-28">Qté cmdée</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground w-28">Qté reçue</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground hidden md:table-cell w-24">PA HT</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground hidden md:table-cell w-24">Total HT</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground w-28">Total TTC</th>
              </tr>
            </thead>
            <tbody>
              {commande.lignes.map((l, i) => {
                const complet = l.qte_recue >= l.qte_commandee;
                return (
                  <tr key={i} className="border-b last:border-0">
                    <td className="px-4 py-3">
                      <div className="font-medium line-clamp-1">{l.designation}</div>
                      {l.article_code && <div className="text-xs text-muted-foreground font-mono">{l.article_code}</div>}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs whitespace-nowrap">{l.qte_commandee} {l.unite}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs whitespace-nowrap">
                      <span className={complet ? 'text-green-600 font-medium' : l.qte_recue > 0 ? 'text-orange-600' : 'text-muted-foreground'}>
                        {l.qte_recue} {l.unite}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs whitespace-nowrap hidden md:table-cell">{fmt(l.prix_achat_ht)} €</td>
                    <td className="px-4 py-3 text-right font-mono text-xs whitespace-nowrap hidden md:table-cell">{fmt(l.montant_ht)} €</td>
                    <td className="px-4 py-3 text-right font-mono font-medium whitespace-nowrap">{fmt(l.montant_ttc)} €</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
          <div className="px-4 py-3 border-t bg-muted/20 space-y-1 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Total HT</span><span className="font-mono">{fmt(commande.total_ht)} €</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>TVA</span><span className="font-mono">{fmt(commande.total_tva)} €</span>
            </div>
            <div className="flex justify-between font-semibold text-base pt-1 border-t">
              <span>Total TTC</span><span className="font-mono text-primary">{fmt(commande.total_ttc)} €</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {commande.note && (
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-muted-foreground mb-1">Note</p>
            <p className="text-sm">{commande.note}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
