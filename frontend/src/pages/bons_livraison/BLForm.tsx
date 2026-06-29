import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowLeft, Truck, Plus, Trash2, AlertCircle, ClipboardList } from 'lucide-react';

interface Client { id: string; nom: string; }
interface Article { id: string; code: string; designation: string; prix_vente_ht: number; taux_tva: number; unite: string; }
interface Commande {
  id: string; reference: string; client_id: string; client_nom: string;
  lignes: LigneCmd[]; date_livraison_prevue?: string; transporteur?: string;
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

export default function BLForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const commandeId = searchParams.get('commande_id');

  const [clients, setClients] = useState<Client[]>([]);
  const [commandes, setCommandes] = useState<Commande[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    client_id: '', client_nom: '',
    commande_id: '', commande_reference: '',
    date_bl: new Date().toISOString().slice(0, 10),
    date_livraison: '',
    transporteur: '', nb_colis: 0, poids_total: 0, note: '',
  });
  const [lignes, setLignes] = useState<Ligne[]>([]);

  useEffect(() => {
    fetch('/api/clients?limit=200').then(r => r.json()).then(d => setClients(d.items || []));
    fetch('/api/articles?limit=500&actif=true').then(r => r.json()).then(d => setArticles(d.items || []));

    if (commandeId) {
      // Création depuis une commande
      fetch(`/api/bons-livraison/from-commande/${commandeId}`, { method: 'POST' })
        .then(res => {
          if (res.ok) return res.json().then(bl => navigate(`/bons-livraison/${bl.id}`));
          return res.json().then(err => { throw new Error(err.detail || 'Erreur'); });
        })
        .catch(e => setError(e.message));
    }
  }, [commandeId, navigate]);

  useEffect(() => {
    if (form.client_id) {
      fetch(`/api/commandes?client_id=${form.client_id}&statut=confirmee&limit=50`)
        .then(r => r.json()).then(d => setCommandes(d.items || []));
    }
  }, [form.client_id]);

  const setField = (k: string, v: unknown) => setForm(f => ({ ...f, [k]: v }));

  const addLigne = () => setLignes(l => [...l, {
    article_id: '', reference: '', designation: '', quantite: 1,
    quantite_commandee: 0, prix_unitaire_ht: 0, remise_pct: 0, taux_tva: 20, unite: 'U',
  }]);

  const updateLigne = (i: number, k: keyof Ligne, v: unknown) => {
    setLignes(ls => ls.map((lg, idx) => {
      if (idx !== i) return lg;
      const updated = { ...lg, [k]: v };
      if (k === 'article_id') {
        const art = articles.find(a => a.id === v);
        if (art) {
          updated.reference = art.code;
          updated.designation = art.designation;
          updated.prix_unitaire_ht = art.prix_vente_ht;
          updated.taux_tva = art.taux_tva;
          updated.unite = art.unite;
        }
      }
      return updated;
    }));
  };

  const removeLigne = (i: number) => setLignes(ls => ls.filter((_, idx) => idx !== i));

  const totalHT = lignes.reduce((s, l) => s + l.quantite * l.prix_unitaire_ht * (1 - l.remise_pct / 100), 0);

  const submit = async () => {
    if (!form.client_id) { setError('Sélectionnez un client'); return; }
    if (lignes.length === 0) { setError('Ajoutez au moins une ligne'); return; }
    setSaving(true); setError('');
    const client = clients.find(c => c.id === form.client_id);
    const payload = {
      ...form,
      client_nom: client?.nom || form.client_nom,
      nb_colis: Number(form.nb_colis),
      poids_total: Number(form.poids_total),
      statut: 'brouillon',
      lignes,
    };
    const res = await fetch('/api/bons-livraison', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const bl = await res.json();
      navigate(`/bons-livraison/${bl.id}`);
    } else {
      const err = await res.json().catch(() => ({}));
      setError(err.detail || 'Erreur lors de la création');
    }
    setSaving(false);
  };

  if (commandeId) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4 animate-fade-in">
        <Truck className="h-10 w-10 text-primary animate-pulse" />
        <p className="text-muted-foreground">Création du BL depuis la commande…</p>
        {error && (
          <div className="flex items-center gap-2 text-destructive text-sm">
            <AlertCircle className="h-4 w-4" /> {error}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-4xl px-6 py-8 space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate('/bons-livraison')}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Retour
        </Button>
        <div>
          <h1 className="text-2xl font-bold">Nouveau Bon de Livraison</h1>
          <p className="text-sm text-muted-foreground">Créé manuellement ou depuis une commande</p>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      )}

      <Card>
        <CardHeader><CardTitle className="text-base">Informations générales</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Client *</Label>
            <select
              value={form.client_id}
              onChange={e => setField('client_id', e.target.value)}
              className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">— Sélectionner —</option>
              {clients.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
            </select>
          </div>

          <div className="space-y-2">
            <Label>Commande d'origine (optionnel)</Label>
            <select
              value={form.commande_id}
              onChange={e => {
                const cmd = commandes.find(c => c.id === e.target.value);
                setField('commande_id', e.target.value);
                setField('commande_reference', cmd?.reference || '');
                if (cmd) {
                  setField('transporteur', cmd.transporteur || '');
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
                }
              }}
              className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">— Aucune —</option>
              {commandes.map(c => <option key={c.id} value={c.id}>{c.reference}</option>)}
            </select>
          </div>

          <div className="space-y-2">
            <Label>Date BL</Label>
            <Input type="date" value={form.date_bl} onChange={e => setField('date_bl', e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label>Date livraison prévue</Label>
            <Input type="date" value={form.date_livraison} onChange={e => setField('date_livraison', e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label>Transporteur</Label>
            <Input value={form.transporteur} onChange={e => setField('transporteur', e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Nb colis</Label>
              <Input type="number" min={0} value={form.nb_colis} onChange={e => setField('nb_colis', e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Poids (kg)</Label>
              <Input type="number" min={0} step="0.01" value={form.poids_total} onChange={e => setField('poids_total', e.target.value)} />
            </div>
          </div>

          <div className="sm:col-span-2 space-y-2">
            <Label>Note</Label>
            <Input value={form.note} onChange={e => setField('note', e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {/* Lignes */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Lignes</CardTitle>
          <Button variant="outline" size="sm" onClick={addLigne}>
            <Plus className="h-4 w-4 mr-2" />
            Ajouter
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {lignes.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">Aucune ligne — ajoutez des articles</p>
          )}
          {lignes.map((lg, i) => (
            <div key={i} className="grid grid-cols-12 gap-2 items-end border rounded-lg p-3 bg-muted/20">
              <div className="col-span-12 sm:col-span-4 space-y-1">
                <label className="text-xs text-muted-foreground">Article</label>
                <select
                  value={lg.article_id}
                  onChange={e => updateLigne(i, 'article_id', e.target.value)}
                  className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm"
                >
                  <option value="">— Saisie libre —</option>
                  {articles.map(a => <option key={a.id} value={a.id}>{a.code} – {a.designation}</option>)}
                </select>
              </div>
              <div className="col-span-12 sm:col-span-2 space-y-1">
                <label className="text-xs text-muted-foreground">Désignation</label>
                <Input value={lg.designation} onChange={e => updateLigne(i, 'designation', e.target.value)} className="h-9" />
              </div>
              <div className="col-span-4 sm:col-span-1 space-y-1">
                <label className="text-xs text-muted-foreground">Qté</label>
                <Input type="number" min={0.01} step="0.01" value={lg.quantite}
                  onChange={e => updateLigne(i, 'quantite', parseFloat(e.target.value) || 0)} className="h-9" />
              </div>
              <div className="col-span-4 sm:col-span-2 space-y-1">
                <label className="text-xs text-muted-foreground">PU HT (€)</label>
                <Input type="number" min={0} step="0.01" value={lg.prix_unitaire_ht}
                  onChange={e => updateLigne(i, 'prix_unitaire_ht', parseFloat(e.target.value) || 0)} className="h-9" />
              </div>
              <div className="col-span-4 sm:col-span-1 space-y-1">
                <label className="text-xs text-muted-foreground">Remise %</label>
                <Input type="number" min={0} max={100} step="0.1" value={lg.remise_pct}
                  onChange={e => updateLigne(i, 'remise_pct', parseFloat(e.target.value) || 0)} className="h-9" />
              </div>
              <div className="col-span-6 sm:col-span-1 space-y-1">
                <label className="text-xs text-muted-foreground">TVA %</label>
                <Input type="number" min={0} value={lg.taux_tva}
                  onChange={e => updateLigne(i, 'taux_tva', parseFloat(e.target.value) || 0)} className="h-9" />
              </div>
              <div className="col-span-6 sm:col-span-1 flex justify-end sm:justify-start">
                <Button variant="ghost" size="icon" onClick={() => removeLigne(i)} className="text-destructive hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
          {lignes.length > 0 && (
            <div className="flex justify-end pt-2">
              <div className="text-sm font-semibold">
                Total HT : {totalHT.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex gap-3 justify-end">
        <Button variant="outline" onClick={() => navigate('/bons-livraison')}>Annuler</Button>
        <Button onClick={submit} disabled={saving}>
          <Truck className="h-4 w-4 mr-2" />
          {saving ? 'Enregistrement…' : 'Créer le BL'}
        </Button>
      </div>
    </div>
  );
}
