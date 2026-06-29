/**
 * FEN_REMISE_BANQUE.wdw — Mode CONSULTATION
 * Détail d'une remise en banque avec ses encaissements liés
 */
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Landmark, ArrowLeft, Trash2, CheckCircle2, Clock, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
  encaissements: {
    id: string; reference: string; client_nom: string;
    date_encaissement: string; mode_paiement: string;
    reference_banque: string; montant: number; factures: string;
  }[];
};

const fmt = (v: number) =>
  v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const MODE_LABELS: Record<string, string> = {
  CHEQUE: 'Chèque', ESPECE: 'Espèces', VIREMENT: 'Virement',
  CB: 'CB', LCR: 'LCR', PRELEVEMENT: 'Prélèvement',
};

export default function RemiseBanqueDetail() {
  const { id }    = useParams<{ id: string }>();
  const navigate  = useNavigate();
  const [remise,  setRemise]  = useState<RemiseBanque | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    api.request<RemiseBanque>(`/api/remises-banque/${id}`)
      .then(setRemise)
      .finally(() => setLoading(false));
  }, [id]);

  const supprimer = async () => {
    if (!remise) return;
    if (!confirm(`Supprimer la remise ${remise.numero} ?`)) return;
    try {
      await api.request<void>(`/api/remises-banque/${remise.id}`, { method: 'DELETE' });
      navigate('/remises-banque');
    } catch (e: any) {
      alert(e.message || 'Erreur lors de la suppression');
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto max-w-4xl px-6 py-16 text-center text-muted-foreground">
        Chargement…
      </div>
    );
  }

  if (!remise) {
    return (
      <div className="container mx-auto max-w-4xl px-6 py-16 text-center">
        <p className="text-muted-foreground">Remise introuvable.</p>
        <Button className="mt-4" onClick={() => navigate('/remises-banque')}>Retour</Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-4xl px-6 py-10 space-y-8 animate-fade-in">
      {/* En-tête */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/remises-banque')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
              <Landmark className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight font-mono">{remise.numero}</h1>
              <p className="text-muted-foreground text-sm">{remise.libelle}</p>
            </div>
          </div>
        </div>
        {!remise.transfert_compta && (
          <Button variant="destructive" size="sm" onClick={supprimer}>
            <Trash2 className="h-3.5 w-3.5 mr-1.5" />Supprimer
          </Button>
        )}
      </div>

      {/* Carte récap */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Date remise',   value: remise.date_remise },
          { label: 'Banque',        value: remise.banque },
          { label: 'Mode paiement', value: MODE_LABELS[remise.mode_paiement] ?? remise.mode_paiement },
          { label: 'Statut compta', value: remise.transfert_compta ? 'Comptabilisée' : 'En attente' },
        ].map(({ label, value }) => (
          <Card key={label}>
            <CardContent className="pt-4 pb-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="font-semibold text-sm mt-0.5">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Montant total */}
      <Card className="bg-primary/5 border-primary/20">
        <CardContent className="pt-6 pb-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">
              Montant total remis (RE_MONTANT)
            </p>
            <p className="text-3xl font-bold">{fmt(remise.montant_total)} €</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">{remise.nb_encaissements} encaissement(s)</p>
            {remise.transfert_compta ? (
              <span className="inline-flex items-center gap-1 text-sm text-green-700 font-medium">
                <CheckCircle2 className="h-4 w-4" />Comptabilisée
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                <Clock className="h-4 w-4" />En attente
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Liste des encaissements */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Receipt className="h-4 w-4" />
            Encaissements inclus
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {remise.encaissements.length === 0 ? (
            <div className="py-10 text-center text-muted-foreground text-sm">
              Aucun encaissement associé
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/30">
                <tr>
                  <th className="px-4 py-2.5 text-left font-medium text-muted-foreground text-xs">Référence</th>
                  <th className="px-4 py-2.5 text-left font-medium text-muted-foreground text-xs">Client</th>
                  <th className="px-4 py-2.5 text-left font-medium text-muted-foreground text-xs">Date</th>
                  <th className="px-4 py-2.5 text-left font-medium text-muted-foreground text-xs">N° chèque</th>
                  <th className="px-4 py-2.5 text-left font-medium text-muted-foreground text-xs">Factures</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground text-xs">Montant</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {remise.encaissements.map(enc => (
                  <tr key={enc.id} className="hover:bg-muted/20">
                    <td className="px-4 py-2.5 font-mono text-xs">{enc.reference}</td>
                    <td className="px-4 py-2.5 text-xs">{enc.client_nom}</td>
                    <td className="px-4 py-2.5 font-mono text-xs">{enc.date_encaissement}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                      {enc.reference_banque}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground max-w-[180px] truncate">
                      {enc.factures}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-sm font-semibold">
                      {fmt(enc.montant)} €
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t bg-muted/20">
                <tr>
                  <td colSpan={5} className="px-4 py-3 text-sm font-semibold">Total</td>
                  <td className="px-4 py-3 text-right font-mono text-sm font-bold">
                    {fmt(remise.montant_total)} €
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
