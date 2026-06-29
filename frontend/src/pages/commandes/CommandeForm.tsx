import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Save, Loader2, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api, type LigneCommande, type Client } from '@/lib/api';

const EMPTY_LIGNE: LigneCommande = {
  reference: '',
  designation: '',
  quantite: 1,
  prix_unitaire_ht: 0,
  remise_pct: 0,
  taux_tva: 20,
  unite: '',
};

function calcLigne(lg: LigneCommande) {
  const ht = lg.quantite * lg.prix_unitaire_ht * (1 - (lg.remise_pct ?? 0) / 100);
  const tva = ht * (lg.taux_tva ?? 20) / 100;
  return { ht, tva, ttc: ht + tva };
}

export default function CommandeForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const prefillClientId = searchParams.get('client_id') ?? '';
  const prefillClientNom = searchParams.get('client_nom') ?? '';

  const [clientSearch, setClientSearch] = useState(prefillClientNom);
  const [clientResults, setClientResults] = useState<Client[]>([]);
  const [selectedClient, setSelectedClient] = useState<{ id: string; nom: string } | null>(
    prefillClientId ? { id: prefillClientId, nom: prefillClientNom } : null,
  );
  const [showClientSearch, setShowClientSearch] = useState(!prefillClientId);

  const [statut, setStatut] = useState('brouillon');
  const [dateCommande, setDateCommande] = useState(new Date().toISOString().split('T')[0]);
  const [dateLivraison, setDateLivraison] = useState('');
  const [modeReglement, setModeReglement] = useState('');
  const [transporteur, setTransporteur] = useState('');
  const [note, setNote] = useState('');
  const [lignes, setLignes] = useState<LigneCommande[]>([{ ...EMPTY_LIGNE }]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Recherche client (debounce)
  useEffect(() => {
    if (!showClientSearch || clientSearch.length < 2) { setClientResults([]); return; }
    const t = setTimeout(() => {
      api.clients.list(clientSearch, 0, 8).then(r => setClientResults(r.items));
    }, 300);
    return () => clearTimeout(t);
  }, [clientSearch, showClientSearch]);

  const updateLigne = (i: number, patch: Partial<LigneCommande>) =>
    setLignes(prev => prev.map((lg, idx) => idx === i ? { ...lg, ...patch } : lg));

  const removeLigne = (i: number) =>
    setLignes(prev => prev.filter((_, idx) => idx !== i));

  const totaux = lignes.reduce(
    (acc, lg) => {
      const { ht, tva, ttc } = calcLigne(lg);
      return { ht: acc.ht + ht, tva: acc.tva + tva, ttc: acc.ttc + ttc };
    },
    { ht: 0, tva: 0, ttc: 0 },
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) { setError('Veuillez sélectionner un client.'); return; }
    if (lignes.every(lg => !lg.designation)) { setError('Ajoutez au moins une ligne.'); return; }
    setSaving(true);
    setError(null);
    try {
      const validLignes = lignes.filter(lg => lg.designation);
      const created = await api.commandes.create({
        client_id: selectedClient.id,
        client_nom: selectedClient.nom,
        statut: statut as Commande['statut'],
        date_commande: dateCommande,
        date_livraison_prevue: dateLivraison || null,
        lignes: validLignes,
        mode_reglement: modeReglement,
        transporteur,
        note,
      });
      navigate(`/commandes/${created.id}`);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  type Commande = { statut: 'brouillon' | 'confirmee' | 'bl' | 'facturee' | 'annulee' };

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b bg-card">
        <div className="container mx-auto max-w-4xl px-6 py-6">
          <Button variant="ghost" size="sm" onClick={() => navigate('/commandes')} className="-ml-2 mb-4">
            <ArrowLeft className="h-4 w-4" /> Commandes
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight">Nouvelle commande</h1>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="container mx-auto max-w-4xl px-6 py-8 space-y-6 animate-fade-in">
        {error && (
          <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        )}

        {/* Client */}
        <Card>
          <CardHeader><CardTitle>Client *</CardTitle></CardHeader>
          <CardContent>
            {selectedClient && !showClientSearch ? (
              <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-4 py-3">
                <div>
                  <p className="font-medium">{selectedClient.nom}</p>
                  <p className="text-xs text-muted-foreground">ID : {selectedClient.id}</p>
                </div>
                <Button type="button" variant="ghost" size="sm" onClick={() => setShowClientSearch(true)}>
                  Changer
                </Button>
              </div>
            ) : (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Rechercher un client par nom…"
                  className="pl-9"
                  value={clientSearch}
                  onChange={e => setClientSearch(e.target.value)}
                  autoFocus
                />
                {clientResults.length > 0 && (
                  <div className="absolute z-10 mt-1 w-full rounded-lg border bg-card shadow-lg">
                    {clientResults.map(c => (
                      <button
                        key={c.id}
                        type="button"
                        className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/50 first:rounded-t-lg last:rounded-b-lg"
                        onClick={() => {
                          setSelectedClient({ id: c.id, nom: c.nom });
                          setClientSearch(c.nom);
                          setShowClientSearch(false);
                          setClientResults([]);
                        }}
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                          {c.nom.charAt(0)}
                        </span>
                        <div>
                          <div className="text-sm font-medium">{c.nom}</div>
                          {c.ville && <div className="text-xs text-muted-foreground">{c.ville}</div>}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Entête commande */}
        <Card>
          <CardHeader><CardTitle>Informations</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="statut">Statut</Label>
              <select
                id="statut"
                value={statut}
                onChange={e => setStatut(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="brouillon">Brouillon</option>
                <option value="confirmee">Confirmée</option>
                <option value="bl">Bon de livraison</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="date_cmd">Date commande *</Label>
              <Input id="date_cmd" type="date" required value={dateCommande} onChange={e => setDateCommande(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="date_liv">Date livraison prévue</Label>
              <Input id="date_liv" type="date" value={dateLivraison} onChange={e => setDateLivraison(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mode_reg">Mode de règlement</Label>
              <Input id="mode_reg" value={modeReglement} onChange={e => setModeReglement(e.target.value)} placeholder="Virement, CB…" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="transporteur">Transporteur</Label>
              <Input id="transporteur" value={transporteur} onChange={e => setTransporteur(e.target.value)} />
            </div>
          </CardContent>
        </Card>

        {/* Lignes */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Lignes de commande</CardTitle>
              <Button type="button" variant="outline" size="sm" onClick={() => setLignes(p => [...p, { ...EMPTY_LIGNE }])}>
                <Plus className="h-4 w-4" /> Ajouter une ligne
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* En-têtes colonnes */}
            <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-xs font-medium text-muted-foreground px-1">
              <span className="col-span-1">Réf.</span>
              <span className="col-span-3">Désignation *</span>
              <span className="col-span-1">Qté</span>
              <span className="col-span-2">PU HT</span>
              <span className="col-span-1">Rem%</span>
              <span className="col-span-1">TVA%</span>
              <span className="col-span-2 text-right">Montant HT</span>
              <span className="col-span-1" />
            </div>

            {lignes.map((lg, i) => {
              const { ht } = calcLigne(lg);
              return (
                <div key={i} className="grid grid-cols-12 gap-2 items-center rounded-lg border bg-muted/20 p-2">
                  <Input
                    className="col-span-1 h-8 text-xs"
                    placeholder="REF"
                    value={lg.reference}
                    onChange={e => updateLigne(i, { reference: e.target.value })}
                  />
                  <Input
                    className="col-span-3 h-8 text-xs"
                    placeholder="Désignation *"
                    required={i === 0}
                    value={lg.designation}
                    onChange={e => updateLigne(i, { designation: e.target.value })}
                  />
                  <Input
                    className="col-span-1 h-8 text-xs"
                    type="number"
                    min="0"
                    step="0.001"
                    value={lg.quantite}
                    onChange={e => updateLigne(i, { quantite: parseFloat(e.target.value) || 0 })}
                  />
                  <Input
                    className="col-span-2 h-8 text-xs"
                    type="number"
                    min="0"
                    step="0.01"
                    value={lg.prix_unitaire_ht}
                    onChange={e => updateLigne(i, { prix_unitaire_ht: parseFloat(e.target.value) || 0 })}
                  />
                  <Input
                    className="col-span-1 h-8 text-xs"
                    type="number"
                    min="0"
                    max="100"
                    value={lg.remise_pct}
                    onChange={e => updateLigne(i, { remise_pct: parseFloat(e.target.value) || 0 })}
                  />
                  <Input
                    className="col-span-1 h-8 text-xs"
                    type="number"
                    min="0"
                    value={lg.taux_tva}
                    onChange={e => updateLigne(i, { taux_tva: parseFloat(e.target.value) || 0 })}
                  />
                  <div className="col-span-2 text-right text-sm font-semibold tabular-nums">
                    {ht.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="col-span-1 h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => removeLigne(i)}
                    disabled={lignes.length === 1}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              );
            })}

            {/* Totaux */}
            <div className="mt-4 rounded-lg border bg-card p-4 ml-auto max-w-xs space-y-1.5">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Total HT</span>
                <span className="font-medium tabular-nums">
                  {totaux.ht.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">TVA</span>
                <span className="font-medium tabular-nums">
                  {totaux.tva.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                </span>
              </div>
              <div className="flex justify-between border-t pt-1.5 font-bold">
                <span>Total TTC</span>
                <span className="tabular-nums text-primary">
                  {totaux.ttc.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Note */}
        <Card>
          <CardHeader><CardTitle>Note interne</CardTitle></CardHeader>
          <CardContent>
            <textarea
              rows={3}
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="Commentaires, instructions de livraison…"
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
            />
          </CardContent>
        </Card>

        <div className="flex items-center justify-end gap-3 pb-8">
          <Button type="button" variant="outline" onClick={() => navigate('/commandes')}>Annuler</Button>
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Créer la commande
          </Button>
        </div>
      </form>
    </div>
  );
}
