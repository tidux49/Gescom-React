import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Loader2, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { api, type ClientCreate } from '@/lib/api';

type FormData = Partial<ClientCreate> & {
  /* adresse livraison */
  meme_adresse_livraison?: boolean;
  adresse_liv?: string;
  adresse_suite_liv?: string;
  code_postal_liv?: string;
  ville_liv?: string;
  pays_liv?: string;
  contact_livraison?: string;
  contact_facturation?: string;
  /* banque */
  num_accise?: string;
  interlocuteurs?: Array<{ nom: string; fonction: string; email: string; tel: string }>;
  /* options */
  une_facture_par_bl?: boolean;
  une_facture_par_livre?: boolean;
  relance?: boolean;
  gerer_en_allocation?: boolean;
  observation1?: string;
  observation2?: string;
  observation3?: string;
  /* catégories */
  categories?: string[];
  /* zones */
  zones?: Record<string, boolean>;
  /* GRC */
  prospect?: boolean;
  demarchage_mail?: boolean;
  demarchage_sms?: boolean;
  date_anniversaire?: string;
  /* notes */
  documents?: string[];
};

const SEL = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function Field({
  label, id, value, onChange, type = 'text', placeholder = '', required = false, disabled = false,
}: {
  label: string; id: string; value: string | number; onChange: (v: string) => void;
  type?: string; placeholder?: string; required?: boolean; disabled?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}{required ? ' *' : ''}</Label>
      <Input id={id} type={type} value={value ?? ''} onChange={e => onChange(e.target.value)}
        placeholder={placeholder} required={required} disabled={disabled} />
    </div>
  );
}

const ZONES = ['Zone 1', 'Zone 2', 'Zone 3', 'Zone 4', 'Zone 5', 'Zone 6', 'Zone 7', 'Zone 8', 'Zone 9', 'Zone 10'];

export default function ClientForm() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEdit = Boolean(id && id !== 'new');

  const [form, setForm] = useState<FormData>({
    pays: 'FR', meme_adresse_livraison: true,
    interlocuteurs: [],
    categories: [],
    zones: {},
  });
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState('adresses');

  useEffect(() => {
    if (!isEdit) return;
    api.clients.get(id!).then(c => {
      setForm({ ...c as FormData, meme_adresse_livraison: true, interlocuteurs: [], categories: [], zones: {} });
      setLoading(false);
    }).catch(e => { setError((e as Error).message); setLoading(false); });
  }, [id, isEdit]);

  const set = <K extends keyof FormData>(key: K) => (v: FormData[K]) =>
    setForm(prev => ({ ...prev, [key]: v }));
  const setStr = (key: keyof FormData) => (v: string) => set(key)(v as any);
  const setNum = (key: keyof FormData) => (v: string) => set(key)(parseFloat(v) || 0 as any);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setError(null);
    try {
      if (isEdit) { await api.clients.update(id!, form); navigate(`/clients/${id}`); }
      else { const c = await api.clients.create(form); navigate(`/clients/${c.id}`); }
    } catch (e) { setError((e as Error).message); setSaving(false); }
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
          <Button variant="ghost" size="sm" onClick={() => navigate('/clients')} className="-ml-2 mb-2">
            <ArrowLeft className="h-4 w-4 mr-1" /> Clients
          </Button>
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-semibold">
              {isEdit ? `Modifier client — ${form.nom ?? ''}` : 'Nouveau client'}
            </h1>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => navigate('/clients')}>Annuler</Button>
              <Button form="client-form" type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
                {isEdit ? 'Enregistrer' : 'Créer'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <form id="client-form" onSubmit={handleSubmit} className="container mx-auto max-w-5xl px-6 py-6 animate-fade-in">
        {error && (
          <div className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>
        )}

        {/* Identité (hors onglets — toujours visible) */}
        <Card className="mb-4">
          <CardContent className="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="civilite">Civilité</Label>
              <select id="civilite" value={form.civilite ?? ''} onChange={e => setStr('civilite')(e.target.value)} className={SEL}>
                <option value="">—</option>
                <option>M.</option><option>Mme</option><option>Société</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <Field label="Nom / Raison sociale" id="nom" value={form.nom ?? ''} onChange={setStr('nom')} required placeholder="Dupont SAS" />
            </div>
          </CardContent>
        </Card>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="adresses">Adresses</TabsTrigger>
            <TabsTrigger value="banque">Banque</TabsTrigger>
            <TabsTrigger value="commercial">Commercial</TabsTrigger>
            <TabsTrigger value="options">Options</TabsTrigger>
            <TabsTrigger value="categories">Catégories</TabsTrigger>
            <TabsTrigger value="zones">Zones</TabsTrigger>
            <TabsTrigger value="grc">GRC / Fidélité</TabsTrigger>
            <TabsTrigger value="notes">Notes</TabsTrigger>
          </TabsList>

          {/* ─── Tab 1 : Adresses ─────────────────────────────────── */}
          <TabsContent value="adresses">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Adresse facturation */}
              <Card>
                <CardHeader><CardTitle className="text-base">Adresse de facturation</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <Field label="Adresse" id="adresse" value={form.adresse ?? ''} onChange={setStr('adresse')} />
                  <Field label="Complément" id="adresse_suite" value={form.adresse_suite ?? ''} onChange={setStr('adresse_suite')} />
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Code postal" id="code_postal" value={form.code_postal ?? ''} onChange={setStr('code_postal')} />
                    <Field label="Ville" id="ville" value={form.ville ?? ''} onChange={setStr('ville')} />
                  </div>
                  <Field label="Pays" id="pays" value={form.pays ?? 'FR'} onChange={setStr('pays')} />
                  <Field label="Contact facturation" id="contact_facturation" value={form.contact_facturation ?? ''} onChange={setStr('contact_facturation')} />
                </CardContent>
              </Card>

              {/* Adresse livraison */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">Adresse de livraison</CardTitle>
                    <label className="flex items-center gap-2 text-sm font-normal text-muted-foreground cursor-pointer">
                      <input type="checkbox" checked={form.meme_adresse_livraison ?? true}
                        onChange={e => set('meme_adresse_livraison')(e.target.checked as any)}
                        className="rounded" />
                      Identique à la facturation
                    </label>
                  </div>
                </CardHeader>
                {!form.meme_adresse_livraison && (
                  <CardContent className="space-y-3">
                    <Field label="Adresse" id="adresse_liv" value={form.adresse_liv ?? ''} onChange={setStr('adresse_liv')} />
                    <Field label="Complément" id="adresse_suite_liv" value={form.adresse_suite_liv ?? ''} onChange={setStr('adresse_suite_liv')} />
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Code postal" id="code_postal_liv" value={form.code_postal_liv ?? ''} onChange={setStr('code_postal_liv')} />
                      <Field label="Ville" id="ville_liv" value={form.ville_liv ?? ''} onChange={setStr('ville_liv')} />
                    </div>
                    <Field label="Pays" id="pays_liv" value={form.pays_liv ?? 'FR'} onChange={setStr('pays_liv')} />
                    <Field label="Contact livraison" id="contact_livraison" value={form.contact_livraison ?? ''} onChange={setStr('contact_livraison')} />
                  </CardContent>
                )}
                {form.meme_adresse_livraison && (
                  <CardContent>
                    <p className="text-sm text-muted-foreground italic">Même adresse que la facturation.</p>
                  </CardContent>
                )}
              </Card>
            </div>

            {/* Contacts */}
            <Card className="mt-4">
              <CardHeader><CardTitle className="text-base">Coordonnées</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <Field label="Email" id="email" type="email" value={form.email ?? ''} onChange={setStr('email')} placeholder="contact@client.fr" />
                <Field label="Portable" id="portable" value={form.portable ?? ''} onChange={setStr('portable')} placeholder="06 00 00 00 00" />
                <Field label="Téléphone" id="telephone" value={(form as any).telephone ?? ''} onChange={setStr('telephone' as any)} />
                <Field label="Télécopie" id="telecopie" value={form.telecopie ?? ''} onChange={setStr('telecopie')} />
                <Field label="Site internet" id="site_internet" value={form.site_internet ?? ''} onChange={setStr('site_internet')} />
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── Tab 2 : Banque ───────────────────────────────────── */}
          <TabsContent value="banque">
            <Card>
              <CardHeader><CardTitle className="text-base">Coordonnées bancaires & juridiques</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="SIRET" id="siret" value={form.siret ?? ''} onChange={setStr('siret')} placeholder="12345678901234" />
                <Field label="TVA intracommunautaire" id="tva_intracom" value={form.tva_intracommunautaire ?? ''} onChange={setStr('tva_intracommunautaire')} placeholder="FR12345678901" />
                <Field label="IBAN" id="iban" value={form.iban ?? ''} onChange={setStr('iban')} />
                <Field label="Registre du commerce" id="rc" value={form.registre_commerce ?? ''} onChange={setStr('registre_commerce')} />
                <Field label="N° accise" id="num_accise" value={form.num_accise ?? ''} onChange={setStr('num_accise')} placeholder="FR…" />
              </CardContent>
            </Card>

            <Card className="mt-4">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Interlocuteurs</CardTitle>
                  <Button type="button" variant="outline" size="sm"
                    onClick={() => set('interlocuteurs')([...(form.interlocuteurs ?? []), { nom: '', fonction: '', email: '', tel: '' }] as any)}>
                    <Plus className="h-3 w-3 mr-1" /> Ajouter
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {(form.interlocuteurs ?? []).length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">Aucun interlocuteur enregistré.</p>
                )}
                {(form.interlocuteurs ?? []).map((itl, i) => (
                  <div key={i} className="grid grid-cols-4 gap-2 items-end border rounded-lg p-3">
                    <div className="space-y-1.5">
                      <Label>Nom</Label>
                      <Input value={itl.nom} onChange={e => {
                        const updated = [...(form.interlocuteurs ?? [])];
                        updated[i] = { ...updated[i], nom: e.target.value };
                        set('interlocuteurs')(updated as any);
                      }} placeholder="Prénom Nom" />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Fonction</Label>
                      <Input value={itl.fonction} onChange={e => {
                        const updated = [...(form.interlocuteurs ?? [])];
                        updated[i] = { ...updated[i], fonction: e.target.value };
                        set('interlocuteurs')(updated as any);
                      }} placeholder="Commercial…" />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Email</Label>
                      <Input type="email" value={itl.email} onChange={e => {
                        const updated = [...(form.interlocuteurs ?? [])];
                        updated[i] = { ...updated[i], email: e.target.value };
                        set('interlocuteurs')(updated as any);
                      }} />
                    </div>
                    <div className="flex gap-2">
                      <div className="flex-1 space-y-1.5">
                        <Label>Tél.</Label>
                        <Input value={itl.tel} onChange={e => {
                          const updated = [...(form.interlocuteurs ?? [])];
                          updated[i] = { ...updated[i], tel: e.target.value };
                          set('interlocuteurs')(updated as any);
                        }} />
                      </div>
                      <Button type="button" variant="ghost" size="icon" className="mb-0 mt-auto text-destructive hover:text-destructive"
                        onClick={() => set('interlocuteurs')((form.interlocuteurs ?? []).filter((_, j) => j !== i) as any)}>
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
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Code famille" id="code_famille" value={form.code_famille ?? ''} onChange={setStr('code_famille')} />
                <Field label="Code tarif" id="code_tarif" value={form.code_tarif ?? ''} onChange={setStr('code_tarif')} />
                <Field label="Représentant" id="representant" value={form.representant ?? ''} onChange={setStr('representant')} />
                <div className="space-y-1.5">
                  <Label htmlFor="mode_reglement">Mode de règlement</Label>
                  <select id="mode_reglement" value={form.mode_reglement ?? ''} onChange={e => setStr('mode_reglement')(e.target.value)} className={SEL}>
                    <option value="">—</option>
                    <option>Comptant</option><option>30j net</option>
                    <option>30j fin de mois</option><option>45j fin de mois</option>
                    <option>60j net</option><option>Chèque</option>
                    <option>Virement</option><option>Prélèvement</option>
                  </select>
                </div>
                <Field label="Remise accordée (%)" id="remise" type="number" value={form.remise_accordee ?? 0}
                  onChange={setNum('remise_accordee')} />
                <Field label="Encours autorisé (€)" id="encours" type="number" value={form.encours_autorise ?? 0}
                  onChange={setNum('encours_autorise')} />
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── Tab 4 : Options ──────────────────────────────────── */}
          <TabsContent value="options">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader><CardTitle className="text-base">Paramètres de facturation</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {[
                    ['une_facture_par_bl', 'Une facture par bon de livraison'],
                    ['une_facture_par_livre', 'Une facture par livré'],
                    ['relance', 'Relancer ce client'],
                    ['gerer_en_allocation', 'Gérer en allocation'],
                  ].map(([key, label]) => (
                    <label key={key} className="flex items-center gap-3 cursor-pointer">
                      <input type="checkbox" checked={(form as any)[key] ?? false}
                        onChange={e => set(key as keyof FormData)(e.target.checked as any)}
                        className="rounded" />
                      <span className="text-sm">{label}</span>
                    </label>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-base">Observations</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {(['observation1', 'observation2', 'observation3'] as const).map((key, i) => (
                    <div key={key} className="space-y-1.5">
                      <Label>Observation {i + 1}</Label>
                      <Input value={(form as any)[key] ?? ''} onChange={e => set(key)(e.target.value as any)} />
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            <Card className="mt-4">
              <CardHeader><CardTitle className="text-base">Note interne</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="note">Note</Label>
                  <textarea id="note" rows={3} value={form.note ?? ''} onChange={e => setStr('note')(e.target.value)}
                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="alerte">Alerte (affichée en rouge)</Label>
                  <Input id="alerte" value={form.alerte ?? ''} onChange={e => setStr('alerte')(e.target.value)} />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── Tab 5 : Catégories ───────────────────────────────── */}
          <TabsContent value="categories">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Catégories client</CardTitle>
                  <Button type="button" variant="outline" size="sm"
                    onClick={() => set('categories')([...(form.categories ?? []), ''] as any)}>
                    <Plus className="h-3 w-3 mr-1" /> Ajouter
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                {(form.categories ?? []).length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-6">Aucune catégorie associée.</p>
                )}
                {(form.categories ?? []).map((cat, i) => (
                  <div key={i} className="flex gap-2">
                    <Input value={cat} onChange={e => {
                      const updated = [...(form.categories ?? [])];
                      updated[i] = e.target.value;
                      set('categories')(updated as any);
                    }} placeholder="Code catégorie" />
                    <Button type="button" variant="ghost" size="icon" className="text-destructive hover:text-destructive shrink-0"
                      onClick={() => set('categories')((form.categories ?? []).filter((_, j) => j !== i) as any)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── Tab 6 : Zones ────────────────────────────────────── */}
          <TabsContent value="zones">
            <Card>
              <CardHeader><CardTitle className="text-base">Zones de vente</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {ZONES.map((zone, i) => {
                  const key = `zone_${i + 1}`;
                  return (
                    <label key={key} className="flex items-center gap-2 p-3 border rounded-lg cursor-pointer hover:bg-muted/50">
                      <input type="checkbox" checked={((form.zones ?? {}) as any)[key] ?? false}
                        onChange={e => set('zones')({ ...(form.zones ?? {}), [key]: e.target.checked } as any)}
                        className="rounded" />
                      <span className="text-sm font-medium">{zone}</span>
                    </label>
                  );
                })}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── Tab 7 : GRC / Fidélité ───────────────────────────── */}
          <TabsContent value="grc">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader><CardTitle className="text-base">Fidélité</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Date démarrage" id="date_demarrage" type="date"
                      value={(form as any).date_demarrage ?? ''} onChange={setStr('date_demarrage' as any)} />
                    <Field label="Date anniversaire" id="date_anniversaire" type="date"
                      value={form.date_anniversaire ?? ''} onChange={setStr('date_anniversaire')} />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <Field label="CA fidélité (€)" id="fidelite_ca" type="number"
                      value={(form as any).fidelite_ca ?? 0} onChange={setNum('fidelite_ca' as any)} />
                    <Field label="Nb points" id="fidelite_points" type="number"
                      value={(form as any).fidelite_points ?? 0} onChange={setNum('fidelite_points' as any)} />
                    <Field label="Nb passages" id="fidelite_passages" type="number"
                      value={(form as any).fidelite_passages ?? 0} onChange={setNum('fidelite_passages' as any)} />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-base">GRC</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {[
                    ['prospect', 'Prospect'],
                    ['demarchage_mail', 'Démarchage par e-mail'],
                    ['demarchage_sms', 'Démarchage par SMS'],
                  ].map(([key, label]) => (
                    <label key={key} className="flex items-center gap-3 cursor-pointer">
                      <input type="checkbox" checked={(form as any)[key] ?? false}
                        onChange={e => set(key as keyof FormData)(e.target.checked as any)}
                        className="rounded" />
                      <span className="text-sm">{label}</span>
                    </label>
                  ))}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ─── Tab 8 : Notes ────────────────────────────────────── */}
          <TabsContent value="notes">
            <Card>
              <CardHeader><CardTitle className="text-base">Notes libres</CardTitle></CardHeader>
              <CardContent>
                <textarea rows={8} value={(form as any).note_libre ?? ''} onChange={e => set('note_libre' as any)(e.target.value as any)}
                  placeholder="Saisir ici toutes les notes concernant ce client…"
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none" />
              </CardContent>
            </Card>

            <Card className="mt-4">
              <CardHeader><CardTitle className="text-base">Documents joints</CardTitle></CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground text-center py-6">
                  La gestion des documents joints est disponible en mode édition après enregistrement.
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </form>
    </div>
  );
}
