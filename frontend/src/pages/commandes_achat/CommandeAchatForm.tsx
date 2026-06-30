import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Save, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

interface Fournisseur { id: string; code: string; nom: string; delai_livraison_jours: number; }
interface Article { id: string; code: string; designation: string; unite: string; prix_achat_ht: number; taux_tva: number; }

interface Ligne {
  article_id: string;
  article_code: string;
  designation: string;
  unite: string;
  qte_commandee: string;
  prix_achat_ht: string;
  taux_tva: number;
}

const emptyLigne = (): Ligne => ({
  article_id: '', article_code: '', designation: '', unite: 'U',
  qte_commandee: '1', prix_achat_ht: '0', taux_tva: 20,
});

export default function CommandeAchatForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [fournisseurs, setFournisseurs] = useState<Fournisseur[]>([]);
  const [articleSearch, setArticleSearch] = useState<Record<number, string>>({});
  const [articleResults, setArticleResults] = useState<Record<number, Article[]>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('entete');

  const prefFournisseurId = searchParams.get('fournisseur_id') ?? '';
  const prefFournisseurNom = searchParams.get('fournisseur_nom') ?? '';

  const [form, setForm] = useState({
    fournisseur_id: prefFournisseurId,
    date_commande: new Date().toISOString().split('T')[0],
    date_livraison_prevue: '',
    note: '',
    lieu_livraison: '',
  });
  const [lignes, setLignes] = useState<Ligne[]>([emptyLigne()]);

  useEffect(() => {
    fetch('/api/fournisseurs?limit=500').then(r => r.json()).then(d => setFournisseurs(d.items ?? []));
  }, []);

  const setF = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));

  const updateLigne = (i: number, k: keyof Ligne, v: any) => {
    setLignes(ls => ls.map((l, idx) => idx === i ? { ...l, [k]: v } : l));
  };

  const searchArticle = async (i: number, q: string) => {
    setArticleSearch(s => ({ ...s, [i]: q }));
    if (q.length < 2) { setArticleResults(r => ({ ...r, [i]: [] })); return; }
    const res = await fetch(`/api/articles?q=${encodeURIComponent(q)}&limit=10&actif=true`);
    const data = await res.json();
    setArticleResults(r => ({ ...r, [i]: data.items ?? [] }));
  };

  const selectArticle = (i: number, art: Article) => {
    setLignes(ls => ls.map((l, idx) => idx === i ? {
      ...l,
      article_id: art.id,
      article_code: art.code,
      designation: art.designation,
      unite: art.unite,
      prix_achat_ht: String(art.prix_achat_ht),
      taux_tva: art.taux_tva,
    } : l));
    setArticleSearch(s => ({ ...s, [i]: art.code + ' — ' + art.designation }));
    setArticleResults(r => ({ ...r, [i]: [] }));
  };

  const totalHT = () => lignes.reduce((acc, l) => {
    const ht = (parseFloat(l.qte_commandee) || 0) * (parseFloat(l.prix_achat_ht) || 0);
    return acc + ht;
  }, 0);

  const totalTTC = () => lignes.reduce((acc, l) => {
    const ht = (parseFloat(l.qte_commandee) || 0) * (parseFloat(l.prix_achat_ht) || 0);
    return acc + ht * (1 + l.taux_tva / 100);
  }, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        ...form,
        date_livraison_prevue: form.date_livraison_prevue || null,
        lignes: lignes.map(l => ({
          ...l,
          qte_commandee: parseFloat(l.qte_commandee) || 1,
          prix_achat_ht: parseFloat(l.prix_achat_ht) || 0,
        })),
      };
      const res = await fetch('/api/commandes-achat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail ?? 'Erreur serveur');
      }
      const created = await res.json();
      navigate(`/commandes-achat/${created.id}`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const fmt = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2 });

  const lignesRemplies = lignes.filter(l => l.designation.trim()).length;

  return (
    <form id="ca-form" onSubmit={handleSubmit} className="container mx-auto max-w-5xl px-6 py-6 animate-fade-in">

      {/* ─── Bandeau sticky ─────────────────────────────────────── */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b border-border pb-4 mb-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button type="button" variant="ghost" size="icon" onClick={() => navigate('/commandes-achat')}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-xl font-bold">Nouvelle commande fournisseur</h1>
              <p className="text-xs text-muted-foreground">Bon de commande achat</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => navigate('/commandes-achat')}>Annuler</Button>
            <Button type="submit" size="sm" disabled={saving} form="ca-form">
              <Save className="h-4 w-4 mr-1" />
              {saving ? 'Enregistrement…' : 'Créer la commande'}
            </Button>
          </div>
        </div>
        {error && (
          <div className="mt-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>
        )}
      </div>

      {/* ─── Onglets ─────────────────────────────────────────────── */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full">
          <TabsTrigger value="entete">Entête</TabsTrigger>
          <TabsTrigger value="lignes">
            Lignes de commande
            {lignesRemplies > 0 && (
              <Badge variant="secondary" className="ml-1.5 text-xs">{lignesRemplies}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* ─── Tab 1 : Entête ───────────────────────────────────── */}
        <TabsContent value="entete">
        <Card>
          <CardHeader><CardTitle className="text-base">Fournisseur & dates</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Fournisseur *</Label>
                <select required value={form.fournisseur_id} onChange={e => setF('fournisseur_id', e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  <option value="">Sélectionner un fournisseur…</option>
                  {fournisseurs.map(f => (
                    <option key={f.id} value={f.id}>{f.nom} ({f.code})</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="lieu">Lieu de livraison</Label>
                <Input id="lieu" value={form.lieu_livraison} onChange={e => setF('lieu_livraison', e.target.value)}
                  placeholder="Entrepôt, adresse…" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="date_cmd">Date de commande *</Label>
                <Input id="date_cmd" type="date" required value={form.date_commande}
                  onChange={e => setF('date_commande', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="date_liv">Livraison prévue</Label>
                <Input id="date_liv" type="date" value={form.date_livraison_prevue}
                  onChange={e => setF('date_livraison_prevue', e.target.value)} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="note">Note</Label>
              <textarea id="note" value={form.note} onChange={e => setF('note', e.target.value)}
                rows={3} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none"
                placeholder="Instructions particulières, référence interne…" />
            </div>
          </CardContent>
        </Card>
        </TabsContent>

        {/* ─── Tab 2 : Lignes ───────────────────────────────────── */}
        <TabsContent value="lignes">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Lignes de commande</CardTitle>
              <Button type="button" variant="outline" size="sm" onClick={() => setLignes(l => [...l, emptyLigne()])}>
                <Plus className="h-4 w-4 mr-1" />Ajouter
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {lignes.map((ligne, i) => (
              <div key={i} className="rounded-lg border bg-muted/20 p-4 space-y-3">
                <div className="flex items-start gap-2">
                  <div className="flex-1 space-y-2 relative">
                    <Label className="text-xs">Article (recherche)</Label>
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input placeholder="Code ou désignation…" className="pl-8 text-sm"
                        value={articleSearch[i] ?? ''}
                        onChange={e => searchArticle(i, e.target.value)} />
                    </div>
                    {(articleResults[i] ?? []).length > 0 && (
                      <div className="absolute z-20 w-full bg-background border rounded-md shadow-lg mt-1 max-h-48 overflow-y-auto">
                        {articleResults[i].map(a => (
                          <button key={a.id} type="button"
                            className="w-full text-left px-3 py-2 text-sm hover:bg-muted/60 flex items-center justify-between"
                            onClick={() => selectArticle(i, a)}>
                            <span><span className="font-mono text-xs mr-2">{a.code}</span>{a.designation}</span>
                            <span className="text-muted-foreground text-xs">{a.prix_achat_ht.toFixed(2)} €</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {lignes.length > 1 && (
                    <Button type="button" variant="ghost" size="icon" className="mt-6 shrink-0"
                      onClick={() => setLignes(ls => ls.filter((_, idx) => idx !== i))}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  )}
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Désignation *</Label>
                  <Input value={ligne.designation} onChange={e => updateLigne(i, 'designation', e.target.value)}
                    placeholder="Description de l'article" required className="text-sm" />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="space-y-2">
                    <Label className="text-xs">Qté *</Label>
                    <Input type="number" step="0.01" min="0.01" required value={ligne.qte_commandee}
                      onChange={e => updateLigne(i, 'qte_commandee', e.target.value)} className="text-sm" />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Unité</Label>
                    <Input value={ligne.unite} onChange={e => updateLigne(i, 'unite', e.target.value)} className="text-sm" />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Prix achat HT *</Label>
                    <Input type="number" step="0.0001" min="0" required value={ligne.prix_achat_ht}
                      onChange={e => updateLigne(i, 'prix_achat_ht', e.target.value)} className="text-sm" />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">TVA %</Label>
                    <select value={ligne.taux_tva} onChange={e => updateLigne(i, 'taux_tva', parseFloat(e.target.value))}
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                      {[0, 5.5, 10, 20].map(t => <option key={t} value={t}>{t}%</option>)}
                    </select>
                  </div>
                </div>
                <div className="text-right text-xs text-muted-foreground">
                  HT : {fmt((parseFloat(ligne.qte_commandee)||0) * (parseFloat(ligne.prix_achat_ht)||0))} €
                  &nbsp;·&nbsp;
                  TTC : {fmt((parseFloat(ligne.qte_commandee)||0) * (parseFloat(ligne.prix_achat_ht)||0) * (1 + ligne.taux_tva / 100))} €
                </div>
              </div>
            ))}

            {/* Totaux */}
            <div className="rounded-lg bg-muted/40 px-4 py-3 mt-2">
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Total HT</span><span className="font-mono">{fmt(totalHT())} €</span>
              </div>
              <div className="flex justify-between text-sm text-muted-foreground mt-1">
                <span>TVA</span><span className="font-mono">{fmt(totalTTC() - totalHT())} €</span>
              </div>
              <div className="flex justify-between font-semibold mt-2 pt-2 border-t">
                <span>Total TTC</span><span className="font-mono text-primary">{fmt(totalTTC())} €</span>
              </div>
            </div>
          </CardContent>
        </Card>

        </Card>
        </TabsContent>
      </Tabs>
    </form>
  );
}
