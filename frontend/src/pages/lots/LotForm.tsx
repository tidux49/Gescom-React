import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Package2, Plus, Trash2, Eye, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { api, type Lot, type CalibreLot } from '@/lib/api';

// ─── Props ────────────────────────────────────────────────────────────────────

interface LotFormProps {
  reception?: boolean;
}

// ─── Valeurs par défaut ───────────────────────────────────────────────────────

const EMPTY_LOT: Partial<Lot> = {
  code_variete: '',
  lib_espece: '',
  lib_variete: '',
  code_fournisseur: '',
  lib_producteur: '',
  annee_recolte: new Date().getFullYear(),
  ordre_arrivee: 1,
  type_lot: 'brut',
  origine: 'producteur',
  label: '',
  rubrique: '',
  date_livraison: null,
  date_prelevement_echantillon: null,
  poids_livre_brut: 0,
  poids_livre_net: 0,
  poids_restant_brut: 0,
  poids_vrac: 0,
  poids_depart: 0,
  poids_destruction: 0,
  date_don_destruction: null,
  reste_a_nettoyer: 0,
  pmg: 0,
  lieu_stockage_vrac: '',
  lieu_stockage_pre_nettoyage: '',
  calibres: [],
  germination_taux: 0,
  germination_date_test: null,
  germination_date_a_prevoir: null,
  germination_a_prevoir: false,
  dernier_taux_germi: 0,
  conditionnement_date_a_prevoir: null,
  conditionnement_a_prevoir: false,
  a_retrier: false,
  a_detruire: false,
  conditions_culture: '',
  date_semis: null,
  date_plantation: null,
  date_recolte: null,
  nb_porte_graines: 0,
  surface: 0,
  etat_culture: '',
  estimation_rendement: 0,
  purete_varietale: 0,
  selection: '',
  souche_utilisee: '',
  ligne_complement_sachet: '',
  imprimer_taux_germination: false,
  imprimer_calibre: false,
  statut: 'brut_non_trie',
};

const EMPTY_CALIBRE: CalibreLot = {
  calibre: '',
  conteneur: '',
  pmg: 0,
  poids_depart: 0,
  reste_pre_nettoye: 0,
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</Label>
      {children}
    </div>
  );
}

function TextInput({
  value,
  onChange,
  placeholder = '',
  disabled = false,
  type = 'text',
  step,
  min,
  max,
}: {
  value: string | number;
  onChange: (v: string) => void;
  placeholder?: string;
  max?: string;
  disabled?: boolean;
  type?: string;
  step?: string;
  min?: string;
}) {
  return (
    <Input
      type={type}
      step={step}
      min={min}
      max={max}
      value={value ?? ''}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      className="h-9"
    />
  );
}

function SelectInput({
  value,
  onChange,
  options,
  disabled = false,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
}) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      disabled={disabled}
      className="h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50"
    >
      {options.map(o => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

function CheckInput({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
      <input
        type="checkbox"
        checked={checked}
        onChange={e => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-input"
      />
      {label}
    </label>
  );
}

// ─── Composant principal ──────────────────────────────────────────────────────

export default function LotForm({ reception }: LotFormProps) {
  const navigate = useNavigate();
  const { code_lot } = useParams<{ code_lot?: string }>();
  const isEdit = Boolean(code_lot);

  const [form, setForm] = useState<Partial<Lot>>(EMPTY_LOT);
  const [activeTab, setActiveTab] = useState<'identification' | 'culture' | 'germination'>('identification');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [error, setError] = useState<string | null>(null);

  // Charger le lot en mode édition
  useEffect(() => {
    if (!isEdit || !code_lot) return;
    (async () => {
      try {
        const lot = await api.lots.get(code_lot);
        setForm(lot);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    })();
  }, [isEdit, code_lot]);

  // Code lot auto-calculé en mode création
  const autoCodeLot = !isEdit
    ? [
        form.code_variete || 'XX',
        form.code_fournisseur || 'XX',
        String(form.annee_recolte ?? new Date().getFullYear()),
        String(form.ordre_arrivee ?? 1).padStart(2, '0'),
      ].join('-')
    : form.code_lot ?? '';

  const set = <K extends keyof Lot>(key: K, value: Lot[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  // Calibres
  const addCalibre = () => {
    setForm(prev => ({ ...prev, calibres: [...(prev.calibres ?? []), { ...EMPTY_CALIBRE }] }));
  };

  const updateCalibre = (idx: number, field: keyof CalibreLot, value: string | number) => {
    setForm(prev => {
      const calibres = [...(prev.calibres ?? [])];
      calibres[idx] = { ...calibres[idx], [field]: value };
      return { ...prev, calibres };
    });
  };

  const removeCalibre = (idx: number) => {
    setForm(prev => ({
      ...prev,
      calibres: (prev.calibres ?? []).filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      if (isEdit && code_lot) {
        await api.lots.update(code_lot, form);
        navigate('/lots');
      } else {
        await api.lots.create(form);
        navigate('/lots');
      }
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  const TABS = reception
    ? [{ id: 'identification' as const, label: 'Réception' }]
    : [
        { id: 'identification' as const, label: 'Identification' },
        { id: 'culture' as const, label: 'Culture' },
        { id: 'germination' as const, label: 'Germination / Condi' },
      ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="container mx-auto max-w-4xl px-6 py-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Package2 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {reception ? 'Réception d\'un lot' : isEdit ? `Modifier le lot` : 'Nouveau lot'}
              </h1>
              {(isEdit || !reception) && (
                <p className="text-sm text-muted-foreground font-mono">
                  {autoCodeLot}
                </p>
              )}
            </div>
            {isEdit && (
              <div className="ml-auto">
                <Badge variant="outline">{form.statut}</Badge>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="container mx-auto max-w-4xl px-6 py-6 space-y-6">
        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        {/* Onglets */}
        {!reception && (
          <div className="flex gap-1 border-b">
            {TABS.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={[
                  'px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px',
                  activeTab === tab.id
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground',
                ].join(' ')}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* ── Onglet Identification ─────────────────────────────────── */}
        {(activeTab === 'identification' || reception) && (
          <div className="space-y-6">
            {/* Code Lot */}
            {!reception && (
              <div className="rounded-lg border bg-muted/30 px-4 py-3">
                <p className="text-xs text-muted-foreground mb-1">Code Lot (auto-calculé)</p>
                <p className="font-mono font-semibold text-lg">{autoCodeLot}</p>
              </div>
            )}

            {/* Section variété */}
            <div>
              <h3 className="text-sm font-semibold mb-3 text-muted-foreground uppercase tracking-wide">Variété</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FieldRow label="Code Variété *">
                  <TextInput value={form.code_variete ?? ''} onChange={v => set('code_variete', v)} placeholder="EX-VAR-001" />
                </FieldRow>
                <FieldRow label="Libellé Espèce">
                  <TextInput value={form.lib_espece ?? ''} onChange={v => set('lib_espece', v)} placeholder="Tomate" />
                </FieldRow>
                <FieldRow label="Libellé Variété">
                  <TextInput value={form.lib_variete ?? ''} onChange={v => set('lib_variete', v)} placeholder="Marmande" />
                </FieldRow>
              </div>
            </div>

            {/* Section producteur */}
            <div>
              <h3 className="text-sm font-semibold mb-3 text-muted-foreground uppercase tracking-wide">Producteur / Fournisseur</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FieldRow label="Code Fournisseur *">
                  <TextInput value={form.code_fournisseur ?? ''} onChange={v => set('code_fournisseur', v)} placeholder="FOUR-001" />
                </FieldRow>
                <FieldRow label="Libellé Producteur">
                  <TextInput value={form.lib_producteur ?? ''} onChange={v => set('lib_producteur', v)} placeholder="Dupont SARL" />
                </FieldRow>
              </div>
            </div>

            {/* Section lot */}
            <div>
              <h3 className="text-sm font-semibold mb-3 text-muted-foreground uppercase tracking-wide">Informations lot</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <FieldRow label="Année Récolte">
                  <TextInput type="number" value={form.annee_recolte ?? ''} onChange={v => set('annee_recolte', parseInt(v) || 0)} />
                </FieldRow>
                <FieldRow label="Ordre d'arrivée">
                  <TextInput type="number" min="1" value={form.ordre_arrivee ?? ''} onChange={v => set('ordre_arrivee', parseInt(v) || 1)} />
                </FieldRow>
                {!reception && (
                  <>
                    <FieldRow label="Type Lot">
                      <SelectInput
                        value={form.type_lot ?? 'brut'}
                        onChange={v => set('type_lot', v as 'brut' | 'calibre')}
                        options={[
                          { value: 'brut', label: 'Brut' },
                          { value: 'calibre', label: 'Calibré' },
                        ]}
                      />
                    </FieldRow>
                    <FieldRow label="Origine">
                      <SelectInput
                        value={form.origine ?? 'producteur'}
                        onChange={v => set('origine', v)}
                        options={[
                          { value: 'producteur', label: 'Producteur' },
                          { value: 'semencier', label: 'Semencier' },
                        ]}
                      />
                    </FieldRow>
                  </>
                )}
              </div>
              {!reception && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                  <FieldRow label="Label">
                    <SelectInput
                      value={form.label ?? ''}
                      onChange={v => set('label', v)}
                      options={[
                        { value: '', label: '— Aucun —' },
                        { value: 'AB', label: 'Agriculture Biologique (AB)' },
                        { value: 'Conventionnel', label: 'Conventionnel' },
                        { value: 'HVE', label: 'HVE' },
                      ]}
                    />
                  </FieldRow>
                  <FieldRow label="Rubrique">
                    <TextInput value={form.rubrique ?? ''} onChange={v => set('rubrique', v)} placeholder="Rubrique lot" />
                  </FieldRow>
                </div>
              )}
            </div>

            {/* Section dates */}
            <div>
              <h3 className="text-sm font-semibold mb-3 text-muted-foreground uppercase tracking-wide">Dates</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FieldRow label="Date Livraison">
                  <TextInput type="date" value={form.date_livraison ?? ''} onChange={v => set('date_livraison', v || null)} />
                </FieldRow>
                {!reception && (
                  <FieldRow label="Date Prélèvement Échantillon">
                    <TextInput type="date" value={form.date_prelevement_echantillon ?? ''} onChange={v => set('date_prelevement_echantillon', v || null)} />
                  </FieldRow>
                )}
              </div>
            </div>

            {/* Section lieux */}
            <div>
              <h3 className="text-sm font-semibold mb-3 text-muted-foreground uppercase tracking-wide">Lieux de stockage</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FieldRow label="Lieu Stockage Vrac">
                  <TextInput value={form.lieu_stockage_vrac ?? ''} onChange={v => set('lieu_stockage_vrac', v)} placeholder="Hangar A" />
                </FieldRow>
                <FieldRow label="Lieu Stockage Pré-nettoyage">
                  <TextInput value={form.lieu_stockage_pre_nettoyage ?? ''} onChange={v => set('lieu_stockage_pre_nettoyage', v)} placeholder="Zone B" />
                </FieldRow>
              </div>
            </div>

            {/* Section poids */}
            <div>
              <h3 className="text-sm font-semibold mb-3 text-muted-foreground uppercase tracking-wide">Poids</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <FieldRow label="Poids Livré Brut (kg)">
                  <TextInput type="number" step="0.01" value={form.poids_livre_brut ?? 0} onChange={v => set('poids_livre_brut', parseFloat(v) || 0)} />
                </FieldRow>
                <FieldRow label="Poids Livré Net (kg)">
                  <TextInput type="number" step="0.01" value={form.poids_livre_net ?? 0} onChange={v => set('poids_livre_net', parseFloat(v) || 0)} />
                </FieldRow>
                {!reception && (
                  <>
                    <FieldRow label="Poids Restant Brut (kg)">
                      <TextInput type="number" step="0.01" value={form.poids_restant_brut ?? 0} onChange={v => set('poids_restant_brut', parseFloat(v) || 0)} />
                    </FieldRow>
                    <FieldRow label="Poids Vrac (kg)">
                      <TextInput type="number" step="0.01" value={form.poids_vrac ?? 0} onChange={v => set('poids_vrac', parseFloat(v) || 0)} />
                    </FieldRow>
                    <FieldRow label="Poids Départ (kg)">
                      <TextInput type="number" step="0.01" value={form.poids_depart ?? 0} onChange={v => set('poids_depart', parseFloat(v) || 0)} />
                    </FieldRow>
                    <FieldRow label="Poids Destruction (kg)">
                      <TextInput type="number" step="0.01" value={form.poids_destruction ?? 0} onChange={v => set('poids_destruction', parseFloat(v) || 0)} />
                    </FieldRow>
                    <FieldRow label="Reste à Nettoyer (kg)">
                      <TextInput type="number" step="0.01" value={form.reste_a_nettoyer ?? 0} onChange={v => set('reste_a_nettoyer', parseFloat(v) || 0)} />
                    </FieldRow>
                    <FieldRow label="Date Don Destruction">
                      <TextInput type="date" value={form.date_don_destruction ?? ''} onChange={v => set('date_don_destruction', v || null)} />
                    </FieldRow>
                  </>
                )}
              </div>
            </div>

            {/* PMG & Dernier taux germi */}
            {!reception && (
              <div className="grid grid-cols-2 gap-4">
                <FieldRow label="PMG (g)">
                  <TextInput type="number" step="0.01" value={form.pmg ?? 0} onChange={v => set('pmg', parseFloat(v) || 0)} />
                </FieldRow>
                <FieldRow label="Dernier Taux Germi (%)">
                  <TextInput type="number" step="0.1" value={form.dernier_taux_germi ?? 0} onChange={v => set('dernier_taux_germi', parseFloat(v) || 0)} />
                </FieldRow>
              </div>
            )}

            {/* Calibres — visible si type calibré */}
            {!reception && form.type_lot === 'calibre' && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Calibres</h3>
                  <Button type="button" variant="outline" size="sm" onClick={addCalibre}>
                    <Plus className="h-3.5 w-3.5 mr-1" /> Ajouter un calibre
                  </Button>
                </div>
                {(form.calibres ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4 text-center border rounded-md">Aucun calibre défini</p>
                ) : (
                  <div className="overflow-x-auto rounded-md border">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-muted/40">
                          <th className="px-3 py-2 text-left font-medium text-muted-foreground">Code Calibre</th>
                          <th className="px-3 py-2 text-left font-medium text-muted-foreground">Conteneur</th>
                          <th className="px-3 py-2 text-right font-medium text-muted-foreground">PMG (g)</th>
                          <th className="px-3 py-2 text-right font-medium text-muted-foreground">Poids Départ (kg)</th>
                          <th className="px-3 py-2 text-right font-medium text-muted-foreground">Reste Pré-nettoyé (kg)</th>
                          <th className="px-3 py-2"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {(form.calibres ?? []).map((cal, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-2">
                              <Input
                                value={cal.calibre}
                                onChange={e => updateCalibre(idx, 'calibre', e.target.value)}
                                className="h-8 text-xs"
                                placeholder="CAL-01"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                value={cal.conteneur}
                                onChange={e => updateCalibre(idx, 'conteneur', e.target.value)}
                                className="h-8 text-xs"
                                placeholder="Sac 25kg"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                type="number" step="0.01"
                                value={cal.pmg}
                                onChange={e => updateCalibre(idx, 'pmg', parseFloat(e.target.value) || 0)}
                                className="h-8 text-xs text-right"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                type="number" step="0.01"
                                value={cal.poids_depart}
                                onChange={e => updateCalibre(idx, 'poids_depart', parseFloat(e.target.value) || 0)}
                                className="h-8 text-xs text-right"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                type="number" step="0.01"
                                value={cal.reste_pre_nettoye}
                                onChange={e => updateCalibre(idx, 'reste_pre_nettoye', parseFloat(e.target.value) || 0)}
                                className="h-8 text-xs text-right"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <Button
                                type="button" variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive"
                                onClick={() => removeCalibre(idx)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Sachet */}
            {!reception && (
              <div>
                <h3 className="text-sm font-semibold mb-3 text-muted-foreground uppercase tracking-wide">Sachet</h3>
                <div className="space-y-3">
                  <FieldRow label="Ligne Complément Sachet">
                    <TextInput value={form.ligne_complement_sachet ?? ''} onChange={v => set('ligne_complement_sachet', v)} />
                  </FieldRow>
                  <div className="flex gap-6">
                    <CheckInput
                      checked={form.imprimer_taux_germination ?? false}
                      onChange={v => set('imprimer_taux_germination', v)}
                      label="Imprimer taux de germination"
                    />
                    <CheckInput
                      checked={form.imprimer_calibre ?? false}
                      onChange={v => set('imprimer_calibre', v)}
                      label="Imprimer calibre"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Onglet Culture ────────────────────────────────────────── */}
        {activeTab === 'culture' && !reception && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FieldRow label="Souche Utilisée">
                <TextInput value={form.souche_utilisee ?? ''} onChange={v => set('souche_utilisee', v)} />
              </FieldRow>
              <FieldRow label="État Culture">
                <TextInput value={form.etat_culture ?? ''} onChange={v => set('etat_culture', v)} />
              </FieldRow>
            </div>

            <FieldRow label="Conditions Culture">
              <textarea
                value={form.conditions_culture ?? ''}
                onChange={e => set('conditions_culture', e.target.value)}
                rows={3}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring resize-none"
                placeholder="Conditions de culture…"
              />
            </FieldRow>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <FieldRow label="Date Semis">
                <TextInput type="date" value={form.date_semis ?? ''} onChange={v => set('date_semis', v || null)} />
              </FieldRow>
              <FieldRow label="Date Plantation">
                <TextInput type="date" value={form.date_plantation ?? ''} onChange={v => set('date_plantation', v || null)} />
              </FieldRow>
              <FieldRow label="Date Récolte">
                <TextInput type="date" value={form.date_recolte ?? ''} onChange={v => set('date_recolte', v || null)} />
              </FieldRow>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <FieldRow label="Nb Porte-Graines">
                <TextInput type="number" min="0" value={form.nb_porte_graines ?? 0} onChange={v => set('nb_porte_graines', parseInt(v) || 0)} />
              </FieldRow>
              <FieldRow label="Surface (ha)">
                <TextInput type="number" step="0.01" value={form.surface ?? 0} onChange={v => set('surface', parseFloat(v) || 0)} />
              </FieldRow>
              <FieldRow label="Estimation Rendement">
                <TextInput type="number" step="0.01" value={form.estimation_rendement ?? 0} onChange={v => set('estimation_rendement', parseFloat(v) || 0)} />
              </FieldRow>
              <FieldRow label="Pureté Variétale (%)">
                <TextInput type="number" step="0.1" min="0" value={form.purete_varietale ?? 0} onChange={v => set('purete_varietale', parseFloat(v) || 0)} />
              </FieldRow>
            </div>

            <FieldRow label="Sélection">
              <TextInput value={form.selection ?? ''} onChange={v => set('selection', v)} />
            </FieldRow>
          </div>
        )}

        {/* ── Onglet Germination / Conditionnement ─────────────────── */}
        {activeTab === 'germination' && !reception && (
          <div className="space-y-6">
            {/* Germination */}
            <div>
              <h3 className="text-sm font-semibold mb-3 text-muted-foreground uppercase tracking-wide">Germination</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <FieldRow label="Taux de Germination (%)">
                  <TextInput type="number" step="0.1" min="0" max="100" value={String(form.germination_taux ?? 0)} onChange={v => set('germination_taux', parseFloat(v) || 0)} />
                </FieldRow>
                <FieldRow label="Date Test">
                  <TextInput type="date" value={form.germination_date_test ?? ''} onChange={v => set('germination_date_test', v || null)} />
                </FieldRow>
                <FieldRow label="Date à Prévoir">
                  <TextInput type="date" value={form.germination_date_a_prevoir ?? ''} onChange={v => set('germination_date_a_prevoir', v || null)} />
                </FieldRow>
              </div>
              <div className="mt-3">
                <CheckInput
                  checked={form.germination_a_prevoir ?? false}
                  onChange={v => set('germination_a_prevoir', v)}
                  label="Germination à prévoir"
                />
              </div>
            </div>

            {/* Conditionnement */}
            <div>
              <h3 className="text-sm font-semibold mb-3 text-muted-foreground uppercase tracking-wide">Conditionnement</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FieldRow label="Date à Prévoir">
                  <TextInput type="date" value={form.conditionnement_date_a_prevoir ?? ''} onChange={v => set('conditionnement_date_a_prevoir', v || null)} />
                </FieldRow>
              </div>
              <div className="mt-3">
                <CheckInput
                  checked={form.conditionnement_a_prevoir ?? false}
                  onChange={v => set('conditionnement_a_prevoir', v)}
                  label="Conditionnement à prévoir"
                />
              </div>
            </div>

            {/* Flags */}
            <div>
              <h3 className="text-sm font-semibold mb-3 text-muted-foreground uppercase tracking-wide">Indicateurs</h3>
              <div className="flex flex-wrap gap-6">
                <CheckInput
                  checked={form.a_retrier ?? false}
                  onChange={v => set('a_retrier', v)}
                  label="À retrier"
                />
                <CheckInput
                  checked={form.a_detruire ?? false}
                  onChange={v => set('a_detruire', v)}
                  label="À détruire"
                />
              </div>
            </div>

            {/* Statut */}
            <div>
              <h3 className="text-sm font-semibold mb-3 text-muted-foreground uppercase tracking-wide">Statut du lot</h3>
              <div className="max-w-xs">
                <SelectInput
                  value={form.statut ?? 'brut_non_trie'}
                  onChange={v => set('statut', v)}
                  options={[
                    { value: 'brut_non_trie', label: 'Brut non trié' },
                    { value: 'brut_trie', label: 'Brut trié' },
                    { value: 'conditionnable', label: 'Conditionnable' },
                    { value: 'test_en_cours', label: 'Test en cours' },
                    { value: 'non_conditionnable', label: 'Non conditionnable' },
                    { value: 'epuise', label: 'Épuisé' },
                  ]}
                />
              </div>
            </div>
          </div>
        )}

        {/* Boutons d'action */}
        <div className="flex items-center gap-3 pt-4 border-t">
          <Button onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
          <Button variant="outline" onClick={() => navigate('/lots')}>Annuler</Button>
          {isEdit && code_lot && (
            <Button
              variant="ghost"
              className="ml-auto"
              onClick={() => navigate(`/lots/${encodeURIComponent(code_lot)}/ventes`)}
            >
              <Eye className="h-4 w-4 mr-2" />
              Voir les ventes
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
