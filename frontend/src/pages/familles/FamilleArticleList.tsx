import { useState, useEffect } from 'react';
import { Plus, Pencil, Trash2, Check, X, Layers2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

interface FamilleArticle {
  id: string;
  code: string;
  libelle: string;
  taux_tva_defaut: number;
}

const emptyForm = () => ({ code: '', libelle: '', taux_tva_defaut: 20 });

export default function FamilleArticleList() {
  const [items, setItems] = useState<FamilleArticle[]>([]);
  const [editing, setEditing] = useState<string | null>(null); // 'new' | id
  const [form, setForm] = useState(emptyForm());
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      setLoading(true);
      const data = await api.famillesArticles.list();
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

  const startEdit = (item: FamilleArticle) => {
    setForm({ code: item.code, libelle: item.libelle, taux_tva_defaut: item.taux_tva_defaut });
    setEditing(item.id);
    setError('');
  };

  const cancel = () => { setEditing(null); setError(''); };

  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));

  const save = async () => {
    if (!form.libelle.trim()) { setError('Libellé obligatoire'); return; }
    if (editing === 'new' && !form.code.trim()) { setError('Code obligatoire'); return; }
    setSaving(true);
    setError('');
    try {
      if (editing === 'new') {
        await api.famillesArticles.create({
          code: form.code.toUpperCase(),
          libelle: form.libelle,
          taux_tva_defaut: form.taux_tva_defaut,
        });
      } else {
        await api.famillesArticles.update(editing!, {
          libelle: form.libelle,
          taux_tva_defaut: form.taux_tva_defaut,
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

  const remove = async (item: FamilleArticle) => {
    if (!confirm(`Supprimer la famille "${item.code} — ${item.libelle}" ?`)) return;
    try {
      await api.famillesArticles.delete(item.id);
      await load();
    } catch (e: any) {
      alert(e.message);
    }
  };

  return (
    <div className="container mx-auto max-w-4xl px-6 py-8 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Layers2 className="h-5 w-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold">Familles d'articles</h1>
          <p className="text-muted-foreground text-sm">Catégories d'articles pour le catalogue</p>
        </div>
        <Badge variant="secondary" className="text-sm">{items.length}</Badge>
        <Button onClick={startNew} disabled={editing === 'new'}>
          <Plus className="h-4 w-4 mr-2" />Ajouter
        </Button>
      </div>

      {/* Formulaire inline */}
      {editing !== null && (
        <Card className="border-primary/40 bg-primary/5">
          <CardContent className="pt-5 space-y-4">
            <p className="font-semibold text-sm">
              {editing === 'new' ? 'Nouvelle famille d\'articles' : 'Modifier la famille'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="fa-code">Code *</Label>
                <Input
                  id="fa-code"
                  placeholder="FAM01"
                  value={form.code}
                  onChange={e => set('code', e.target.value.toUpperCase())}
                  className="font-mono"
                  readOnly={editing !== 'new'}
                  disabled={editing !== 'new'}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-1">
                <Label htmlFor="fa-libelle">Libellé *</Label>
                <Input
                  id="fa-libelle"
                  placeholder="Semences légumes"
                  value={form.libelle}
                  onChange={e => set('libelle', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fa-tva">TVA défaut (%)</Label>
                <Input
                  id="fa-tva"
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={form.taux_tva_defaut}
                  onChange={e => set('taux_tva_defaut', parseFloat(e.target.value) || 0)}
                />
              </div>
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

      {/* Tableau */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-16 text-center text-muted-foreground text-sm">Chargement…</div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-muted-foreground text-sm">Aucune famille d'articles configurée</p>
              <Button size="sm" onClick={startNew}><Plus className="h-4 w-4 mr-1" />Ajouter</Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[480px]">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground w-28">Code</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Libellé</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground w-28">TVA défaut</th>
                    <th className="px-4 py-3 w-24" />
                  </tr>
                </thead>
                <tbody>
                  {items.map(item => (
                    <tr
                      key={item.id}
                      className={cn('border-b last:border-0 hover:bg-muted/30 transition-colors', editing === item.id && 'bg-primary/5')}
                    >
                      <td className="px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap">{item.code}</td>
                      <td className="px-4 py-3 font-medium">{item.libelle}</td>
                      <td className="px-4 py-3 text-right">
                        <Badge variant="outline" className="font-mono text-xs">{item.taux_tva_defaut} %</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost" size="icon" className="h-7 w-7"
                            onClick={() => startEdit(item)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive"
                            onClick={() => remove(item)}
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

      <Card className="border-muted bg-muted/20">
        <CardContent className="pt-4 pb-3">
          <p className="text-xs text-muted-foreground">
            Paramètres avancés (type article, unité de vente, commission…) disponibles via la fiche article.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
