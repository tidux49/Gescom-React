import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Loader2, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

interface Famille { id: string; code: string; libelle: string; taux_tva_defaut: number; }

const TVA_OPTIONS = [0, 5.5, 10, 20];
const UNITES = ['U', 'KG', 'L', 'M', 'M²', 'M³', 'B', 'Colis', 'Palette'];
const SEL = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export default function ArticleForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);

  const [familles, setFamilles] = useState<Famille[]>([]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('identification');

  const [form, setForm] = useState({
    // identification
    code: '', designation: '', famille_code: '', famille_libelle: '',
    unite: 'U', taux_tva: 20, description: '', actif: true,
    // tarifs
    prix_achat_ht: '', prix_vente_ht: '',
    reference_fournisseur: '',
    tarifs_speciaux: [] as Array<{ code: string; prix_ht: string; libelle: string }>,
    // stock
    stock_actuel: '', stock_min: '', stock_max: '',
    // conditionnement
    code_ean: '', code_ean_colis: '',
    poids_net: '', poids_brut: '',
    contenance: '', nb_bouteilles_colis: '',
    // notes
    note: '',
  });

  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => {
    fetch('/api/familles-articles').then(r => r.json()).then(setFamilles);
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    fetch(`/api/articles/${id}`)
      .then(r => r.json())
      .then(data => {
        setForm(prev => ({
          ...prev,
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
        }));
        setLoading(false);
      });
  }, [id, isEdit]);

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
    e.preventDefault(); setError(''); setSaving(true);
    try {
      const payload = {
        code: form.code, designation: form.designation,
        famille_code: form.famille_code, famille_libelle: form.famille_libelle,
        unite: form.unite, taux_tva: form.taux_tva,
        prix_achat_ht: parseFloat(form.prix_achat_ht) || 0,
        prix_vente_ht: parseFloat(form.prix_vente_ht) || 0,
        stock_actuel: parseFloat(form.stock_actuel) || 0,
        stock_min: parseFloat(form.stock_min) || 0,
        stock_max: parseFloat(form.stock_max) || 0,
        reference_fournisseur: form.reference_fournisseur,
        description: form.description, actif: form.actif,
      };
      const method = isEdit ? 'PUT' : 'POST';
      const url = isEdit ? `/api/articles/${id}` : '/api/articles';
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!res.ok) { const d = await res.json(); throw new Error(d.detail ?? 'Erreur serveur'); }
      navigate('/articles');
    } catch (e: any) { setError(e.message); }
    finally { setSaving(false); }
  };

  if (loading) return (
    <div className="flex min-h-screen items-center justify-center">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card sticky top-0 z-10">
        <div className="container mx-auto max-w-5xl px-6 py-4">
          <Button variant="ghost" size="sm" onClick={() => navigate('/articles')} className="-ml-2 mb-2">
            <ArrowLeft className="h-4 w-4 mr-1" /> Articles
          </Button>
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-semibold">
              {isEdit ? `Modifier — ${form.designation}` : 'Nouvel article'}
            </h1>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => navigate('/articles')}>Annuler</Button>
              <Button form="art-form" type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
                {isEdit ? 'Enregistrer' : 'Créer'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <form id="art-form" onSubmit={handleSubmit} className="container mx-auto max-w-5xl px-6 py-6 animate-fade-in">
        {error && (
          <div className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>
        )}

        {/* Code + désignation hors onglets */}
        <Card className="mb-4">
          <CardContent className="pt-4 grid grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="code">Code article *</Label>
              <Input id="code" value={form.code} onChange={e => set('code', e.target.value)}
                placeholder="ART001" required disabled={isEdit} className={isEdit ? 'bg-muted' : ''} />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="designation">Désignation *</Label>
              <Input id="designation" value={form.designation} onChange={e => set('designation', e.target.value)}
                placeholder="Nom de l'article" required />
            </div>
          </CardContent>
        </Card>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="identification">Identification</TabsTrigger>
            <TabsTrigger value="tarifs">Tarifs</TabsTrigger>
            <TabsTrigger value="stock">Stock</TabsTrigger>
            <TabsTrigger value="conditionnement">Conditionnement</TabsTrigger>
            <TabsTrigger value="notes">Notes</TabsTrigger>
          </TabsList>

          {/* ─── Tab 1 : Identification ───────────────────────────── */}
          <TabsContent value="identification">
            <Card>
              <CardHeader><CardTitle className="text-base">Caractéristiques</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="famille">Famille</Label>
                    <select id="famille" value={form.famille_code} onChange={e => handleFamilleChange(e.target.value)} className={SEL}>
                      <option value="">Sans famille</option>
                      {familles.map(f => <option key={f.id} value={f.code}>{f.libelle}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Unité</Label>
                    <select value={form.unite} onChange={e => set('unite', e.target.value)} className={SEL}>
                      {UNITES.map(u => <option key={u}>{u}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>TVA applicable</Label>
                    <select value={form.taux_tva} onChange={e => set('taux_tva', parseFloat(e.target.value))} className={SEL}>
                      {TVA_OPTIONS.map(t => <option key={t} value={t}>{t} %</option>)}
                    </select>
                  </div>
                  <div className="flex items-end pb-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={form.actif} onChange={e => set('actif', e.target.checked)} className="rounded" />
                      <span className="text-sm font-medium">Article actif</span>
                    </label>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="description">Description</Label>
                  <textarea id="description" value={form.description} onChange={e => set('description', e.target.value)}
                    rows={4} placeholder="Description détaillée de l'article…"
                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none" />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── Tab 2 : Tarifs ───────────────────────────────────── */}
          <TabsContent value="tarifs">
            <div className="space-y-4">
              <Card>
                <CardHeader><CardTitle className="text-base">Prix de base</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="pa">Prix d'achat HT (€)</Label>
                      <Input id="pa" type="number" step="0.0001" min="0" value={form.prix_achat_ht}
                        onChange={e => set('prix_achat_ht', e.target.value)} placeholder="0.0000" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="pv">Prix de vente HT (€) *</Label>
                      <Input id="pv" type="number" step="0.0001" min="0" required value={form.prix_vente_ht}
                        onChange={e => set('prix_vente_ht', e.target.value)} placeholder="0.0000" />
                    </div>
                  </div>
                  <div className="rounded-md bg-muted px-4 py-3 text-sm">
                    <span className="text-muted-foreground">Prix de vente TTC : </span>
                    <span className="font-semibold">{prixTTC()} €</span>
                    <span className="text-muted-foreground ml-2">(TVA {form.taux_tva} %)</span>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ref_four">Référence fournisseur</Label>
                    <Input id="ref_four" value={form.reference_fournisseur}
                      onChange={e => set('reference_fournisseur', e.target.value)} placeholder="Réf. fournisseur" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-base">Tarifs spéciaux</CardTitle>
                      <CardDescription>Tarifs par famille de client, volume, etc.</CardDescription>
                    </div>
                    <Button type="button" variant="outline" size="sm"
                      onClick={() => set('tarifs_speciaux', [...form.tarifs_speciaux, { code: '', prix_ht: '', libelle: '' }])}>
                      <Plus className="h-3 w-3 mr-1" /> Ajouter
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {form.tarifs_speciaux.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-4">Aucun tarif spécial défini.</p>
                  )}
                  {form.tarifs_speciaux.map((t, i) => (
                    <div key={i} className="grid grid-cols-3 gap-2 items-end border rounded-lg p-3">
                      <div className="space-y-1.5"><Label htmlFor={`ts-code-${i}`}>Code tarif</Label>
                        <Input id={`ts-code-${i}`} value={t.code} onChange={e => { const u = [...form.tarifs_speciaux]; u[i] = { ...u[i], code: e.target.value }; set('tarifs_speciaux', u); }} /></div>
                      <div className="space-y-1.5"><Label htmlFor={`ts-lib-${i}`}>Libellé</Label>
                        <Input id={`ts-lib-${i}`} value={t.libelle} onChange={e => { const u = [...form.tarifs_speciaux]; u[i] = { ...u[i], libelle: e.target.value }; set('tarifs_speciaux', u); }} /></div>
                      <div className="flex gap-2">
                        <div className="flex-1 space-y-1.5"><Label htmlFor={`ts-prix-${i}`}>Prix HT (€)</Label>
                          <Input id={`ts-prix-${i}`} type="number" step="0.0001" value={t.prix_ht} onChange={e => { const u = [...form.tarifs_speciaux]; u[i] = { ...u[i], prix_ht: e.target.value }; set('tarifs_speciaux', u); }} /></div>
                        <Button type="button" variant="ghost" size="icon" className="mt-auto text-destructive hover:text-destructive"
                          onClick={() => set('tarifs_speciaux', form.tarifs_speciaux.filter((_, j) => j !== i))}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ─── Tab 3 : Stock ────────────────────────────────────── */}
          <TabsContent value="stock">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Gestion du stock</CardTitle>
                <CardDescription>L'alerte "stock bas" se déclenche quand le stock descend sous le minimum.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="stock">Stock actuel</Label>
                    <Input id="stock" type="number" step="0.01" value={form.stock_actuel}
                      onChange={e => set('stock_actuel', e.target.value)} placeholder="0" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="smin">Stock minimum</Label>
                    <Input id="smin" type="number" step="0.01" value={form.stock_min}
                      onChange={e => set('stock_min', e.target.value)} placeholder="0" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="smax">Stock maximum</Label>
                    <Input id="smax" type="number" step="0.01" value={form.stock_max}
                      onChange={e => set('stock_max', e.target.value)} placeholder="0" />
                  </div>
                </div>

                {/* Indicateur visuel */}
                {form.stock_actuel !== '' && (
                  <div className="rounded-lg border p-4 space-y-2">
                    <p className="text-sm font-medium">Situation actuelle</p>
                    <div className="flex items-center gap-3">
                      <span className={`text-2xl font-bold ${
                        parseFloat(form.stock_actuel) <= parseFloat(form.stock_min || '0')
                          ? 'text-destructive' : 'text-green-600'
                      }`}>{parseFloat(form.stock_actuel) || 0} {form.unite}</span>
                      {parseFloat(form.stock_actuel) <= parseFloat(form.stock_min || '0') && (
                        <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">Stock bas</span>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── Tab 4 : Conditionnement ──────────────────────────── */}
          <TabsContent value="conditionnement">
            <Card>
              <CardHeader><CardTitle className="text-base">Codes & emballage</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="ean">Code EAN (unité)</Label>
                    <Input id="ean" value={form.code_ean} onChange={e => set('code_ean', e.target.value)} placeholder="3760000000000" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ean_colis">Code EAN (colis)</Label>
                    <Input id="ean_colis" value={form.code_ean_colis} onChange={e => set('code_ean_colis', e.target.value)} placeholder="3760000000001" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="poids_net">Poids net (kg)</Label>
                    <Input id="poids_net" type="number" step="0.001" value={form.poids_net} onChange={e => set('poids_net', e.target.value)} placeholder="0.000" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="poids_brut">Poids brut (kg)</Label>
                    <Input id="poids_brut" type="number" step="0.001" value={form.poids_brut} onChange={e => set('poids_brut', e.target.value)} placeholder="0.000" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="contenance">Contenance (cl/ml)</Label>
                    <Input id="contenance" type="number" step="0.01" value={form.contenance} onChange={e => set('contenance', e.target.value)} placeholder="75" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="nb_bout">Nb unités / colis</Label>
                    <Input id="nb_bout" type="number" step="1" value={form.nb_bouteilles_colis} onChange={e => set('nb_bouteilles_colis', e.target.value)} placeholder="6" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── Tab 5 : Notes ────────────────────────────────────── */}
          <TabsContent value="notes">
            <Card>
              <CardHeader><CardTitle className="text-base">Notes internes</CardTitle></CardHeader>
              <CardContent>
                <textarea rows={8} value={form.note} onChange={e => set('note', e.target.value)}
                  placeholder="Toutes notes concernant cet article…"
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none" />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </form>
    </div>
  );
}
