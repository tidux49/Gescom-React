import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Loader2, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

const PAYS = ['FR', 'BE', 'CH', 'DE', 'ES', 'IT', 'NL', 'PT', 'GB'];
const SEL = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function Field({ label, id, required, ...props }: any) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}{required ? ' *' : ''}</Label>
      <Input id={id} required={required} {...props} />
    </div>
  );
}

const ZONES = ['Zone 1', 'Zone 2', 'Zone 3', 'Zone 4', 'Zone 5', 'Zone 6', 'Zone 7', 'Zone 8', 'Zone 9', 'Zone 10'];

export default function FournisseurForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('adresses');

  const [form, setForm] = useState({
    /* identité */
    code: '', nom: '',
    /* adresses */
    adresse: '', adresse_suite: '', code_postal: '', ville: '', pays: 'FR',
    email: '', telephone: '', telecopie: '', site_internet: '',
    contact_nom: '', contact_email: '', contact_telephone: '',
    /* banque */
    siret: '', tva_intracommunautaire: '', iban: '',
    num_accise: '',
    interlocuteurs: [] as Array<{ nom: string; fonction: string; email: string; tel: string }>,
    /* commercial */
    categorie: '', delai_livraison_jours: '', conditions_paiement: '',
    remise_accordee: '', note: '', actif: true,
    /* catégories */
    categories: [] as string[],
    /* filtres */
    filtre_a1: '', filtre_a2: '', filtre_a3: '', filtre_a4: '',
    /* tarifs lots */
    tarifs_lots: [] as Array<{ reference: string; designation: string; prix: string }>,
    /* notes */
    note_libre: '',
  });

  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => {
    if (!isEdit) return;
    fetch(`/api/fournisseurs/${id}`)
      .then(r => r.json())
      .then(data => {
        setForm(prev => ({
          ...prev,
          code: data.code ?? '',
          nom: data.nom ?? '',
          adresse: data.adresse ?? '',
          adresse_suite: data.adresse_suite ?? '',
          code_postal: data.code_postal ?? '',
          ville: data.ville ?? '',
          pays: data.pays ?? 'FR',
          email: data.email ?? '',
          telephone: data.telephone ?? '',
          telecopie: data.telecopie ?? '',
          site_internet: data.site_internet ?? '',
          contact_nom: data.contact_nom ?? '',
          contact_email: data.contact_email ?? '',
          contact_telephone: data.contact_telephone ?? '',
          siret: data.siret ?? '',
          tva_intracommunautaire: data.tva_intracommunautaire ?? '',
          categorie: data.categorie ?? '',
          delai_livraison_jours: String(data.delai_livraison_jours ?? ''),
          conditions_paiement: data.conditions_paiement ?? '',
          remise_accordee: String(data.remise_accordee ?? ''),
          note: data.note ?? '',
          actif: data.actif ?? true,
        }));
        setLoading(false);
      });
  }, [id, isEdit]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setSaving(true);
    try {
      const payload = {
        code: form.code, nom: form.nom,
        adresse: form.adresse, adresse_suite: form.adresse_suite,
        code_postal: form.code_postal, ville: form.ville, pays: form.pays,
        email: form.email, telephone: form.telephone, telecopie: form.telecopie,
        site_internet: form.site_internet,
        contact_nom: form.contact_nom, contact_email: form.contact_email,
        contact_telephone: form.contact_telephone,
        siret: form.siret, tva_intracommunautaire: form.tva_intracommunautaire,
        categorie: form.categorie,
        delai_livraison_jours: parseInt(form.delai_livraison_jours) || 0,
        conditions_paiement: form.conditions_paiement,
        remise_accordee: parseFloat(form.remise_accordee) || 0,
        note: form.note, actif: form.actif,
      };
      const method = isEdit ? 'PUT' : 'POST';
      const url = isEdit ? `/api/fournisseurs/${id}` : '/api/fournisseurs';
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!res.ok) { const d = await res.json(); throw new Error(d.detail ?? 'Erreur serveur'); }
      navigate('/fournisseurs');
    } catch (e: any) { setError(e.message); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card sticky top-0 z-10">
        <div className="container mx-auto max-w-5xl px-6 py-4">
          <Button variant="ghost" size="sm" onClick={() => navigate('/fournisseurs')} className="-ml-2 mb-2">
            <ArrowLeft className="h-4 w-4 mr-1" /> Fournisseurs
          </Button>
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-semibold">
              {isEdit ? `Modifier — ${form.nom}` : 'Nouveau fournisseur'}
            </h1>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => navigate('/fournisseurs')}>Annuler</Button>
              <Button form="four-form" type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
                {isEdit ? 'Enregistrer' : 'Créer'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <form id="four-form" onSubmit={handleSubmit} className="container mx-auto max-w-5xl px-6 py-6 animate-fade-in">
        {error && (
          <div className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>
        )}

        {/* Identification — hors onglets */}
        <Card className="mb-4">
          <CardContent className="pt-4 grid grid-cols-2 gap-4">
            <Field label="Code fournisseur" id="code" required value={form.code}
              onChange={(e: any) => set('code', e.target.value)} placeholder="FOUR01"
              disabled={isEdit} className={isEdit ? 'bg-muted' : ''} />
            <Field label="Raison sociale" id="nom" required value={form.nom}
              onChange={(e: any) => set('nom', e.target.value)} placeholder="Nom du fournisseur" />
          </CardContent>
        </Card>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="adresses">Adresses</TabsTrigger>
            <TabsTrigger value="banque">Banque</TabsTrigger>
            <TabsTrigger value="commercial">Commercial</TabsTrigger>
            <TabsTrigger value="categories">Catégories</TabsTrigger>
            <TabsTrigger value="filtres">Filtres</TabsTrigger>
            <TabsTrigger value="tarifs_lots">Tarifs lots</TabsTrigger>
            <TabsTrigger value="notes">Notes</TabsTrigger>
          </TabsList>

          {/* ─── Tab 1 : Adresses ─────────────────────────────────── */}
          <TabsContent value="adresses">
            <Card>
              <CardHeader><CardTitle className="text-base">Adresse</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <Field label="Adresse" id="adresse" value={form.adresse} onChange={(e: any) => set('adresse', e.target.value)} placeholder="N° et nom de rue" />
                <Field label="Complément d'adresse" id="adresse_suite" value={form.adresse_suite} onChange={(e: any) => set('adresse_suite', e.target.value)} placeholder="Bâtiment, CS…" />
                <div className="grid grid-cols-3 gap-3">
                  <Field label="Code postal" id="code_postal" value={form.code_postal} onChange={(e: any) => set('code_postal', e.target.value)} />
                  <div className="space-y-1.5">
                    <Label htmlFor="ville">Ville</Label>
                    <Input id="ville" value={form.ville} onChange={e => set('ville', e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Pays</Label>
                    <select value={form.pays} onChange={e => set('pays', e.target.value)} className={SEL}>
                      {PAYS.map(p => <option key={p}>{p}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Email" id="email" type="email" value={form.email} onChange={(e: any) => set('email', e.target.value)} placeholder="contact@fournisseur.fr" />
                  <Field label="Téléphone" id="telephone" value={form.telephone} onChange={(e: any) => set('telephone', e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Télécopie" id="telecopie" value={form.telecopie} onChange={(e: any) => set('telecopie', e.target.value)} />
                  <Field label="Site internet" id="site_internet" value={form.site_internet} onChange={(e: any) => set('site_internet', e.target.value)} placeholder="https://…" />
                </div>
              </CardContent>
            </Card>

            <Card className="mt-4">
              <CardHeader><CardTitle className="text-base">Contact principal</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-3 gap-4">
                <Field label="Nom contact" id="contact_nom" value={form.contact_nom} onChange={(e: any) => set('contact_nom', e.target.value)} placeholder="Prénom Nom" />
                <Field label="Email contact" id="contact_email" type="email" value={form.contact_email} onChange={(e: any) => set('contact_email', e.target.value)} />
                <Field label="Tél. contact" id="contact_telephone" value={form.contact_telephone} onChange={(e: any) => set('contact_telephone', e.target.value)} />
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── Tab 2 : Banque ───────────────────────────────────── */}
          <TabsContent value="banque">
            <Card>
              <CardHeader><CardTitle className="text-base">Coordonnées juridiques & bancaires</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-2 gap-4">
                <Field label="SIRET" id="siret" value={form.siret} onChange={(e: any) => set('siret', e.target.value)} placeholder="000 000 000 00000" />
                <Field label="N° TVA intracommunautaire" id="tva_intracom" value={form.tva_intracommunautaire} onChange={(e: any) => set('tva_intracommunautaire', e.target.value)} placeholder="FR…" />
                <Field label="IBAN" id="iban" value={form.iban} onChange={(e: any) => set('iban', e.target.value)} placeholder="FR76…" />
                <Field label="N° accise" id="num_accise" value={form.num_accise} onChange={(e: any) => set('num_accise', e.target.value)} />
              </CardContent>
            </Card>

            <Card className="mt-4">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Interlocuteurs</CardTitle>
                  <Button type="button" variant="outline" size="sm"
                    onClick={() => set('interlocuteurs', [...form.interlocuteurs, { nom: '', fonction: '', email: '', tel: '' }])}>
                    <Plus className="h-3 w-3 mr-1" /> Ajouter
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {form.interlocuteurs.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">Aucun interlocuteur enregistré.</p>
                )}
                {form.interlocuteurs.map((itl, i) => (
                  <div key={i} className="grid grid-cols-4 gap-2 items-end border rounded-lg p-3">
                    <div className="space-y-1.5"><Label htmlFor={`itl-nom-${i}`}>Nom</Label>
                      <Input id={`itl-nom-${i}`} placeholder="Prénom Nom" value={itl.nom} onChange={e => { const u = [...form.interlocuteurs]; u[i] = { ...u[i], nom: e.target.value }; set('interlocuteurs', u); }} /></div>
                    <div className="space-y-1.5"><Label htmlFor={`itl-fct-${i}`}>Fonction</Label>
                      <Input id={`itl-fct-${i}`} value={itl.fonction} onChange={e => { const u = [...form.interlocuteurs]; u[i] = { ...u[i], fonction: e.target.value }; set('interlocuteurs', u); }} /></div>
                    <div className="space-y-1.5"><Label htmlFor={`itl-email-${i}`}>Email</Label>
                      <Input id={`itl-email-${i}`} type="email" value={itl.email} onChange={e => { const u = [...form.interlocuteurs]; u[i] = { ...u[i], email: e.target.value }; set('interlocuteurs', u); }} /></div>
                    <div className="flex gap-2">
                      <div className="flex-1 space-y-1.5"><Label htmlFor={`itl-tel-${i}`}>Tél.</Label>
                        <Input id={`itl-tel-${i}`} value={itl.tel} onChange={e => { const u = [...form.interlocuteurs]; u[i] = { ...u[i], tel: e.target.value }; set('interlocuteurs', u); }} /></div>
                      <Button type="button" variant="ghost" size="icon" className="mt-auto text-destructive hover:text-destructive"
                        onClick={() => set('interlocuteurs', form.interlocuteurs.filter((_, j) => j !== i))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── Tab 3 : Commercial ───────────────────────────────── */}
          <TabsContent value="commercial">
            <Card>
              <CardHeader><CardTitle className="text-base">Conditions commerciales</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Conditions de paiement</Label>
                    <select value={form.conditions_paiement} onChange={e => set('conditions_paiement', e.target.value)} className={SEL}>
                      <option value="">—</option>
                      <option>Comptant</option><option>30j net</option>
                      <option>30j fin de mois</option><option>45j fin de mois</option><option>60j net</option>
                    </select>
                  </div>
                  <Field label="Catégorie" id="categorie" value={form.categorie} onChange={(e: any) => set('categorie', e.target.value)} placeholder="Distributeur, Producteur…" />
                  <Field label="Délai livraison (jours)" id="delai_livraison_jours" type="number" min="0"
                    value={form.delai_livraison_jours} onChange={(e: any) => set('delai_livraison_jours', e.target.value)} />
                  <Field label="Remise accordée (%)" id="remise_accordee" type="number" step="0.01" min="0"
                    value={form.remise_accordee} onChange={(e: any) => set('remise_accordee', e.target.value)} />
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.actif} onChange={e => set('actif', e.target.checked)} className="rounded" />
                  <span className="text-sm">Fournisseur actif</span>
                </label>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── Tab 4 : Catégories ───────────────────────────────── */}
          <TabsContent value="categories">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Catégories fournisseur</CardTitle>
                  <Button type="button" variant="outline" size="sm"
                    onClick={() => set('categories', [...form.categories, ''])}>
                    <Plus className="h-3 w-3 mr-1" /> Ajouter
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                {form.categories.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-6">Aucune catégorie associée.</p>
                )}
                {form.categories.map((cat, i) => (
                  <div key={i} className="flex gap-2">
                    <Input value={cat} onChange={e => {
                      const u = [...form.categories]; u[i] = e.target.value; set('categories', u);
                    }} placeholder="Code catégorie" />
                    <Button type="button" variant="ghost" size="icon" className="text-destructive hover:text-destructive shrink-0"
                      onClick={() => set('categories', form.categories.filter((_, j) => j !== i))}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── Tab 5 : Filtres ──────────────────────────────────── */}
          <TabsContent value="filtres">
            <Card>
              <CardHeader><CardTitle className="text-base">Filtres de classement</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {['A1', 'A2', 'A3', 'A4'].map(k => {
                  const key = `filtre_${k.toLowerCase()}` as keyof typeof form;
                  return (
                    <div key={k} className="space-y-1.5">
                      <Label>Filtre {k}</Label>
                      <Input value={form[key] as string} onChange={e => set(key, e.target.value)} placeholder={`Filtre ${k}…`} />
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── Tab 6 : Tarifs lots ──────────────────────────────── */}
          <TabsContent value="tarifs_lots">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Tarifs par lot</CardTitle>
                  <Button type="button" variant="outline" size="sm"
                    onClick={() => set('tarifs_lots', [...form.tarifs_lots, { reference: '', designation: '', prix: '' }])}>
                    <Plus className="h-3 w-3 mr-1" /> Ajouter un tarif
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {form.tarifs_lots.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-6">Aucun tarif lot configuré.</p>
                )}
                {form.tarifs_lots.map((t, i) => (
                  <div key={i} className="grid grid-cols-3 gap-2 items-end border rounded-lg p-3">
                    <div className="space-y-1.5"><Label htmlFor={`tl-ref-${i}`}>Référence</Label>
                      <Input id={`tl-ref-${i}`} value={t.reference} onChange={e => { const u = [...form.tarifs_lots]; u[i] = { ...u[i], reference: e.target.value }; set('tarifs_lots', u); }} /></div>
                    <div className="space-y-1.5"><Label htmlFor={`tl-des-${i}`}>Désignation</Label>
                      <Input id={`tl-des-${i}`} value={t.designation} onChange={e => { const u = [...form.tarifs_lots]; u[i] = { ...u[i], designation: e.target.value }; set('tarifs_lots', u); }} /></div>
                    <div className="flex gap-2">
                      <div className="flex-1 space-y-1.5"><Label htmlFor={`tl-prix-${i}`}>Prix HT (€)</Label>
                        <Input id={`tl-prix-${i}`} type="number" step="0.0001" value={t.prix} onChange={e => { const u = [...form.tarifs_lots]; u[i] = { ...u[i], prix: e.target.value }; set('tarifs_lots', u); }} /></div>
                      <Button type="button" variant="ghost" size="icon" className="mt-auto text-destructive hover:text-destructive"
                        onClick={() => set('tarifs_lots', form.tarifs_lots.filter((_, j) => j !== i))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── Tab 7 : Notes ────────────────────────────────────── */}
          <TabsContent value="notes">
            <div className="space-y-4">
              <Card>
                <CardHeader><CardTitle className="text-base">Note interne</CardTitle></CardHeader>
                <CardContent>
                  <textarea rows={4} value={form.note} onChange={e => set('note', e.target.value)}
                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
                    placeholder="Commentaires, conditions particulières…" />
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="text-base">Notes libres</CardTitle></CardHeader>
                <CardContent>
                  <textarea rows={6} value={form.note_libre} onChange={e => set('note_libre', e.target.value)}
                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
                    placeholder="Notes détaillées…" />
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </form>
    </div>
  );
}
