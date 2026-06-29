/**
 * FEN_REMISE_BANQUE.wdw — Formulaire de création de remise en banque
 *
 * Miroir WLangage :
 *  - SAI_BanqueRemise   → banque
 *  - CB_MODEPAIEMENT    → mode_paiement
 *  - SAI_DateRemise     → date_remise
 *  - SAI_DATEDEB / SAI_DateFin → filtre date encaissements
 *  - TABLE_REMISE_BANQUE + COL_ARemettre → sélection des encaissements
 *  - TOTAREGLER         → montant total sélectionné
 *  - SAI_LIB            → libelle
 *  - BT_VALIDER         → soumettre
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Landmark, ArrowLeft, Save, RefreshCw, CheckSquare, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';

// ─── Types locaux ─────────────────────────────────────────────────────────────

type EncDisponible = {
  id: string;
  reference: string;
  client_nom: string;
  date_encaissement: string;
  mode_paiement: string;
  reference_banque: string;
  montant: number;
  factures: string;
};

const fmt = (v: number) =>
  v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const MODE_OPTIONS = [
  { value: 'CHEQUE',      label: 'Chèque' },
  { value: 'ESPECE',      label: 'Espèces' },
  { value: 'VIREMENT',    label: 'Virement' },
  { value: 'CB',          label: 'CB' },
  { value: 'LCR',         label: 'LCR' },
  { value: 'PRELEVEMENT', label: 'Prélèvement' },
];

// ─── Composant principal ──────────────────────────────────────────────────────

export default function RemiseBanqueForm() {
  const navigate = useNavigate();

  // Champs formulaire
  const [banque,        setBanque]        = useState('');
  const [modePaiement,  setModePaiement]  = useState('CHEQUE');
  const [dateRemise,    setDateRemise]    = useState('');
  const [dateDeb,       setDateDeb]       = useState('');
  const [dateFin,       setDateFin]       = useState('');
  const [libelle,       setLibelle]       = useState('');

  // Données
  const [disponibles,   setDisponibles]   = useState<EncDisponible[]>([]);
  const [selection,     setSelection]     = useState<Set<string>>(new Set());
  const [loading,       setLoading]       = useState(false);
  const [saving,        setSaving]        = useState(false);
  const [error,         setError]         = useState('');

  // TOTAREGLER = somme des montants sélectionnés
  const total = disponibles
    .filter(e => selection.has(e.id))
    .reduce((s, e) => s + e.montant, 0);

  // ── PL_INIT_TABLE : charger encaissements disponibles ──────────────────────
  const chargerDisponibles = async () => {
    setError('');
    setLoading(true);
    setSelection(new Set());
    try {
      const qs = new URLSearchParams();
      if (modePaiement) qs.set('mode_paiement', modePaiement);
      if (dateDeb)      qs.set('date_debut', dateDeb);
      if (dateFin)      qs.set('date_fin', dateFin);
      const data = await api.request<EncDisponible[]>(`/api/remises-banque/disponibles?${qs}`);
      setDisponibles(data);
    } catch (e: any) {
      setError(e.message || 'Erreur');
    } finally {
      setLoading(false);
    }
  };

  // Tout sélectionner / tout déselectionner
  const toggleAll = () => {
    if (selection.size === disponibles.length) {
      setSelection(new Set());
    } else {
      setSelection(new Set(disponibles.map(e => e.id)));
    }
  };

  const toggleOne = (id: string) => {
    const s = new Set(selection);
    s.has(id) ? s.delete(id) : s.add(id);
    setSelection(s);
  };

  // ── BT_VALIDER : Pl_VALIDE_REMISE_BANQUE ──────────────────────────────────
  const valider = async () => {
    if (!banque.trim()) {
      setError('Vous devez saisir un journal de banque (RE_BANQUE)');
      return;
    }
    if (!dateRemise) {
      setError('Vous devez saisir une date de remise en banque');
      return;
    }
    if (selection.size === 0) {
      setError('Sélectionnez au moins un encaissement (COL_ARemettre)');
      return;
    }

    setError('');
    setSaving(true);
    try {
      const payload = {
        banque:           banque.trim().toUpperCase(),
        mode_paiement:    modePaiement,
        date_remise:      dateRemise,
        libelle:          libelle.trim(),
        encaissement_ids: [...selection],
      };
      const created = await api.request<{ id: string; numero: string }>(
        '/api/remises-banque',
        { method: 'POST', body: JSON.stringify(payload) }
      );
      navigate(`/remises-banque/${created.id}`);
    } catch (e: any) {
      setError(e.message || 'Erreur lors de la création');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container mx-auto max-w-5xl px-6 py-10 space-y-8 animate-fade-in">
      {/* En-tête */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/remises-banque')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <Landmark className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Nouvelle remise en banque</h1>
            <p className="text-muted-foreground text-sm">FEN_REMISE_BANQUE.wdw</p>
          </div>
        </div>
      </div>

      {/* Identification de la remise */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Identification de la remise</CardTitle>
          <CardDescription>RE_BANQUE · RE_MODEPAIEMENT · RE_DATE · RE_LIBELLE</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="banque">Journal de banque (RE_BANQUE) *</Label>
            <Input
              id="banque"
              value={banque}
              onChange={e => setBanque(e.target.value.toUpperCase())}
              placeholder="Ex : BNP"
              className="font-mono"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mode">Mode de paiement *</Label>
            <select
              id="mode"
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={modePaiement}
              onChange={e => setModePaiement(e.target.value)}
            >
              {MODE_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="date_remise">Date de remise (RE_DATE) *</Label>
            <Input
              id="date_remise"
              type="date"
              value={dateRemise}
              onChange={e => setDateRemise(e.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
            <Label htmlFor="libelle">Libellé (RE_LIBELLE)</Label>
            <Input
              id="libelle"
              value={libelle}
              onChange={e => setLibelle(e.target.value)}
              placeholder="Automatique si vide"
            />
          </div>
        </CardContent>
      </Card>

      {/* Filtre + chargement des encaissements */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Sélection des encaissements</CardTitle>
          <CardDescription>
            SAI_DATEDEB · SAI_DateFin — filtre sur les encaissements non encore remis
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="space-y-1.5">
              <Label>Date début</Label>
              <Input
                type="date"
                value={dateDeb}
                onChange={e => setDateDeb(e.target.value)}
                className="w-36"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Date fin</Label>
              <Input
                type="date"
                value={dateFin}
                onChange={e => setDateFin(e.target.value)}
                className="w-36"
              />
            </div>
            <Button variant="outline" onClick={chargerDisponibles} disabled={loading}>
              {loading
                ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                : <RefreshCw className="h-4 w-4 mr-2" />
              }
              {loading ? 'Chargement…' : 'Charger encaissements'}
            </Button>
          </div>

          {/* TABLE_REMISE_BANQUE */}
          {disponibles.length > 0 && (
            <div className="rounded-md border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/30 border-b">
                  <tr>
                    <th className="px-3 py-2 text-left w-10">
                      <button onClick={toggleAll}>
                        {selection.size === disponibles.length && disponibles.length > 0
                          ? <CheckSquare className="h-4 w-4 text-primary" />
                          : <Square className="h-4 w-4 text-muted-foreground" />
                        }
                      </button>
                    </th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground text-xs">Référence</th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground text-xs">Client</th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground text-xs">Date</th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground text-xs">N° chèque</th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground text-xs">Factures</th>
                    <th className="px-3 py-2 text-right font-medium text-muted-foreground text-xs">Montant</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {disponibles.map(enc => {
                    const selected = selection.has(enc.id);
                    return (
                      <tr
                        key={enc.id}
                        className={cn(
                          'cursor-pointer transition-colors hover:bg-muted/20',
                          selected && 'bg-primary/5 font-medium',
                        )}
                        onClick={() => toggleOne(enc.id)}
                      >
                        <td className="px-3 py-2">
                          {selected
                            ? <CheckSquare className="h-4 w-4 text-primary" />
                            : <Square className="h-4 w-4 text-muted-foreground/50" />
                          }
                        </td>
                        <td className="px-3 py-2 font-mono text-xs">{enc.reference}</td>
                        <td className="px-3 py-2 text-xs">{enc.client_nom}</td>
                        <td className="px-3 py-2 font-mono text-xs">{enc.date_encaissement}</td>
                        <td className="px-3 py-2 font-mono text-xs text-muted-foreground">
                          {enc.reference_banque}
                        </td>
                        <td className="px-3 py-2 text-xs text-muted-foreground max-w-[160px] truncate">
                          {enc.factures}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-xs font-semibold">
                          {fmt(enc.montant)} €
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {disponibles.length === 0 && !loading && (
            <p className="text-sm text-muted-foreground italic">
              Cliquez sur « Charger encaissements » pour afficher les encaissements disponibles.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Pied — TOTAREGLER + BT_VALIDER */}
      {error && (
        <p className="text-sm text-destructive px-1">{error}</p>
      )}

      <div className="flex items-center justify-between rounded-xl border bg-muted/20 px-6 py-4">
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wider">
            TOTAREGLER — {selection.size} encaissement(s) sélectionné(s)
          </p>
          <p className="text-2xl font-bold mt-0.5">{fmt(total)} €</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => navigate('/remises-banque')}>
            Annuler
          </Button>
          <Button onClick={valider} disabled={saving || selection.size === 0}>
            {saving
              ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              : <Save className="h-4 w-4 mr-2" />
            }
            {saving ? 'Validation…' : 'Valider la remise'}
          </Button>
        </div>
      </div>
    </div>
  );
}
