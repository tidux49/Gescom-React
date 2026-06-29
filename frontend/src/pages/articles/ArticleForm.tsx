import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

interface Famille { id: string; code: string; libelle: string; taux_tva_defaut: number; }

const TVA_OPTIONS = [0, 5.5, 10, 20];
const UNITES = ['U', 'KG', 'L', 'M', 'M²', 'M³', 'B', 'Colis', 'Palette'];

export default function ArticleForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);

  const [familles, setFamilles] = useState<Famille[]>([]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    code: '',
    designation: '',
    famille_code: '',
    famille_libelle: '',
    unite: 'U',
    taux_tva: 20,
    prix_achat_ht: '',
    prix_vente_ht: '',
    stock_actuel: '',
    stock_min: '',
    stock_max: '',
    reference_fournisseur: '',
    description: '',
    actif: true,
  });

  useEffect(() => {
    fetch('/api/familles-articles').then(r => r.json()).then(setFamilles);
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    fetch(`/api/articles/${id}`)
      .then(r => r.json())
      .then(data => {
        setForm({
          code: data.code ?? '',
          designation: data.designation ?? '',
          famille_code: data.famille_code ?? '',
          famille_libelle: data.famille_libelle ?? '',
          unite: data.unite ?? 'U',
          taux_tva: data.taux_tva ?? 20,
          prix_achat_ht: String(data.prix_achat_ht ?? ''),
          prix_vente_ht: String(data.prix_vente_ht ?? ''),
          stock_actuel: String(data.stock_actuel ?? ''),
          stock_min: String(data.stock_min ?? ''),
          stock_max: String(data.stock_max ?? ''),
          reference_fournisseur: data.reference_fournisseur ?? '',
          description: data.description ?? '',
          actif: data.actif ?? true,
        });
        setLoading(false);
      });
  }, [id, isEdit]);

  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));

  const handleFamilleChange = (code: string) => {
    const f = familles.find(f => f.code === code);
    set('famille_code', code);
    set('famille_libelle', f?.libelle ?? '');
    if (f && !isEdit) set('taux_tva', f.taux_tva_defaut);
  };

  const prixTTC = () => {
    const ht = parseFloat(form.prix_vente_ht) || 0;
    return (ht * (1 + form.taux_tva / 100)).toFixed(4);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        ...form,
        prix_achat_ht: parseFloat(form.prix_achat_ht) || 0,
        prix_vente_ht: parseFloat(form.prix_vente_ht) || 0,
        stock_actuel: parseFloat(form.stock_actuel) || 0,
        stock_min: parseFloat(form.stock_min) || 0,
        stock_max: parseFloat(form.stock_max) || 0,
      };
      const method = isEdit ? 'PUT' : 'POST';
      const url = isEdit ? `/api/articles/${id}` : '/api/articles';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail ?? 'Erreur serveur');
      }
      navigate('/articles');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="py-16 text-center text-muted-foreground">Chargement…</div>;

  return (
    <div className="container mx-auto max-w-3xl px-6 py-8 space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/articles')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold">{isEdit ? 'Modifier l\'article' : 'Nouvel article'}</h1>
          <p className="text-sm text-muted-foreground">Catalogue produits</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Identification */}
        <Card>
          <CardHeader><CardTitle className="text-base">Identification</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="code">Code article *</Label>
                <Input id="code" value={form.code} onChange={e => set('code', e.target.value)}
                  placeholder="ART001" required disabled={isEdit} className={isEdit ? 'bg-muted' : ''} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="famille">Famille</Label>
                <select id="famille" value={form.famille_code}
                  onChange={e => handleFamilleChange(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  <option value="">Sans famille</option>
                  {familles.map(f => <option key={f.id} value={f.code}>{f.libelle}</option>)}
                </select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="designation">Désignation *</Label>
              <Input id="designation" value={form.designation} onChange={e => set('designation', e.target.value)}
                placeholder="Nom de l'article" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <textarea id="description" value={form.description}
                onChange={e => set('description', e.target.value)}
                rows={2}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none"
                placeholder="Description détaillée…" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Unité</Label>
                <select value={form.unite} onChange={e => set('unite', e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  {UNITES.map(u => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <Label>TVA</Label>
                <select value={form.taux_tva} onChange={e => set('taux_tva', parseFloat(e.target.value))}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  {TVA_OPTIONS.map(t => <option key={t} value={t}>{t} %</option>)}
                </select>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" id="actif" checked={form.actif}
                onChange={e => set('actif', e.target.checked)} className="rounded" />
              <Label htmlFor="actif">Article actif</Label>
            </div>
          </CardContent>
        </Card>

        {/* Tarifs */}
        <Card>
          <CardHeader><CardTitle className="text-base">Tarifs</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="pa">Prix d'achat HT (€)</Label>
                <Input id="pa" type="number" step="0.0001" min="0"
                  value={form.prix_achat_ht} onChange={e => set('prix_achat_ht', e.target.value)}
                  placeholder="0.0000" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pv">Prix de vente HT (€) *</Label>
                <Input id="pv" type="number" step="0.0001" min="0" required
                  value={form.prix_vente_ht} onChange={e => set('prix_vente_ht', e.target.value)}
                  placeholder="0.0000" />
              </div>
            </div>
            <div className="rounded-md bg-muted px-4 py-3 text-sm">
              <span className="text-muted-foreground">Prix de vente TTC : </span>
              <span className="font-semibold">{prixTTC()} €</span>
              <span className="text-muted-foreground ml-2">(TVA {form.taux_tva} %)</span>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ref_four">Référence fournisseur</Label>
              <Input id="ref_four" value={form.reference_fournisseur}
                onChange={e => set('reference_fournisseur', e.target.value)}
                placeholder="Réf. fournisseur" />
            </div>
          </CardContent>
        </Card>

        {/* Stock */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Gestion du stock</CardTitle>
            <CardDescription>Les alertes "stock bas" se déclenchent quand le stock descend sous le minimum.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="stock">Stock actuel</Label>
                <Input id="stock" type="number" step="0.01"
                  value={form.stock_actuel} onChange={e => set('stock_actuel', e.target.value)}
                  placeholder="0" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="smin">Stock minimum</Label>
                <Input id="smin" type="number" step="0.01"
                  value={form.stock_min} onChange={e => set('stock_min', e.target.value)}
                  placeholder="0" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="smax">Stock maximum</Label>
                <Input id="smax" type="number" step="0.01"
                  value={form.stock_max} onChange={e => set('stock_max', e.target.value)}
                  placeholder="0" />
              </div>
            </div>
          </CardContent>
        </Card>

        {error && (
          <div className="rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => navigate('/articles')}>Annuler</Button>
          <Button type="submit" disabled={saving}>
            <Save className="h-4 w-4 mr-2" />
            {saving ? 'Enregistrement…' : isEdit ? 'Mettre à jour' : 'Créer l\'article'}
          </Button>
        </div>
      </form>
    </div>
  );
}
