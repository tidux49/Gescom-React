/**
 * FEN_LISTE_DES_REMISES_EN_BANQUE.WDW + FI_REMISE_EN_BANQUE_V2.wdw
 * Liste des remises en banque + bouton « Nouvelle remise »
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Landmark, Plus, Eye, Trash2, CheckCircle2, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';

type RemiseBanque = {
  id: string;
  numero: string;
  banque: string;
  date_remise: string;
  mode_paiement: string;
  libelle: string;
  montant_total: number;
  nb_encaissements: number;
  transfert_compta: boolean;
  created_at?: string;
};

const fmt = (v: number) =>
  v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const MODE_LABELS: Record<string, string> = {
  CHEQUE: 'Chèque', ESPECE: 'Espèces', VIREMENT: 'Virement',
  CB: 'CB', LCR: 'LCR', PRELEVEMENT: 'Prélèvement',
};

export default function RemiseBanqueList() {
  const navigate = useNavigate();
  const [remises,   setRemises]   = useState<RemiseBanque[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [filtreMp,  setFiltreMp]  = useState('');
  const [filtreDeb, setFiltreDeb] = useState('');
  const [filtreFin, setFiltreFin] = useState('');
  const [total,     setTotal]     = useState(0);

  const charger = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (filtreMp)  qs.set('mode_paiement', filtreMp);
      if (filtreDeb) qs.set('date_debut', filtreDeb);
      if (filtreFin) qs.set('date_fin', filtreFin);
      const data = await api.request<{ total: number; items: RemiseBanque[] }>(
        `/api/remises-banque?${qs}`
      );
      setRemises(data.items);
      setTotal(data.total);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { charger(); }, []);

  const supprimer = async (id: string, numero: string) => {
    if (!confirm(`Supprimer la remise ${numero} ?`)) return;
    try {
      await api.request<void>(`/api/remises-banque/${id}`, { method: 'DELETE' });
      charger();
    } catch (e: any) {
      alert(e.message || 'Erreur lors de la suppression');
    }
  };

  return (
    <div className="container mx-auto max-w-5xl px-6 py-10 space-y-8 animate-fade-in">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10">
            <Landmark className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Remises en banque</h1>
            <p className="text-muted-foreground mt-1">
              Regroupement des encaissements par mode de paiement
            </p>
          </div>
        </div>
        <Button onClick={() => navigate('/remises-banque/new')}>
          <Plus className="h-4 w-4 mr-2" />Nouvelle remise
        </Button>
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap gap-4 items-end">
        <div className="space-y-1.5">
          <Label>Mode paiement</Label>
          <select
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            value={filtreMp}
            onChange={e => setFiltreMp(e.target.value)}
          >
            <option value="">Tous</option>
            {Object.entries(MODE_LABELS).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label>Date début</Label>
          <Input type="date" value={filtreDeb} onChange={e => setFiltreDeb(e.target.value)} className="w-36" />
        </div>
        <div className="space-y-1.5">
          <Label>Date fin</Label>
          <Input type="date" value={filtreFin} onChange={e => setFiltreFin(e.target.value)} className="w-36" />
        </div>
        <Button variant="outline" onClick={charger}>Filtrer</Button>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-16 text-center text-muted-foreground text-sm">Chargement…</div>
          ) : remises.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <Landmark className="h-10 w-10 mx-auto text-muted-foreground/30" />
              <p className="text-muted-foreground text-sm">Aucune remise en banque</p>
              <Button size="sm" onClick={() => navigate('/remises-banque/new')}>
                <Plus className="h-3.5 w-3.5 mr-1.5" />Créer
              </Button>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/30">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Numéro</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Date remise</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Mode</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Banque</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Libellé</th>
                  <th className="px-4 py-3 text-right font-medium text-muted-foreground">Montant</th>
                  <th className="px-4 py-3 text-center font-medium text-muted-foreground">Statut</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {remises.map(r => (
                  <tr key={r.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs font-medium">{r.numero}</td>
                    <td className="px-4 py-3 text-xs">{r.date_remise}</td>
                    <td className="px-4 py-3">
                      <Badge variant="secondary">
                        {MODE_LABELS[r.mode_paiement] ?? r.mode_paiement}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{r.banque}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground max-w-[200px] truncate">
                      {r.libelle}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm font-semibold">
                      {fmt(r.montant_total)} €
                    </td>
                    <td className="px-4 py-3 text-center">
                      {r.transfert_compta ? (
                        <span className="inline-flex items-center gap-1 text-xs text-green-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />Comptabilisée
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="h-3.5 w-3.5" />En attente
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1 justify-end">
                        <Button
                          size="icon" variant="ghost"
                          onClick={() => navigate(`/remises-banque/${r.id}`)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        {!r.transfert_compta && (
                          <Button
                            size="icon" variant="ghost"
                            className="text-destructive hover:text-destructive"
                            onClick={() => supprimer(r.id, r.numero)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {total > remises.length && (
        <p className="text-xs text-muted-foreground text-center">
          {remises.length} / {total} remises affichées
        </p>
      )}
    </div>
  );
}
