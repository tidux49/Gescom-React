import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { ArrowLeft, Truck, Plus, Trash2, AlertCircle, Search, User } from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Client { id: string; nom: string; ville?: string; }
interface Commande {
  id: string; reference: string; client_id: string; client_nom: string;
  date_livraison_prevue?: string; transporteur?: string;
  lignes: LigneCmd[];
}
interface LigneCmd {
  article_id?: string; reference?: string; designation: string;
  quantite: number; prix_unitaire_ht: number; remise_pct: number; taux_tva: number; unite?: string;
}
interface Ligne {
  article_id: string; reference: string; designation: string;
  quantite: number; quantite_commandee: number;
  prix_unitaire_ht: number; remise_pct: number; taux_tva: number; unite: string;
}

const SEL = 'w-full h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring';
const emptyLigne = (): Ligne => ({
  article_id: '', reference: '', designation: '',
  quantite: 1, quantite_commandee: 0,
  prix_unitaire_ht: 0, remise_pct: 0, taux_tva: 20, unite: 'U',
});

// ─── Composant ───────────────────────────────────────────────────────────────

export default function BLForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const commandeId = searchParams.get('commande_id');

  // ─ Tab & état global
  const [activeTab, setActiveTab] = useState('adresses');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // ─ Client
  const [clientQ, setClientQ] = useState('');
  const [clientResults, setClientResults] = useState<Client[]>([]);
  const [clientId, setClientId] = useState('');
  const [clientNom, setClientNom] = useState('');
  const clientTimer = useRef<ReturnType<typeof setTimeout>>();

  // ─ En-tête
  const [commandeRef, setCommandeRef] = useState('');
  const [commandeLinkedId, setCommandeLinkedId] = useState('');
  const [commandes, setCommandes] = useState<Commande[]>([]);
  const [dateBL, setDateBL] = useState(new Date().toISOString().slice(0, 10));
  const [dateLivraison, setDateLivraison] = useState('');

  // ─ Tab Adresses
  const [memeAdresseLiv, setMemeAdresseLiv] = useState(true);
  const [adrLivNom, setAdrLivNom] = useState('');
  const [adrLiv, setAdrLiv] = useState('');
  const [adrLivSuite, setAdrLivSuite] = useState('');
  const [cpLiv, setCpLiv] = useState('');
  const [villeLiv, setVilleLiv] = useState('');
  const [paysLiv, setPaysLiv] = useState('FR');
  // Transport / logistique
  const [transporteur, setTransporteur] = useState('');
  const [nbColis, setNbColis] = useState(0);
  const [poids, setPoids] = useState(0);
  const [nomChauffeur, setNomChauffeur] = useState('');
  const [immat1, setImmat1] = useState('');
  const [immat2, setImmat2] = useState('');
  const [note, setNote] = useState('');

  // ─ Tab Lignes
  const [lignes, setLignes] = useState<Ligne[]>([emptyLigne()]);

  // ─ Tab Zones
  const [zones, setZones] = useState<Record<string, boolean>>({});

  // ─────────────────────────────────────────────────────────────────────────
  // Chargement initial (depuis commande_id passé en query param)
  // ─────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!commandeId) return;
    // Création directe depuis une commande → charger les données
    fetch(`/api/commandes/${commandeId}`)
      .then(r => r.json())
      .then((cmd: Commande) => {
        setClientId(cmd.client_id);
        setClientNom(cmd.client_nom);
        setClientQ(cmd.client_nom);
        setCommandeLinkedId(cmd.id);
        setCommandeRef(cmd.reference);
        setTransporteur(cmd.transporteur || '');
        if (cmd.date_livraison_prevue) setDateLivraison(cmd.date_livraison_prevue);
        setLignes(cmd.lignes.map(l => ({
          article_id: l.article_id || '',
          reference: l.reference || '',
          designation: l.designation,
          quantite: l.quantite,
          quantite_commandee: l.quantite,
          prix_unitaire_ht: l.prix_unitaire_ht,
          remise_pct: l.remise_pct,
          taux_tva: l.taux_tva,
          unite: l.unite || 'U',
        })));
      })
      .catch(() => setError('Commande introuvable'));
  }, [commandeId]);

  // ─ Recherche client avec debounce
  useEffect(() => {
    clearTimeout(clientTimer.current);
    if (clientQ.length < 2) { setClientResults([]); return; }
    clientTimer.current = setTimeout(() => {
      fetch(`/api/clients?q=${encodeURIComponent(clientQ)}&limit=8`)
        .then(r => r.json()).then(d => setClientResults(d.items ?? []));
    }, 250);
  }, [clientQ]);

  // ─ Commandes du client sélectionné
  useEffect(() => {
    if (!clientId) { setCommandes([]); return; }
    fetch(`/api/commandes?client_id=${clientId}&statut=confirmee&limit=50`)
      .then(r => r.json()).then(d => setCommandes(d.items || []));
  }, [clientId]);

  // ─────────────────────────────────────────────────────────────────────────
  // Handlers
  // ─────────────────────────────────────────────────────────────────────────

  const selectClient = (c: Client) => {
    setClientId(c.id); setClientNom(c.nom); setClientQ(c.nom); setClientResults([]);
  };

  const selectCommande = (cmdId: string) => {
    const cmd = commandes.find(c => c.id === cmdId);
    setCommandeLinkedId(cmdId);
    setCommandeRef(cmd?.reference || '');
    if (cmd) {
      setTransporteur(cmd.transporteur || '');
      if (cmd.date_livraison_prevue) setDateLivraison(cmd.date_livraison_prevue);
      setLignes(cmd.lignes.map(l => ({
        article_id: l.article_id || '', reference: l.reference || '',
        designation: l.designation, quantite: l.quantite,
        quantite_commandee: l.quantite,
        prix_unitaire_ht: l.prix_unitaire_ht, remise_pct: l.remise_pct,
        taux_tva: l.taux_tva, unite: l.unite || 'U',
      })));
    }
  };

  const updateLigne = (i: number, patch: Partial<Ligne>) =>
    setLignes(ls => ls.map((l, idx) => idx === i ? { ...l, ...patch } : l));

  const lignesRemplies = lignes.filter(l => l.designation.trim()).length;
  const totalHT = lignes.reduce((s, l) =>
    s + l.quantite * l.prix_unitaire_ht * (1 - l.remise_pct / 100), 0);
  const totalTTC = lignes.reduce((s, l) => {
    const ht = l.quantite * l.prix_unitaire_ht * (1 - l.remise_pct / 100);
    return s + ht * (1 + l.taux_tva / 100);
  }, 0);
  const fmt = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2 });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId) { setError('Sélectionnez un client'); return; }
    if (!lignesRemplies) { setActiveTab('lignes'); setError('Ajoutez au moins une ligne'); return; }
    setSaving(true); setError('');
    try {
      const payload = {
        client_id: clientId, client_nom: clientNom,
        commande_id: commandeLinkedId || null,
        date_bl: dateBL, date_livraison: dateLivraison || null,
        meme_adresse_livraison: memeAdresseLiv,
        adr_liv_nom: adrLivNom, adr_liv: adrLiv, adr_liv_suite: adrLivSuite,
        cp_liv: cpLiv, ville_liv: villeLiv, pays_liv: paysLiv,
        transporteur, nb_colis: Number(nbColis), poids_total: Number(poids),
        nom_chauffeur: nomChauffeur, immatriculation1: immat1, immatriculation2: immat2,
        zones, note, statut: 'brouillon',
        lignes: lignes.filter(l => l.designation.trim()),
      };
      const res = await fetch('/api/bons-livraison', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.detail ?? 'Erreur serveur'); }
      const bl = await res.json();
      navigate(`/bons-livraison/${bl.id}`);
    } catch (e: any) { setError(e.message); }
    finally { setSaving(false); }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Rendu
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <form id="bl-form" onSubmit={handleSubmit} className="container mx-auto max-w-5xl px-6 py-6 animate-fade-in">

      {/* ─── Bandeau sticky ───────────────────────────────────────── */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b border-border pb-4 mb-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button type="button" variant="ghost" size="icon"
              onClick={() => navigate('/bons-livraison')}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-xl font-bold flex items-center gap-2">
                <Truck className="h-5 w-5 text-primary" />
                Nouveau bon de livraison
              </h1>
              {commandeRef && (
                <p className="text-xs text-muted-foreground">Depuis commande : {commandeRef}</p>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm"
              onClick={() => navigate('/bons-livraison')}>Annuler</Button>
            <Button type="submit" size="sm" disabled={saving} form="bl-form">
              <Truck className="h-4 w-4 mr-1" />
              {saving ? 'Enregistrement…' : 'Créer le BL'}
            </Button>
          </div>
        </div>
        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />{error}
          </div>
        )}
      </div>

      {/* ─── En-tête : Client + Commande + Dates ─────────────────── */}
      <Card className="mb-6">
        <CardHeader><CardTitle className="text-base">En-tête</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {/* Sélection client */}
          <div className="space-y-1.5">
            <Label>Client *</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Rechercher un client par nom…" className="pl-9"
                value={clientQ}
                onChange={e => { setClientQ(e.target.value); setClientId(''); setClientNom(''); }} />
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
            {clientId && (
              <p className="text-xs text-green-700 font-medium">✓ {clientNom} sélectionné</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Commande d'origine */}
            <div className="space-y-1.5">
              <Label htmlFor="bl-cmd">Commande d'origine</Label>
              <select id="bl-cmd" value={commandeLinkedId} onChange={e => selectCommande(e.target.value)} className={SEL}>
                <option value="">— Aucune —</option>
                {commandes.map(c => <option key={c.id} value={c.id}>{c.reference}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bl-date">Date BL *</Label>
              <Input id="bl-date" type="date" required value={dateBL} onChange={e => setDateBL(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bl-date-liv">Date livraison prévue</Label>
              <Input id="bl-date-liv" type="date" value={dateLivraison} onChange={e => setDateLivraison(e.target.value)} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ─── Onglets ─────────────────────────────────────────────── */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full">
          <TabsTrigger value="adresses">Adresses</TabsTrigger>
          <TabsTrigger value="lignes">
            Lignes
            {lignesRemplies > 0 && (
              <Badge variant="secondary" className="ml-1.5 text-xs">{lignesRemplies}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="zones">Zones</TabsTrigger>
        </TabsList>

        {/* ─── Tab 1 : Adresses ─────────────────────────────────── */}
        <TabsContent value="adresses">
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
                  <div className="space-y-1.5"><Label htmlFor="bl-adr-nom">Nom destinataire</Label>
                    <Input id="bl-adr-nom" value={adrLivNom} onChange={e => setAdrLivNom(e.target.value)} /></div>
                  <div className="space-y-1.5"><Label htmlFor="bl-adr">Adresse</Label>
                    <Input id="bl-adr" value={adrLiv} onChange={e => setAdrLiv(e.target.value)} /></div>
                  <div className="space-y-1.5"><Label htmlFor="bl-adr-suite">Complément</Label>
                    <Input id="bl-adr-suite" value={adrLivSuite} onChange={e => setAdrLivSuite(e.target.value)} /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5"><Label htmlFor="bl-cp">Code postal</Label>
                      <Input id="bl-cp" value={cpLiv} onChange={e => setCpLiv(e.target.value)} /></div>
                    <div className="space-y-1.5"><Label htmlFor="bl-ville">Ville</Label>
                      <Input id="bl-ville" value={villeLiv} onChange={e => setVilleLiv(e.target.value)} /></div>
                  </div>
                  <div className="space-y-1.5"><Label htmlFor="bl-pays">Pays</Label>
                    <Input id="bl-pays" value={paysLiv} onChange={e => setPaysLiv(e.target.value)} /></div>
                </CardContent>
              ) : (
                <CardContent>
                  <p className="text-sm text-muted-foreground italic">Livraison à l'adresse du client.</p>
                </CardContent>
              )}
            </Card>

            {/* Transport & logistique */}
            <div className="space-y-4">
              <Card>
                <CardHeader><CardTitle className="text-base">Transport & logistique</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-1.5"><Label htmlFor="bl-transport">Transporteur</Label>
                    <Input id="bl-transport" value={transporteur} onChange={e => setTransporteur(e.target.value)}
                      placeholder="Nom du transporteur" /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5"><Label htmlFor="bl-colis">Nombre de colis</Label>
                      <Input id="bl-colis" type="number" min={0} value={nbColis}
                        onChange={e => setNbColis(Number(e.target.value))} /></div>
                    <div className="space-y-1.5"><Label htmlFor="bl-poids">Poids total (kg)</Label>
                      <Input id="bl-poids" type="number" min={0} step="0.01" value={poids}
                        onChange={e => setPoids(Number(e.target.value))} /></div>
                  </div>
                  <div className="space-y-1.5"><Label htmlFor="bl-chauffeur">Chauffeur</Label>
                    <Input id="bl-chauffeur" value={nomChauffeur} onChange={e => setNomChauffeur(e.target.value)}
                      placeholder="Prénom Nom" /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5"><Label htmlFor="bl-immat1">Immatriculation 1</Label>
                      <Input id="bl-immat1" value={immat1} onChange={e => setImmat1(e.target.value)}
                        placeholder="AA-000-AA" /></div>
                    <div className="space-y-1.5"><Label htmlFor="bl-immat2">Immatriculation 2</Label>
                      <Input id="bl-immat2" value={immat2} onChange={e => setImmat2(e.target.value)}
                        placeholder="Remorque…" /></div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-base">Note</CardTitle></CardHeader>
                <CardContent>
                  <textarea rows={3} value={note} onChange={e => setNote(e.target.value)}
                    placeholder="Instructions particulières de livraison…"
                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none" />
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* ─── Tab 2 : Lignes ───────────────────────────────────── */}
        <TabsContent value="lignes">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Lignes du bon de livraison</CardTitle>
                <Button type="button" variant="outline" size="sm"
                  onClick={() => setLignes(ls => [...ls, emptyLigne()])}>
                  <Plus className="h-3 w-3 mr-1" /> Ajouter une ligne
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {/* En-tête colonnes */}
              <div className="hidden sm:grid grid-cols-12 gap-2 px-1 pb-1 text-xs text-muted-foreground font-medium">
                <div className="col-span-1">Réf.</div>
                <div className="col-span-3">Désignation</div>
                <div className="col-span-1 text-right">Qté cmd</div>
                <div className="col-span-1 text-right">Qté liv</div>
                <div className="col-span-1">Unité</div>
                <div className="col-span-2 text-right">PU HT</div>
                <div className="col-span-1 text-right">Rem%</div>
                <div className="col-span-1 text-right">TVA%</div>
                <div className="col-span-1"></div>
              </div>

              {lignes.map((lg, i) => (
                <div key={i} className="grid grid-cols-12 gap-1.5 items-center border rounded-lg p-2 bg-muted/10">
                  <Input className="col-span-1 h-8 text-xs" placeholder="REF"
                    value={lg.reference} onChange={e => updateLigne(i, { reference: e.target.value })} />
                  <Input className="col-span-3 h-8 text-xs" placeholder="Désignation *"
                    required={i === 0} value={lg.designation}
                    onChange={e => updateLigne(i, { designation: e.target.value })} />
                  <Input className="col-span-1 h-8 text-xs text-right" type="number" min={0}
                    step="0.001" readOnly value={lg.quantite_commandee}
                    title="Qté commandée" />
                  <Input className="col-span-1 h-8 text-xs text-right" type="number" min={0}
                    step="0.001" value={lg.quantite}
                    onChange={e => updateLigne(i, { quantite: parseFloat(e.target.value) || 0 })} />
                  <Input className="col-span-1 h-8 text-xs" placeholder="U"
                    value={lg.unite} onChange={e => updateLigne(i, { unite: e.target.value })} />
                  <Input className="col-span-2 h-8 text-xs text-right" type="number" min={0}
                    step="0.0001" value={lg.prix_unitaire_ht}
                    onChange={e => updateLigne(i, { prix_unitaire_ht: parseFloat(e.target.value) || 0 })} />
                  <Input className="col-span-1 h-8 text-xs text-right" type="number" min={0}
                    max={100} value={lg.remise_pct}
                    onChange={e => updateLigne(i, { remise_pct: parseFloat(e.target.value) || 0 })} />
                  <Input className="col-span-1 h-8 text-xs text-right" type="number" min={0}
                    value={lg.taux_tva}
                    onChange={e => updateLigne(i, { taux_tva: parseFloat(e.target.value) || 0 })} />
                  <div className="col-span-1 flex justify-center">
                    <Button type="button" variant="ghost" size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => setLignes(ls => ls.filter((_, idx) => idx !== i))}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}

              {/* Totaux */}
              <div className="mt-4 rounded-lg bg-muted/40 px-5 py-4 space-y-2 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Total HT</span>
                  <span className="font-mono">{fmt(totalHT)} €</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>TVA</span>
                  <span className="font-mono">{fmt(totalTTC - totalHT)} €</span>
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
                    <input type="checkbox"
                      className="rounded"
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
