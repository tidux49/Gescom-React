import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Save, Search, User, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Client { id: string; nom: string; mode_reglement?: string; ville?: string; }
interface Ligne {
  reference: string; designation: string; quantite: string;
  unite: string; prix_unitaire_ht: string; remise_pct: string; taux_tva: number;
}

const SEL = 'w-full h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring';
const emptyLigne = (): Ligne => ({
  reference: '', designation: '', quantite: '1',
  unite: 'U', prix_unitaire_ht: '0', remise_pct: '0', taux_tva: 20,
});

function calcLigne(l: Ligne) {
  const ht = (parseFloat(l.quantite) || 0) * (parseFloat(l.prix_unitaire_ht) || 0)
    * (1 - (parseFloat(l.remise_pct) || 0) / 100);
  return { ht, ttc: ht * (1 + l.taux_tva / 100) };
}

// ─── Composant ───────────────────────────────────────────────────────────────

export default function DevisForm() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEdit = !!id;

  // ─ Tab
  const [activeTab, setActiveTab] = useState('entete');

  // ─ En-tête
  const [form, setForm] = useState({
    client_id: '', client_nom: '', objet: '',
    date_devis: new Date().toISOString().split('T')[0],
    date_validite: '', mode_reglement: '', representant: '', vendeur: '', note: '',
  });

  // ─ Client search
  const [clientQ, setClientQ] = useState('');
  const [clientResults, setClientResults] = useState<Client[]>([]);
  const clientTimer = useRef<ReturnType<typeof setTimeout>>();

  // ─ Tab Entête — adresse livraison
  const [memeAdresseLiv, setMemeAdresseLiv] = useState(true);
  const [adrLivNom, setAdrLivNom] = useState('');
  const [adrLiv, setAdrLiv] = useState('');
  const [cpLiv, setCpLiv] = useState('');
  const [villeLiv, setVilleLiv] = useState('');
  const [paysLiv, setPaysLiv] = useState('FR');

  // ─ Lignes
  const [lignes, setLignes] = useState<Ligne[]>([emptyLigne()]);

  // ─ Zones
  const [zones, setZones] = useState<Record<string, boolean>>({});

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(isEdit);

  // ─────────────────────────────────────────────────────────────────────────
  // Chargement devis existant
  // ─────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isEdit) return;
    fetch(`/api/devis/${id}`).then(r => r.json()).then(data => {
      setForm({
        client_id: data.client_id, client_nom: data.client_nom,
        objet: data.objet || '', date_devis: data.date_devis || '',
        date_validite: data.date_validite || '', mode_reglement: data.mode_reglement || '',
        representant: data.representant || '', vendeur: data.vendeur || '',
        note: data.note || '',
      });
      setClientQ(data.client_nom);
      setMemeAdresseLiv(data.meme_adresse_livraison ?? true);
      setAdrLivNom(data.adr_liv_nom || '');
      setAdrLiv(data.adr_liv || '');
      setCpLiv(data.cp_liv || '');
      setVilleLiv(data.ville_liv || '');
      setPaysLiv(data.pays_liv || 'FR');
      setZones(data.zones || {});
      setLignes((data.lignes?.length ? data.lignes : [emptyLigne()]).map((l: any) => ({
        reference: l.reference || '', designation: l.designation || '',
        quantite: String(l.quantite || 1), unite: l.unite || 'U',
        prix_unitaire_ht: String(l.prix_unitaire_ht || 0),
        remise_pct: String(l.remise_pct || 0), taux_tva: l.taux_tva ?? 20,
      })));
      setLoading(false);
    });
  }, [id, isEdit]);

  // ─ Recherche client avec debounce
  useEffect(() => {
    clearTimeout(clientTimer.current);
    if (clientQ.length < 2) { setClientResults([]); return; }
    clientTimer.current = setTimeout(async () => {
      const res = await fetch(`/api/clients?q=${encodeURIComponent(clientQ)}&limit=8`);
      const data = await res.json();
      setClientResults(data.items ?? []);
    }, 250);
  }, [clientQ]);

  // ─────────────────────────────────────────────────────────────────────────
  // Handlers
  // ─────────────────────────────────────────────────────────────────────────

  const setF = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const selectClient = (c: Client) => {
    setForm(f => ({
      ...f, client_id: c.id, client_nom: c.nom,
      mode_reglement: c.mode_reglement || f.mode_reglement,
    }));
    setClientQ(c.nom); setClientResults([]);
  };

  const updateLigne = (i: number, k: keyof Ligne, v: any) =>
    setLignes(ls => ls.map((l, idx) => idx === i ? { ...l, [k]: v } : l));

  const lignesRemplies = lignes.filter(l => l.designation.trim()).length;
  const totalHT  = lignes.reduce((s, l) => s + calcLigne(l).ht, 0);
  const totalTTC = lignes.reduce((s, l) => s + calcLigne(l).ttc, 0);
  const totalTVA = totalTTC - totalHT;
  const fmt = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2 });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.client_id) { setError('Sélectionnez un client'); return; }
    if (!lignes.some(l => l.designation.trim())) {
      setActiveTab('lignes'); setError('Ajoutez au moins une ligne'); return;
    }
    setSaving(true); setError('');
    try {
      const payload = {
        ...form,
        date_validite: form.date_validite || null,
        meme_adresse_livraison: memeAdresseLiv,
        adr_liv_nom: adrLivNom, adr_liv: adrLiv, cp_liv: cpLiv,
        ville_liv: villeLiv, pays_liv: paysLiv,
        zones,
        lignes: lignes.filter(l => l.designation.trim()).map(l => ({
          ...l,
          quantite:         parseFloat(l.quantite) || 1,
          prix_unitaire_ht: parseFloat(l.prix_unitaire_ht) || 0,
          remise_pct:       parseFloat(l.remise_pct) || 0,
        })),
      };
      const url    = isEdit ? `/api/devis/${id}` : '/api/devis';
      const method = isEdit ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.detail ?? 'Erreur serveur'); }
      const created = await res.json();
      navigate(`/devis/${created.id}`);
    } catch (e: any) { setError(e.message); }
    finally { setSaving(false); }
  };

  if (loading) return (
    <div className="py-16 text-center text-muted-foreground text-sm animate-fade-in">Chargement…</div>
  );

  // ─────────────────────────────────────────────────────────────────────────
  // Rendu
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <form id="dv-form" onSubmit={handleSubmit} className="container mx-auto max-w-5xl px-6 py-6 animate-fade-in">

      {/* ─── Bandeau sticky ───────────────────────────────────────── */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b border-border pb-4 mb-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button type="button" variant="ghost" size="icon"
              onClick={() => navigate(isEdit ? `/devis/${id}` : '/devis')}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-xl font-bold flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" />
                {isEdit ? 'Modifier le devis' : 'Nouveau devis'}
              </h1>
              <p className="text-xs text-muted-foreground">Proposition commerciale</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm"
              onClick={() => navigate(isEdit ? `/devis/${id}` : '/devis')}>Annuler</Button>
            <Button type="submit" size="sm" disabled={saving} form="dv-form">
              <Save className="h-4 w-4 mr-1" />
              {saving ? 'Enregistrement…' : isEdit ? 'Enregistrer' : 'Créer le devis'}
            </Button>
          </div>
        </div>
        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        )}
      </div>

      {/* ─── En-tête : Client + Objet ─────────────────────────── */}
      <Card className="mb-6">
        <CardHeader><CardTitle className="text-base">Client & identification</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {/* Client */}
          <div className="space-y-1.5">
            <Label>Client *</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Rechercher un client par nom…" className="pl-9"
                value={clientQ}
                onChange={e => { setClientQ(e.target.value); setF('client_id', ''); setF('client_nom', ''); }} />
              {clientResults.length > 0 && (
                <div className="absolute z-30 w-full bg-background border rounded-md shadow-lg mt-1 max-h-52 overflow-y-auto">
                  {clientResults.map(c => (
                    <button key={c.id} type="button"
                      className="w-full text-left px-4 py-2.5 text-sm hover:bg-muted/60 flex items-center gap-2"
                      onClick={() => selectClient(c)}>
                      <User className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="font-medium">{c.nom}</span>
                      {c.ville && <span className="text-muted-foreground text-xs">{c.ville}</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {form.client_id && (
              <p className="text-xs text-green-700 font-medium">✓ {form.client_nom} sélectionné</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="dv-objet">Objet du devis</Label>
            <Input id="dv-objet" placeholder="Ex : Fourniture de vins Millésime 2023…"
              value={form.objet} onChange={e => setF('objet', e.target.value)} />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="dv-date">Date devis *</Label>
              <Input id="dv-date" type="date" required value={form.date_devis}
                onChange={e => setF('date_devis', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dv-valid">Date validité</Label>
              <Input id="dv-valid" type="date" value={form.date_validite}
                onChange={e => setF('date_validite', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dv-reg">Mode de règlement</Label>
              <Input id="dv-reg" placeholder="Virement 30j…" value={form.mode_reglement}
                onChange={e => setF('mode_reglement', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dv-vendeur">Commercial</Label>
              <Input id="dv-vendeur" placeholder="Prénom Nom" value={form.vendeur}
                onChange={e => setF('vendeur', e.target.value)} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ─── Onglets ─────────────────────────────────────────────── */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full">
          <TabsTrigger value="entete">Entête & Livraison</TabsTrigger>
          <TabsTrigger value="lignes">
            Lignes
            {lignesRemplies > 0 && (
              <Badge variant="secondary" className="ml-1.5 text-xs">{lignesRemplies}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="zones">Zones</TabsTrigger>
        </TabsList>

        {/* ─── Tab 1 : Entête & Livraison ───────────────────────── */}
        <TabsContent value="entete">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

            {/* Adresse de livraison */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Adresse de livraison</CardTitle>
                  <label className="flex items-center gap-2 text-sm font-normal text-muted-foreground cursor-pointer">
                    <input type="checkbox" className="rounded"
                      checked={memeAdresseLiv} onChange={e => setMemeAdresseLiv(e.target.checked)} />
                    Identique client
                  </label>
                </div>
              </CardHeader>
              {!memeAdresseLiv ? (
                <CardContent className="space-y-3">
                  <div className="space-y-1.5"><Label htmlFor="dv-adr-nom">Nom destinataire</Label>
                    <Input id="dv-adr-nom" value={adrLivNom} onChange={e => setAdrLivNom(e.target.value)} /></div>
                  <div className="space-y-1.5"><Label htmlFor="dv-adr">Adresse</Label>
                    <Input id="dv-adr" value={adrLiv} onChange={e => setAdrLiv(e.target.value)} /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5"><Label htmlFor="dv-cp">Code postal</Label>
                      <Input id="dv-cp" value={cpLiv} onChange={e => setCpLiv(e.target.value)} /></div>
                    <div className="space-y-1.5"><Label htmlFor="dv-ville">Ville</Label>
                      <Input id="dv-ville" value={villeLiv} onChange={e => setVilleLiv(e.target.value)} /></div>
                  </div>
                  <div className="space-y-1.5"><Label htmlFor="dv-pays">Pays</Label>
                    <Input id="dv-pays" value={paysLiv} onChange={e => setPaysLiv(e.target.value)} /></div>
                </CardContent>
              ) : (
                <CardContent>
                  <p className="text-sm text-muted-foreground italic">Livraison à l'adresse du client.</p>
                </CardContent>
              )}
            </Card>

            {/* Conditions & représentant */}
            <Card>
              <CardHeader><CardTitle className="text-base">Conditions commerciales</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="dv-rep">Représentant</Label>
                  <Input id="dv-rep" placeholder="Nom du représentant" value={form.representant}
                    onChange={e => setF('representant', e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dv-note">Note interne</Label>
                  <textarea id="dv-note" rows={4} value={form.note}
                    onChange={e => setF('note', e.target.value)}
                    placeholder="Notes confidentielles, remarques équipe…"
                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none" />
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ─── Tab 2 : Lignes ───────────────────────────────────── */}
        <TabsContent value="lignes">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Lignes du devis</CardTitle>
                <Button type="button" variant="outline" size="sm"
                  onClick={() => setLignes(ls => [...ls, emptyLigne()])}>
                  <Plus className="h-4 w-4 mr-1" /> Ajouter une ligne
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {lignes.map((l, i) => (
                <div key={i} className="rounded-lg border bg-muted/20 p-4 space-y-3">
                  <div className="flex items-start gap-2">
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <Label className="text-xs">Désignation *</Label>
                      <Input value={l.designation}
                        onChange={e => updateLigne(i, 'designation', e.target.value)}
                        placeholder="Description de la prestation ou du produit…"
                        className="text-sm" />
                    </div>
                    <div className="w-20 space-y-1.5 shrink-0">
                      <Label className="text-xs">Réf.</Label>
                      <Input value={l.reference} onChange={e => updateLigne(i, 'reference', e.target.value)}
                        placeholder="REF" className="text-sm font-mono" />
                    </div>
                    {lignes.length > 1 && (
                      <Button type="button" variant="ghost" size="icon"
                        className="mt-6 shrink-0 text-destructive hover:text-destructive"
                        onClick={() => setLignes(ls => ls.filter((_, idx) => idx !== i))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Quantité *</Label>
                      <Input type="number" step="0.01" min="0.001" value={l.quantite}
                        onChange={e => updateLigne(i, 'quantite', e.target.value)} className="text-sm" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Unité</Label>
                      <Input value={l.unite} onChange={e => updateLigne(i, 'unite', e.target.value)}
                        className="text-sm" placeholder="U" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">PU HT (€) *</Label>
                      <Input type="number" step="0.0001" min="0" value={l.prix_unitaire_ht}
                        onChange={e => updateLigne(i, 'prix_unitaire_ht', e.target.value)} className="text-sm" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Remise (%)</Label>
                      <Input type="number" step="0.01" min="0" max="100" value={l.remise_pct}
                        onChange={e => updateLigne(i, 'remise_pct', e.target.value)} className="text-sm" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">TVA (%)</Label>
                      <select value={l.taux_tva}
                        onChange={e => updateLigne(i, 'taux_tva', parseFloat(e.target.value))}
                        className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm">
                        {[0, 5.5, 10, 20].map(t => <option key={t} value={t}>{t}%</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="text-right text-xs text-muted-foreground">
                    HT : <span className="font-mono font-medium text-foreground">{fmt(calcLigne(l).ht)} €</span>
                    &nbsp;·&nbsp;
                    TTC : <span className="font-mono font-semibold text-primary">{fmt(calcLigne(l).ttc)} €</span>
                  </div>
                </div>
              ))}

              {/* Récap totaux */}
              <div className="rounded-lg bg-muted/40 px-5 py-4 mt-2 space-y-2 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Total HT</span><span className="font-mono">{fmt(totalHT)} €</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>TVA</span><span className="font-mono">{fmt(totalTVA)} €</span>
                </div>
                <div className="flex justify-between font-bold text-base border-t pt-2">
                  <span>Total TTC</span>
                  <span className="font-mono text-primary">{fmt(totalTTC)} €</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── Tab 3 : Zones ────────────────────────────────────── */}
        <TabsContent value="zones">
          <Card>
            <CardHeader><CardTitle className="text-base">Zones de livraison</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {Array.from({ length: 10 }, (_, i) => i + 1).map(n => (
                  <label key={n} className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" className="rounded"
                      checked={!!zones[`zone${n}`]}
                      onChange={e => setZones(z => ({ ...z, [`zone${n}`]: e.target.checked }))} />
                    Zone {n}
                  </label>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </form>
  );
}
