/**
 * Phase 15 — Cartes cadeaux
 * Miroir de FEN_CarteCadeau.wdw / cCarteCadeau.wdc / FEN_PAIEMENT_CARTE_CADEAU.wdw
 *
 * HFSQL CARTECADEAU : num_carte, montant, date_debut_validite, date_fin_validite (+3 ans),
 * donateur, code_client, message, carte_bloque, carte_valide, soldee, nb_edition
 */
import { useEffect, useState } from 'react';
import { Gift, Plus, Search, Lock, Unlock, CreditCard, Trash2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

const API = '/api';

interface CarteCadeau {
  id: string; num_carte: string; montant: number; montant_utilise: number;
  donateur: string; code_client: string; message: string;
  date_debut_validite: string; date_fin_validite: string;
  carte_valide: boolean; carte_bloque: boolean; soldee: boolean;
  date_soldee: string | null; nb_edition: number;
  utilisations: { montant: number; motif: string; num_facture: string; date: string }[];
  created_at: string;
}

const EMPTY_FORM = { montant: 0, donateur: '', code_client: '', message: '', date_debut_validite: '', date_fin_validite: '' };

function statut(c: CarteCadeau) {
  if (c.soldee) return { label: 'Soldée', variant: 'secondary' as const, color: 'text-muted-foreground' };
  if (c.carte_bloque) return { label: 'Bloquée', variant: 'destructive' as const, color: 'text-destructive' };
  if (!c.carte_valide) return { label: 'Non valide', variant: 'destructive' as const, color: 'text-destructive' };
  return { label: 'Valide', variant: 'default' as const, color: 'text-green-600' };
}

export default function CartesCadeauxPage() {
  const [items, setItems] = useState<CarteCadeau[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatut, setFilterStatut] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [selectedCard, setSelectedCard] = useState<CarteCadeau | null>(null);
  const [utilisationMontant, setUtilisationMontant] = useState('');
  const [utilisationMotif, setUtilisationMotif] = useState('');

  const load = async (q = search, s = filterStatut) => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ limit: '50' });
      if (q) p.set('q', q);
      if (s) p.set('statut', s);
      const r = await fetch(`${API}/cartes-cadeaux?${p}`);
      const d = await r.json();
      setItems(d.items || []); setTotal(d.total || 0);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const createCarte = async () => {
    const r = await fetch(`${API}/cartes-cadeaux`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (r.ok) { setShowForm(false); setForm(EMPTY_FORM); load(); }
    else {
      const d = await r.json();
      alert(d.detail || 'Erreur');
    }
  };

  const toggleBloquer = async (num: string) => {
    await fetch(`${API}/cartes-cadeaux/${num}/bloquer`, { method: 'PATCH' });
    load();
  };

  const deleteCarte = async (num: string) => {
    if (!confirm('Supprimer cette carte cadeau ?')) return;
    const r = await fetch(`${API}/cartes-cadeaux/${num}`, { method: 'DELETE' });
    if (r.ok) load();
    else { const d = await r.json(); alert(d.detail || 'Erreur'); }
  };

  const utiliser = async () => {
    if (!selectedCard) return;
    const r = await fetch(`${API}/cartes-cadeaux/${selectedCard.num_carte}/utiliser`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ montant_utilise: parseFloat(utilisationMontant), motif: utilisationMotif }),
    });
    if (r.ok) { setSelectedCard(null); setUtilisationMontant(''); setUtilisationMotif(''); load(); }
    else { const d = await r.json(); alert(d.detail || 'Erreur'); }
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 animate-fade-in">
      {/* Hero */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Gift className="h-6 w-6 text-primary" />Cartes cadeaux
          </h1>
          <p className="text-muted-foreground text-sm mt-1">{total} carte{total !== 1 ? 's' : ''} enregistrée{total !== 1 ? 's' : ''}</p>
        </div>
        <Button onClick={() => setShowForm(true)}><Plus className="h-4 w-4 mr-2" />Nouvelle carte</Button>
      </div>

      {/* Filtres */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="N° carte, donateur…" value={search}
            onChange={e => { setSearch(e.target.value); load(e.target.value, filterStatut); }} className="pl-9" />
        </div>
        <select value={filterStatut}
          onChange={e => { setFilterStatut(e.target.value); load(search, e.target.value); }}
          className="rounded-md border border-input bg-background px-3 py-2 text-sm">
          <option value="">Tous les statuts</option>
          <option value="valide">Valide</option>
          <option value="soldee">Soldée</option>
          <option value="bloquee">Bloquée</option>
        </select>
      </div>

      {/* Formulaire création */}
      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>Nouvelle carte cadeau</CardTitle>
            <CardDescription>Validité par défaut : 3 ans à partir d'aujourd'hui</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Montant (€) *</Label>
                <Input type="number" min={0.01} step={0.01} value={form.montant || ''}
                  onChange={e => setForm(f => ({ ...f, montant: +e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Donateur</Label>
                <Input value={form.donateur} onChange={e => setForm(f => ({ ...f, donateur: e.target.value }))} placeholder="Nom du donateur" />
              </div>
              <div className="space-y-2">
                <Label>Début validité</Label>
                <Input type="date" value={form.date_debut_validite} onChange={e => setForm(f => ({ ...f, date_debut_validite: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Fin validité (vide = +3 ans)</Label>
                <Input type="date" value={form.date_fin_validite} onChange={e => setForm(f => ({ ...f, date_fin_validite: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Message</Label>
              <Input value={form.message} onChange={e => setForm(f => ({ ...f, message: e.target.value }))} placeholder="Message personnalisé…" />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => { setShowForm(false); setForm(EMPTY_FORM); }}>Annuler</Button>
              <Button onClick={createCarte} disabled={!form.montant || form.montant <= 0}>Créer la carte</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Modal utilisation */}
      {selectedCard && (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader>
            <CardTitle className="text-base">Utiliser la carte {selectedCard.num_carte}</CardTitle>
            <CardDescription>
              Solde disponible : <strong>{(selectedCard.montant - selectedCard.montant_utilise).toFixed(2)} €</strong>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Montant à utiliser (€) *</Label>
                <Input type="number" min={0.01} step={0.01}
                  max={selectedCard.montant - selectedCard.montant_utilise}
                  value={utilisationMontant}
                  onChange={e => setUtilisationMontant(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Motif</Label>
                <Input value={utilisationMotif} onChange={e => setUtilisationMotif(e.target.value)} placeholder="ex: FAC-202606-0001" />
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setSelectedCard(null)}>Annuler</Button>
              <Button onClick={utiliser} disabled={!utilisationMontant || parseFloat(utilisationMontant) <= 0}>
                <CreditCard className="h-4 w-4 mr-2" />Valider l'utilisation
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Liste */}
      {loading ? (
        <p className="text-muted-foreground text-sm text-center py-12">Chargement…</p>
      ) : items.length === 0 ? (
        <Card className="py-16 text-center">
          <Gift className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
          <p className="text-muted-foreground">Aucune carte cadeau</p>
          <Button className="mt-4" onClick={() => setShowForm(true)}><Plus className="h-4 w-4 mr-2" />Créer la première</Button>
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm min-w-[620px]">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left px-4 py-3 font-medium">N° carte</th>
                <th className="text-right px-4 py-3 font-medium">Montant</th>
                <th className="text-right px-4 py-3 font-medium hidden sm:table-cell">Utilisé</th>
                <th className="text-left px-4 py-3 font-medium hidden md:table-cell">Donateur</th>
                <th className="text-center px-4 py-3 font-medium">Statut</th>
                <th className="text-center px-4 py-3 font-medium hidden sm:table-cell">Validité</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {items.map(c => {
                const st = statut(c);
                const solde = c.montant - c.montant_utilise;
                return (
                  <tr key={c.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 font-mono font-medium text-xs">{c.num_carte}</td>
                    <td className="px-4 py-3 text-right font-medium">{c.montant.toFixed(2)} €</td>
                    <td className="px-4 py-3 text-right text-muted-foreground hidden sm:table-cell">
                      {c.montant_utilise > 0 ? `${c.montant_utilise.toFixed(2)} €` : '—'}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">{c.donateur || '—'}</td>
                    <td className="px-4 py-3 text-center">
                      <Badge variant={st.variant} className="text-xs">{st.label}</Badge>
                    </td>
                    <td className="px-4 py-3 text-center text-xs text-muted-foreground hidden sm:table-cell">
                      {c.date_fin_validite}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 justify-end">
                        {!c.soldee && (
                          <>
                            <Button
                              variant="outline" size="sm" className="h-7 text-xs"
                              onClick={() => { setSelectedCard(c); setUtilisationMontant(''); setUtilisationMotif(''); }}
                              disabled={c.carte_bloque || !c.carte_valide}
                            >
                              <CreditCard className="h-3 w-3 mr-1" />Utiliser
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7"
                              title={c.carte_bloque ? 'Débloquer' : 'Bloquer'}
                              onClick={() => toggleBloquer(c.num_carte)}>
                              {c.carte_bloque ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                            </Button>
                          </>
                        )}
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive"
                          onClick={() => deleteCarte(c.num_carte)} disabled={c.soldee}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
