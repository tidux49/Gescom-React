import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Pencil, Trash2, Save, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface LigneEcheance {
  delai: number;
  jour: number;
  mode_paiement: string;
  pourcentage: number;
}

interface ModeReglement {
  id: string;
  code: string;
  designation: string;
  journal: string;
  lignes: LigneEcheance[];
}

const MODES_PAIE = [
  { value: 'CB',  label: 'Carte bancaire' },
  { value: 'CH',  label: 'Chèque' },
  { value: 'VI',  label: 'Virement' },
  { value: 'ESP', label: 'Espèces' },
  { value: 'PRE', label: 'Prélèvement' },
  { value: 'LCR', label: 'LCR/Traite' },
];

const emptyLigne = (): LigneEcheance => ({ delai: 30, jour: 0, mode_paiement: 'VI', pourcentage: 100 });

const emptyForm = () => ({ code: '', designation: '', journal: '', lignes: [emptyLigne()] });

export default function ModesReglementPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<ModeReglement[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const res = await fetch('/api/modes-reglement');
    setItems(await res.json());
  };

  useEffect(() => { load(); }, []);

  const startNew = () => {
    setForm(emptyForm());
    setEditId(null);
    setShowForm(true);
    setError('');
  };

  const startEdit = (m: ModeReglement) => {
    setForm({ code: m.code, designation: m.designation, journal: m.journal, lignes: m.lignes.length ? m.lignes : [emptyLigne()] });
    setEditId(m.id);
    setShowForm(true);
    setError('');
  };

  const cancel = () => { setShowForm(false); setError(''); };

  const setF = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));

  const updateLigne = (i: number, k: keyof LigneEcheance, v: any) => {
    setForm(f => ({ ...f, lignes: f.lignes.map((l, idx) => idx === i ? { ...l, [k]: v } : l) }));
  };

  const addLigne = () => setForm(f => ({ ...f, lignes: [...f.lignes, emptyLigne()] }));

  const removeLigne = (i: number) => setForm(f => ({ ...f, lignes: f.lignes.filter((_, idx) => idx !== i) }));

  const totalPct = form.lignes.reduce((s, l) => s + (Number(l.pourcentage) || 0), 0);

  const save = async () => {
    if (!form.code.trim() || !form.designation.trim()) { setError('Code et désignation obligatoires'); return; }
    if (Math.abs(totalPct - 100) > 0.01) { setError(`Le total des pourcentages doit être 100% (actuellement ${totalPct}%)`); return; }
    setSaving(true); setError('');
    try {
      const url = editId ? `/api/modes-reglement/${editId}` : '/api/modes-reglement';
      const method = editId ? 'PUT' : 'POST';
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      if (!res.ok) { const d = await res.json(); throw new Error(d.detail ?? 'Erreur'); }
      await load();
      setShowForm(false);
    } catch (e: any) { setError(e.message); }
    finally { setSaving(false); }
  };

  const remove = async (id: string, code: string) => {
    if (!confirm(`Supprimer le mode "${code}" ?`)) return;
    await fetch(`/api/modes-reglement/${id}`, { method: 'DELETE' });
    await load();
  };

  return (
    <div className="container mx-auto max-w-3xl px-6 py-8 space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/parametres')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold">Modes de règlement</h1>
          <p className="text-muted-foreground text-sm">Paramétrage des modes et délais de paiement</p>
        </div>
        <Button onClick={startNew} disabled={showForm && !editId}>
          <Plus className="h-4 w-4 mr-2" />Nouveau
        </Button>
      </div>

      {/* Formulaire */}
      {showForm && (
        <Card className="border-primary/40 bg-primary/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{editId ? 'Modifier le mode' : 'Nouveau mode de règlement'}</CardTitle>
            <CardDescription>Définissez les échéances et les pourcentages de répartition</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="mr-code">Code *</Label>
                <Input id="mr-code" placeholder="VI30" value={form.code}
                  onChange={e => setF('code', e.target.value.toUpperCase())} className="font-mono" />
              </div>
              <div className="space-y-1.5 sm:col-span-1">
                <Label htmlFor="mr-des">Désignation *</Label>
                <Input id="mr-des" placeholder="Virement 30 jours" value={form.designation}
                  onChange={e => setF('designation', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mr-jnl">Journal comptable</Label>
                <Input id="mr-jnl" placeholder="BQ" value={form.journal}
                  onChange={e => setF('journal', e.target.value.toUpperCase())} className="font-mono" />
              </div>
            </div>

            {/* Lignes d'échéance */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Échéances</Label>
                <Button type="button" variant="outline" size="sm" onClick={addLigne}>
                  <Plus className="h-3.5 w-3.5 mr-1" />Ajouter une ligne
                </Button>
              </div>
              <div className="rounded-lg border overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40">
                      <th className="text-left px-3 py-2 font-medium text-muted-foreground w-28">Délai (j)</th>
                      <th className="text-left px-3 py-2 font-medium text-muted-foreground w-24">Jour mois</th>
                      <th className="text-left px-3 py-2 font-medium text-muted-foreground">Mode paie.</th>
                      <th className="text-right px-3 py-2 font-medium text-muted-foreground w-24">%</th>
                      <th className="px-3 py-2 w-10" />
                    </tr>
                  </thead>
                  <tbody>
                    {form.lignes.map((l, i) => (
                      <tr key={i} className="border-b last:border-0">
                        <td className="px-3 py-2">
                          <Input type="number" min="0" value={l.delai}
                            onChange={e => updateLigne(i, 'delai', parseInt(e.target.value) || 0)}
                            className="h-8 text-sm" />
                        </td>
                        <td className="px-3 py-2">
                          <Input type="number" min="0" max="31" placeholder="0=FDM" value={l.jour}
                            onChange={e => updateLigne(i, 'jour', parseInt(e.target.value) || 0)}
                            className="h-8 text-sm" title="0 = fin de mois" />
                        </td>
                        <td className="px-3 py-2">
                          <select value={l.mode_paiement}
                            onChange={e => updateLigne(i, 'mode_paiement', e.target.value)}
                            className="h-8 w-full rounded-md border border-input bg-background px-2 text-sm">
                            {MODES_PAIE.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                          </select>
                        </td>
                        <td className="px-3 py-2">
                          <Input type="number" min="0" max="100" step="0.01" value={l.pourcentage}
                            onChange={e => updateLigne(i, 'pourcentage', parseFloat(e.target.value) || 0)}
                            className="h-8 text-sm text-right" />
                        </td>
                        <td className="px-3 py-2">
                          {form.lignes.length > 1 && (
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive"
                              onClick={() => removeLigne(i)}>
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className={`px-3 py-2 text-right text-xs font-medium border-t ${Math.abs(totalPct - 100) > 0.01 ? 'text-destructive bg-destructive/5' : 'text-green-700 bg-green-50'}`}>
                  Total : {totalPct.toFixed(2)}% {Math.abs(totalPct - 100) > 0.01 ? '(doit être 100%)' : '✓'}
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Jour mois = 0 signifie fin de mois. Ex: délai=30, jour=0 → fin du mois suivant.</p>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}
            <div className="flex gap-2">
              <Button onClick={save} disabled={saving}>
                <Save className="h-4 w-4 mr-1" />{saving ? 'Enregistrement…' : 'Enregistrer'}
              </Button>
              <Button variant="outline" onClick={cancel}><X className="h-4 w-4 mr-1" />Annuler</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Liste */}
      <div className="space-y-3">
        {items.length === 0 && !showForm ? (
          <Card>
            <CardContent className="py-16 text-center space-y-3">
              <p className="text-muted-foreground text-sm">Aucun mode de règlement configuré</p>
              <Button size="sm" onClick={startNew}><Plus className="h-4 w-4 mr-1" />Créer</Button>
            </CardContent>
          </Card>
        ) : (
          items.map(m => (
            <Card key={m.id} className="hover:shadow-sm transition-shadow">
              <CardContent className="py-4">
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-sm font-semibold">{m.code}</span>
                      <span className="font-medium">{m.designation}</span>
                      {m.journal && (
                        <Badge variant="outline" className="text-xs font-mono">{m.journal}</Badge>
                      )}
                    </div>
                    {m.lignes.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {m.lignes.map((l, i) => (
                          <span key={i} className="inline-flex items-center gap-1 rounded-md border bg-muted/30 px-2 py-0.5 text-xs text-muted-foreground whitespace-nowrap">
                            {l.pourcentage}% — {l.delai}j
                            {l.jour > 0 ? ` le ${l.jour}` : ' FDM'}
                            {' '}({MODES_PAIE.find(p => p.value === l.mode_paiement)?.label ?? l.mode_paiement})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => startEdit(m)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => remove(m.id, m.code)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
