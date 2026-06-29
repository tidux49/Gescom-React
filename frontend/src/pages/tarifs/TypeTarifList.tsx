import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, Check, X, Tag, Copy, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { api, TypeTarif, BorneTarif } from '@/lib/api';
import { cn } from '@/lib/utils';

const TYPE_TARIF_LABELS: Record<string, string> = {
  prix_fixe: 'Prix fixe',
  remise_pct: 'Remise %',
  majoration_pct: 'Majoration %',
};

const emptyForm = (): Omit<TypeTarif, 'id'> => ({
  code: '',
  libelle: '',
  type_tarification: 'prix_fixe',
  tarif_reference: false,
  grille: [{ borne: 0, tarif: 0 }],
});

export default function TypeTarifList() {
  const navigate = useNavigate();
  const [items, setItems] = useState<TypeTarif[]>([]);
  const [editing, setEditing] = useState<string | null>(null); // 'new' | code
  const [form, setForm] = useState(emptyForm());
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  // Modal copie
  const [copySource, setCopySource] = useState<string | null>(null);
  const [copyDest, setCopyDest] = useState('');
  const [copying, setCopying] = useState(false);
  const [copyError, setCopyError] = useState('');

  const load = async () => {
    try {
      setLoading(true);
      const data = await api.typesTarif.list();
      setItems(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const startNew = () => {
    setForm(emptyForm());
    setEditing('new');
    setError('');
  };

  const startEdit = (item: TypeTarif) => {
    setForm({ ...item, grille: item.grille.length > 0 ? [...item.grille] : [{ borne: 0, tarif: 0 }] });
    setEditing(item.code);
    setError('');
  };

  const cancel = () => { setEditing(null); setError(''); };

  const setField = (k: keyof typeof form, v: any) => setForm(f => ({ ...f, [k]: v }));

  const addBorne = () => setForm(f => ({
    ...f,
    grille: [...f.grille, { borne: 0, tarif: 0 }],
  }));

  const removeBorne = (idx: number) => {
    if (idx === 0) return; // La borne 0 est obligatoire
    setForm(f => ({ ...f, grille: f.grille.filter((_, i) => i !== idx) }));
  };

  const updateBorne = (idx: number, field: keyof BorneTarif, value: number) => {
    setForm(f => ({
      ...f,
      grille: f.grille.map((b, i) => i === idx ? { ...b, [field]: value } : b),
    }));
  };

  const save = async () => {
    if (!form.libelle.trim()) { setError('Libellé obligatoire'); return; }
    if (editing === 'new' && !form.code.trim()) { setError('Code obligatoire'); return; }
    setSaving(true);
    setError('');
    try {
      if (editing === 'new') {
        await api.typesTarif.create({ ...form, code: form.code.toUpperCase() });
      } else {
        await api.typesTarif.update(editing!, {
          libelle: form.libelle,
          type_tarification: form.type_tarification,
          tarif_reference: form.tarif_reference,
          grille: form.grille,
        });
      }
      await load();
      setEditing(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item: TypeTarif) => {
    if (!confirm(`Supprimer le tarif "${item.code} — ${item.libelle}" ?`)) return;
    try {
      await api.typesTarif.delete(item.code);
      await load();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const openCopy = (code: string) => {
    setCopySource(code);
    setCopyDest('');
    setCopyError('');
  };

  const doCopy = async () => {
    if (!copyDest.trim()) { setCopyError('Code destination obligatoire'); return; }
    if (!confirm(`Copier le tarif "${copySource}" vers "${copyDest.toUpperCase()}" ?\nLa grille existante sera écrasée.`)) return;
    setCopying(true);
    setCopyError('');
    try {
      const res = await api.typesTarif.copier(copySource!, copyDest);
      alert(`${res.nb_bornes_copiees} borne(s) copiée(s) vers "${copyDest.toUpperCase()}"`);
      setCopySource(null);
      await load();
    } catch (e: any) {
      setCopyError(e.message);
    } finally {
      setCopying(false);
    }
  };

  return (
    <div className="container mx-auto max-w-5xl px-6 py-8 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Tag className="h-5 w-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold">Grilles de tarifs</h1>
          <p className="text-muted-foreground text-sm">Types de tarification et bornes de quantité</p>
        </div>
        <Badge variant="secondary" className="text-sm">{items.length}</Badge>
        <Button variant="outline" onClick={() => navigate('/tarifs/maj')}>
          MAJ en masse
        </Button>
        <Button onClick={startNew} disabled={editing === 'new'}>
          <Plus className="h-4 w-4 mr-2" />Ajouter
        </Button>
      </div>

      {/* Formulaire inline */}
      {editing !== null && (
        <Card className="border-primary/40 bg-primary/5">
          <CardContent className="pt-5 space-y-4">
            <p className="font-semibold text-sm">
              {editing === 'new' ? 'Nouveau tarif' : `Modifier le tarif ${editing}`}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tt-code">Code *</Label>
                <Input
                  id="tt-code"
                  placeholder="TAR01"
                  value={form.code}
                  onChange={e => setField('code', e.target.value.toUpperCase())}
                  className="font-mono"
                  readOnly={editing !== 'new'}
                  disabled={editing !== 'new'}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="tt-libelle">Libellé *</Label>
                <Input
                  id="tt-libelle"
                  placeholder="Tarif grossiste"
                  value={form.libelle}
                  onChange={e => setField('libelle', e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div className="space-y-1.5">
                <Label htmlFor="tt-type">Type de tarification</Label>
                <select
                  id="tt-type"
                  value={form.type_tarification}
                  onChange={e => setField('type_tarification', e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value="prix_fixe">Prix fixe</option>
                  <option value="remise_pct">Remise %</option>
                  <option value="majoration_pct">Majoration %</option>
                </select>
              </div>
              <label className="flex items-center gap-2 cursor-pointer select-none pb-1">
                <input
                  type="checkbox"
                  checked={form.tarif_reference}
                  onChange={e => setField('tarif_reference', e.target.checked)}
                  className="h-4 w-4 rounded border-input accent-primary"
                />
                <span className="text-sm font-medium">Tarif de référence</span>
              </label>
            </div>

            {/* Grille de bornes */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Bornes de quantité</Label>
                <Button size="sm" variant="outline" onClick={addBorne}>
                  <Plus className="h-3.5 w-3.5 mr-1" />Ajouter une borne
                </Button>
              </div>
              <div className="rounded-md border overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-muted/40 border-b">
                      <th className="text-left px-3 py-2 font-medium text-muted-foreground">Borne (qté seuil)</th>
                      <th className="text-left px-3 py-2 font-medium text-muted-foreground">Tarif (prix HT)</th>
                      <th className="px-2 py-2 w-10" />
                    </tr>
                  </thead>
                  <tbody>
                    {form.grille.map((b, idx) => (
                      <tr key={idx} className="border-b last:border-0">
                        <td className="px-3 py-2">
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            value={b.borne}
                            onChange={e => updateBorne(idx, 'borne', parseFloat(e.target.value) || 0)}
                            className="h-7 text-xs font-mono"
                            placeholder={idx === 0 ? '0 (prix de base)' : ''}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            type="number"
                            step="0.0001"
                            min="0"
                            value={b.tarif}
                            onChange={e => updateBorne(idx, 'tarif', parseFloat(e.target.value) || 0)}
                            className="h-7 text-xs font-mono"
                          />
                        </td>
                        <td className="px-2 py-2">
                          {idx > 0 && (
                            <Button
                              variant="ghost" size="icon" className="h-6 w-6 text-destructive hover:text-destructive"
                              onClick={() => removeBorne(idx)}
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-muted-foreground">La borne 0 est le prix de base (quantité quelconque).</p>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}
            <div className="flex gap-2">
              <Button onClick={save} disabled={saving}>
                <Check className="h-4 w-4 mr-1" />{saving ? 'Enregistrement…' : 'Enregistrer'}
              </Button>
              <Button variant="outline" onClick={cancel}>
                <X className="h-4 w-4 mr-1" />Annuler
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Modal copie */}
      {copySource !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setCopySource(null)}>
          <Card className="w-full max-w-sm mx-4 shadow-xl" onClick={e => e.stopPropagation()}>
            <CardContent className="pt-5 space-y-4">
              <p className="font-semibold text-sm">Copier le tarif "{copySource}"</p>
              <div className="space-y-1.5">
                <Label htmlFor="copy-dest">Code tarif destination</Label>
                <Input
                  id="copy-dest"
                  placeholder="TARCIBLE"
                  value={copyDest}
                  onChange={e => setCopyDest(e.target.value.toUpperCase())}
                  className="font-mono"
                />
              </div>
              {copyError && <p className="text-sm text-destructive">{copyError}</p>}
              <div className="flex gap-2">
                <Button onClick={doCopy} disabled={copying}>
                  <Copy className="h-4 w-4 mr-1" />{copying ? 'Copie…' : 'Copier'}
                </Button>
                <Button variant="outline" onClick={() => setCopySource(null)}>
                  <X className="h-4 w-4 mr-1" />Annuler
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tableau */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-16 text-center text-muted-foreground text-sm">Chargement…</div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-muted-foreground text-sm">Aucune grille de tarif configurée</p>
              <Button size="sm" onClick={startNew}><Plus className="h-4 w-4 mr-1" />Ajouter</Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[600px]">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground w-28">Code</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Libellé</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">Type</th>
                    <th className="text-center px-3 py-3 font-medium text-muted-foreground w-24">Référence</th>
                    <th className="text-center px-3 py-3 font-medium text-muted-foreground w-24">Bornes</th>
                    <th className="px-4 py-3 w-32" />
                  </tr>
                </thead>
                <tbody>
                  {items.map(item => (
                    <tr
                      key={item.code}
                      className={cn('border-b last:border-0 hover:bg-muted/30 transition-colors', editing === item.code && 'bg-primary/5')}
                    >
                      <td className="px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap">{item.code}</td>
                      <td className="px-4 py-3 font-medium">{item.libelle}</td>
                      <td className="px-4 py-3 hidden md:table-cell text-muted-foreground text-xs">
                        {TYPE_TARIF_LABELS[item.type_tarification] ?? item.type_tarification}
                      </td>
                      <td className="px-3 py-3 text-center">
                        {item.tarif_reference && (
                          <Badge variant="secondary" className="bg-amber-100 text-amber-700 text-xs gap-1">
                            <Star className="h-3 w-3" />Ref.
                          </Badge>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <Badge variant="outline" className="font-mono text-xs">{item.grille.length}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" className="h-7 w-7" title="Modifier" onClick={() => startEdit(item)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7" title="Copier" onClick={() => openCopy(item.code)}>
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive"
                            title="Supprimer" onClick={() => remove(item)}
                          >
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
    </div>
  );
}
