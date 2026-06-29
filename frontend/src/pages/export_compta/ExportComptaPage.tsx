/**
 * Page principale Export Comptable — Phase 12
 * Miroir de FEN_TRANSFERT_COMPTA_NEW.wdw :
 *   - Sélection type export (SEL_TRANSFERTCOMPTA : 5 options)
 *   - Période de transfert (PDateDebut / PDateFin)
 *   - Prévisualisation TABLE_TRANSFERT (BT_CONTROLE)
 *   - Transfert vers logiciel comptable (BT_VALIDER → PL_TRANSFERT_VERS_COMPTA)
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileOutput, Search, CheckCircle, AlertCircle, Download, ArrowRight,
} from 'lucide-react';
import { Button }   from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input }    from '@/components/ui/input';
import { Label }    from '@/components/ui/label';
import { Badge }    from '@/components/ui/badge';
import { cn }       from '@/lib/utils';
import { api }      from '@/lib/api';

// ─── Types ───────────────────────────────────────────────────────────────────

type TypeExport = 'tout' | 'ventes' | 'encaissements' | 'remises_banque' | 'avoirs';

type Ecriture = {
  journal: string;
  date: string;
  compte: string;
  contrepartie: string;
  libelle: string;
  num_piece: string;
  type_ecriture: string;
  taux_tva: string;
  mode_paiement: string;
  debit: number;
  credit: number;
  montant_ht: number;
  document_id: string;
  client_id: string;
  client_nom: string;
};

type PreviewResult = {
  date_debut: string;
  date_fin: string;
  type_export: string;
  nb_ecritures: number;
  total_debit: number;
  total_credit: number;
  equilibre: boolean;
  ecritures: Ecriture[];
};

// ─── Constantes (miroir SEL_TRANSFERTCOMPTA) ─────────────────────────────────

const TYPES_EXPORT: { value: TypeExport; label: string; description: string }[] = [
  { value: 'tout',           label: 'Tout',                description: 'Ventes + encaissements + remises banque + avoirs' },
  { value: 'ventes',         label: 'Ventes uniquement',   description: 'Factures non transférées (PL_VENTE_REMISE)' },
  { value: 'encaissements',  label: 'Encaissements (CE)',  description: 'Encaissements non remis en banque (PL_ENCAISSEMENT_CE)' },
  { value: 'remises_banque', label: 'Remises en banque',  description: 'Remises non transférées (PL_ENCAISSEMENT_REMISE_BANQUE_NEW)' },
  { value: 'avoirs',         label: 'Avoirs',              description: 'Avoirs comptabilisés' },
];

const TYPE_LABELS: Record<string, string> = {
  VENTE:          'Vente',
  VENTE_HT:       'Vente HT',
  TVA:            'TVA',
  ENCAISSEMENT:   'Encaissement',
  REMISE_BANQUE:  'Remise banque',
  AVOIR:          'Avoir',
  AVOIR_HT:       'Avoir HT',
  TVA_AVOIR:      'TVA avoir',
};

function fmt(n: number | string): string {
  const v = typeof n === 'string' ? parseFloat(n.replace(',', '.')) : n;
  return isNaN(v) ? '0,00' : v.toFixed(2).replace('.', ',');
}

// ─────────────────────────────────────────────────────────────────────────────

export default function ExportComptaPage() {
  const navigate = useNavigate();

  const today = new Date().toISOString().slice(0, 10);
  const firstOfMonth = today.slice(0, 8) + '01';

  const [typeExport,     setTypeExport]     = useState<TypeExport>('tout');
  const [dateDebut,      setDateDebut]      = useState(firstOfMonth);
  const [dateFin,        setDateFin]        = useState(today);
  const [dejaTransfere,  setDejaTransfere]  = useState(false);
  const [preview,        setPreview]        = useState<PreviewResult | null>(null);
  const [loading,        setLoading]        = useState(false);
  const [transfert,      setTransfert]      = useState(false);
  const [error,          setError]          = useState('');
  const [success,        setSuccess]        = useState('');

  // ─── Prévisualisation (miroir BT_CONTROLE → PL_PREP_ENVOI) ───────────────

  async function handlePreview() {
    if (!dateDebut || !dateFin) { setError('Veuillez saisir les dates de début et de fin.'); return; }
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const data = await api.exportCompta.preview({
        type_export:    typeExport,
        date_debut:     dateDebut,
        date_fin:       dateFin,
        deja_transfere: dejaTransfere,
      });
      setPreview(data as PreviewResult);
    } catch (e: unknown) {
      setError((e as Error).message || 'Erreur prévisualisation');
    } finally {
      setLoading(false);
    }
  }

  // ─── Transfert (miroir BT_VALIDER → PL_TRANSFERT_VERS_COMPTA) ────────────

  async function handleTransfert() {
    if (!preview || preview.nb_ecritures === 0) return;
    setError('');
    setSuccess('');
    setTransfert(true);
    try {
      const result = await api.exportCompta.transfert({
        date_debut:     dateDebut,
        date_fin:       dateFin,
        type_export:    typeExport,
        deja_transfere: dejaTransfere,
      }) as { id: string; numero: string; nb_ecritures: number };
      setSuccess(`Transfert ${result.numero} effectué — ${result.nb_ecritures} écriture(s).`);
      setPreview(null);
    } catch (e: unknown) {
      setError((e as Error).message || 'Erreur transfert');
    } finally {
      setTransfert(false);
    }
  }

  return (
    <div className="container mx-auto max-w-7xl px-6 py-8 space-y-8 animate-fade-in">

      {/* En-tête */}
      <div className="flex items-center gap-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
          <FileOutput className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Export comptable</h1>
          <p className="text-sm text-muted-foreground">
            Transfert des écritures vers le logiciel de comptabilité (journal CSV)
          </p>
        </div>
        <Button variant="outline" size="sm" className="ml-auto" onClick={() => navigate('/export-compta/archives')}>
          Voir les archives
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>

      {/* Paramètres */}
      <Card>
        <CardHeader>
          <CardTitle>Paramètres du transfert</CardTitle>
          <CardDescription>
            Sélectionnez le type d'export et la période comptable à transférer.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">

          {/* Type export (SEL_TRANSFERTCOMPTA) */}
          <div>
            <Label className="text-sm font-medium mb-3 block">Type d'export</Label>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {TYPES_EXPORT.map(opt => (
                <button
                  key={opt.value}
                  onClick={() => { setTypeExport(opt.value); setPreview(null); }}
                  className={cn(
                    'text-left rounded-lg border p-4 transition-colors',
                    typeExport === opt.value
                      ? 'border-primary bg-primary/5 ring-1 ring-primary'
                      : 'border-border hover:bg-muted',
                  )}
                >
                  <div className="font-medium text-sm">{opt.label}</div>
                  <div className="text-xs text-muted-foreground mt-1">{opt.description}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Période */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="date_debut">Date de début</Label>
              <Input
                id="date_debut"
                type="date"
                value={dateDebut}
                onChange={e => { setDateDebut(e.target.value); setPreview(null); }}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="date_fin">Date de fin</Label>
              <Input
                id="date_fin"
                type="date"
                value={dateFin}
                onChange={e => { setDateFin(e.target.value); setPreview(null); }}
              />
            </div>
          </div>

          {/* Option : inclure déjà transférés */}
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={dejaTransfere}
              onChange={e => { setDejaTransfere(e.target.checked); setPreview(null); }}
              className="h-4 w-4 rounded border border-input accent-primary"
            />
            <span className="text-sm">Inclure les pièces déjà transférées (INT_DejaTransfere)</span>
          </label>

          {/* Erreur / Succès */}
          {error && (
            <div className="flex items-center gap-2 rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}
          {success && (
            <div className="flex items-center gap-2 rounded-md bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-700">
              <CheckCircle className="h-4 w-4 shrink-0" />
              {success}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3">
            <Button onClick={handlePreview} disabled={loading}>
              <Search className="mr-2 h-4 w-4" />
              {loading ? 'Chargement…' : 'Prévisualiser les écritures'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* TABLE_TRANSFERT — prévisualisation */}
      {preview && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <CardTitle>
                  Écritures à transférer
                  <Badge variant="secondary" className="ml-3">{preview.nb_ecritures}</Badge>
                </CardTitle>
                <CardDescription>
                  Période {preview.date_debut} → {preview.date_fin}
                  {' · '}
                  Débit : {fmt(preview.total_debit)} € / Crédit : {fmt(preview.total_credit)} €
                  {preview.equilibre
                    ? <span className="ml-2 text-green-600 font-medium">✓ Équilibré</span>
                    : <span className="ml-2 text-destructive font-medium">⚠ Déséquilibré</span>
                  }
                </CardDescription>
              </div>
              <Button
                onClick={handleTransfert}
                disabled={transfert || preview.nb_ecritures === 0}
              >
                <Download className="mr-2 h-4 w-4" />
                {transfert ? 'Transfert en cours…' : 'Valider le transfert'}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="border-b bg-muted/50">
                  <tr>
                    {['Journal','Date','Compte','Contrepartie','Libellé','Pièce','Type','Taux','Mode paiement','Débit','Crédit','Montant HT'].map(h => (
                      <th key={h} className="px-3 py-2.5 text-left font-semibold text-muted-foreground whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {preview.ecritures.map((e, i) => (
                    <tr key={i} className="hover:bg-muted/30 transition-colors">
                      <td className="px-3 py-2 font-mono font-semibold text-primary">{e.journal}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{e.date}</td>
                      <td className="px-3 py-2 font-mono">{e.compte}</td>
                      <td className="px-3 py-2 font-mono text-muted-foreground">{e.contrepartie}</td>
                      <td className="px-3 py-2 max-w-xs truncate">{e.libelle}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{e.num_piece}</td>
                      <td className="px-3 py-2">
                        <Badge variant="outline" className="text-xs">
                          {TYPE_LABELS[e.type_ecriture] ?? e.type_ecriture}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-right">{e.taux_tva ? `${e.taux_tva}%` : ''}</td>
                      <td className="px-3 py-2">{e.mode_paiement}</td>
                      <td className="px-3 py-2 text-right font-mono">
                        {e.debit > 0 ? <span className="text-blue-600 font-semibold">{fmt(e.debit)}</span> : ''}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {e.credit > 0 ? <span className="text-green-600 font-semibold">{fmt(e.credit)}</span> : ''}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {e.montant_ht > 0 ? fmt(e.montant_ht) : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
                {preview.ecritures.length > 0 && (
                  <tfoot className="border-t bg-muted/50 font-semibold text-xs">
                    <tr>
                      <td colSpan={9} className="px-3 py-2 text-muted-foreground">Total</td>
                      <td className="px-3 py-2 text-right font-mono text-blue-600">{fmt(preview.total_debit)}</td>
                      <td className="px-3 py-2 text-right font-mono text-green-600">{fmt(preview.total_credit)}</td>
                      <td />
                    </tr>
                  </tfoot>
                )}
              </table>
              {preview.ecritures.length === 0 && (
                <div className="py-12 text-center text-muted-foreground">
                  <FileOutput className="h-8 w-8 mx-auto mb-3 opacity-30" />
                  <p>Aucune écriture à transférer sur cette période.</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
