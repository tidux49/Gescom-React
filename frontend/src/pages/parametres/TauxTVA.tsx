import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Pencil, Trash2, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface TauxTVA {
  id: string;
  code: string;
  designation: string;
  taux: number;
  compte_collecte: string;
  compte_deductible: string;
  actif: boolean;
}

const empty = (): Omit<TauxTVA, 'id'> => ({
  code: '', designation: '', taux: 20, compte_collecte: '', compte_deductible: '', actif: true,
});

export default function TauxTVAPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<TauxTVA[]>([]);
  const [editing, setEditing] = useState<string | null>(null); // id ou 'new'
  const [form, setForm] = useState(empty());
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const res = await fetch('/api/taux-tva');
    setItems(await res.json());
  };

  useEffect(() => { load(); }, []);

  const startNew = () => {
    setForm(empty());
    setEditing('new');
    setError('');
  };

  const startEdit = (t: TauxTVA) => {
    setForm({ code: t.code, designation: t.designation, taux: t.taux, compte_collecte: t.compte_collecte, compte_deductible: t.compte_deductible, actif: t.actif });
    setEditing(t.id);
    setError('');
  };

  const cancel = () => { setEditing(null); setError(''); };

  const save = async () => {
    if (!form.code.trim() || !form.designation.trim()) { setError('Code et désignation obligatoires'); return; }
    setSaving(true);
    setError('');
    try {
      const method = editing === 'new' ? 'POST' : 'PUT';
      const url = editing === 'new' ? '/api/taux-tva' : `/api/taux-tva/${editing}`;
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      if (!res.ok) { const d = await res.json(); throw new Error(d.detail ?? 'Erreur'); }
      await load();
      setEditing(null);
    } catch (e: any) { setError(e.message); }
    finally { setSaving(false); }
  };

  const remove = async (id: string, code: string) => {
    if (!confirm(`Supprimer le taux "${code}" ?`)) return;
    await fetch(`/api/taux-tva/${id}`, { method: 'DELETE' });
    await load();
  };

  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div className="container mx-auto max-w-3xl px-6 py-8 space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/parametres')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold">Taux de TVA</h1>
          <p className="text-muted-foreground text-sm">Taux applicables sur les articles et factures</p>
        </div>
        <Button onClick={startNew} disabled={editing === 'new'}>
          <Plus className="h-4 w-4 mr-2" />Nouveau taux
        </Button>
      </div>

      {/* Formulaire nouveau / édition inline */}
      {editing !== null && (
        <Card className="border-primary/40 bg-primary/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{editing === 'new' ? 'Nouveau taux de TVA' : 'Modifier le taux'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tva-code">Code *</Label>
                <Input id="tva-code" placeholder="TVA20" value={form.code}
                  onChange={e => set('code', e.target.value.toUpperCase())} className="font-mono" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="tva-des">Désignation *</Label>
                <Input id="tva-des" placeholder="TVA 20%" value={form.designation}
                  onChange={e => set('designation', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tva-taux">Taux (%)*</Label>
                <Input id="tva-taux" type="number" step="0.1" min="0" max="100"
                  value={form.taux} onChange={e => set('taux', parseFloat(e.target.value) || 0)} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tva-col">Compte collecté (optionnel)</Label>
                <Input id="tva-col" placeholder="445710" value={form.compte_collecte}
                  onChange={e => set('compte_collecte', e.target.value)} className="font-mono" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tva-ded">Compte déductible (optionnel)</Label>
                <Input id="tva-ded" placeholder="445660" value={form.compte_deductible}
                  onChange={e => set('compte_deductible', e.target.value)} className="font-mono" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" id="tva-actif" checked={form.actif}
                onChange={e => set('actif', e.target.checked)}
                className="h-4 w-4 rounded border-input accent-primary" />
              <Label htmlFor="tva-actif" className="cursor-pointer">Taux actif</Label>
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <div className="flex gap-2">
              <Button onClick={save} disabled={saving}>
                <Check className="h-4 w-4 mr-1" />{saving ? 'Enregistrement…' : 'Enregistrer'}
              </Button>
              <Button variant="outline" onClick={cancel}><X className="h-4 w-4 mr-1" />Annuler</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Liste */}
      <Card>
        <CardContent className="p-0">
          {items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-muted-foreground text-sm">Aucun taux de TVA configuré</p>
              <Button size="sm" onClick={startNew}><Plus className="h-4 w-4 mr-1" />Ajouter</Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[480px]">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground w-24">Code</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Désignation</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground w-20">Taux</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">Cpt collecté</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">Cpt déductible</th>
                    <th className="text-center px-4 py-3 font-medium text-muted-foreground w-20">État</th>
                    <th className="px-4 py-3 w-24" />
                  </tr>
                </thead>
                <tbody>
                  {items.map(t => (
                    <tr key={t.id} className={cn('border-b last:border-0', editing === t.id && 'bg-primary/5')}>
                      <td className="px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap">{t.code}</td>
                      <td className="px-4 py-3 font-medium">{t.designation}</td>
                      <td className="px-4 py-3 text-right font-bold whitespace-nowrap">{t.taux} %</td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground hidden md:table-cell">{t.compte_collecte || '—'}</td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground hidden md:table-cell">{t.compte_deductible || '—'}</td>
                      <td className="px-4 py-3 text-center">
                        {t.actif
                          ? <Badge variant="secondary" className="bg-green-100 text-green-700 text-xs">Actif</Badge>
                          : <Badge variant="outline" className="text-muted-foreground text-xs">Inactif</Badge>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => startEdit(t)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive"
                            onClick={() => remove(t.id, t.code)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-muted bg-muted/20">
        <CardContent className="pt-4 pb-3">
          <p className="text-xs text-muted-foreground">
            <strong>Taux standards France :</strong> 0% (exonéré), 5.5% (alimentation, livres), 10% (restauration, travaux), 20% (taux normal).
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
