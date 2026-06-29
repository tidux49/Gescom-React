/**
 * ChauffeursPage.tsx — Gestion des chauffeurs et immatriculations.
 * Miroir de FEN_CHAUFFEUR_ET_IMMATRICULATION.wdw.
 * Deux onglets : TABLE_CHAUFFEUR | TABLE_VEHICULE
 * Champs chauffeur : Code, Nom, Prénom, Téléphone, N° Permis, Actif
 * Champs véhicule  : Immatriculation, Type, Capacité kg, Actif
 */
import { useState, useEffect, useCallback } from 'react';
import {
  Car, Plus, Trash2, Pencil, Loader2, AlertCircle, Save, X,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

/* ─── Types ────────────────────────────────────────────────────────────────── */

interface Chauffeur {
  id?: string;
  code: string;
  nom: string;
  prenom: string;
  telephone: string;
  num_permis: string;
  actif: boolean;
}

interface Vehicule {
  id?: string;
  immatriculation: string;
  type_vehicule: string;
  capacite_kg: number;
  actif: boolean;
}

const CHAUFFEUR_EMPTY: Chauffeur = {
  code: '', nom: '', prenom: '', telephone: '', num_permis: '', actif: true,
};
const VEHICULE_EMPTY: Vehicule = {
  immatriculation: '', type_vehicule: '', capacite_kg: 0, actif: true,
};

/* ═══════════════════════════════════════════════════════════════════════════
   PAGE PRINCIPALE
══════════════════════════════════════════════════════════════════════════ */

export default function ChauffeursPage() {
  const [tab, setTab] = useState<'chauffeurs' | 'vehicules'>('chauffeurs');

  return (
    <div className="container mx-auto max-w-5xl px-6 py-8 space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Car className="h-6 w-6 text-primary" />
          Chauffeurs &amp; Véhicules
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Gestion des chauffeurs et immatriculations — FEN_CHAUFFEUR_ET_IMMATRICULATION
        </p>
      </div>

      {/* Onglets */}
      <div className="flex gap-1 border-b">
        {(['chauffeurs', 'vehicules'] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              'px-4 py-2 text-sm font-medium -mb-px border-b-2 transition-colors',
              tab === t
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {t === 'chauffeurs' ? 'Chauffeurs' : 'Véhicules'}
          </button>
        ))}
      </div>

      {tab === 'chauffeurs' ? <ChauffeursTab /> : <VehiculesTab />}
    </div>
  );
}

/* ─── Onglet Chauffeurs ──────────────────────────────────────────────────── */

function ChauffeursTab() {
  const [items, setItems]     = useState<Chauffeur[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const [editing, setEditing] = useState<Chauffeur | null>(null);
  const [form, setForm]       = useState<Chauffeur>(CHAUFFEUR_EMPTY);
  const [saving, setSaving]   = useState(false);
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/chauffeurs');
      setItems(await r.json());
    } catch { /* ignore */ } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  function startNew() {
    setEditing(null);
    setForm(CHAUFFEUR_EMPTY);
    setError('');
    setShowForm(true);
  }

  function startEdit(c: Chauffeur) {
    setEditing(c);
    setForm(c);
    setError('');
    setShowForm(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const url    = editing ? `/api/chauffeurs/${editing.code}` : '/api/chauffeurs';
      const method = editing ? 'PUT' : 'POST';
      const r = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!r.ok) { const d = await r.json(); throw new Error(d.detail ?? 'Erreur'); }
      setShowForm(false);
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setSaving(false);
    }
  }

  async function del(code: string) {
    if (!confirm(`Supprimer le chauffeur ${code} ?`)) return;
    try {
      const r = await fetch(`/api/chauffeurs/${code}`, { method: 'DELETE' });
      if (!r.ok) { const d = await r.json(); throw new Error(d.detail ?? 'Erreur'); }
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur');
    }
  }

  const f = (k: keyof Chauffeur) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(p => ({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <span className="text-sm text-muted-foreground">{items.length} chauffeur(s)</span>
        <Button size="sm" onClick={startNew}><Plus className="h-4 w-4 mr-1.5" />Ajouter</Button>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
          <AlertCircle className="h-4 w-4 shrink-0" />{error}
        </div>
      )}

      {/* Formulaire inline */}
      {showForm && (
        <Card className="border-primary/40">
          <CardHeader className="pb-3 flex-row items-center justify-between">
            <CardTitle className="text-sm">{editing ? 'Modifier le chauffeur' : 'Nouveau chauffeur'}</CardTitle>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setShowForm(false)}>
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={save} className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label className="text-xs">Code *</Label>
                <Input required value={form.code} onChange={f('code')} disabled={!!editing} placeholder="CH001" />
              </div>
              <div className="space-y-1"><Label className="text-xs">Nom *</Label>
                <Input required value={form.nom} onChange={f('nom')} />
              </div>
              <div className="space-y-1"><Label className="text-xs">Prénom</Label>
                <Input value={form.prenom} onChange={f('prenom')} />
              </div>
              <div className="space-y-1"><Label className="text-xs">Téléphone</Label>
                <Input value={form.telephone} onChange={f('telephone')} />
              </div>
              <div className="space-y-1"><Label className="text-xs">N° Permis</Label>
                <Input value={form.num_permis} onChange={f('num_permis')} />
              </div>
              <div className="flex items-center gap-2 pt-4">
                <input type="checkbox" id="actif-ch" checked={form.actif} onChange={f('actif')} />
                <Label htmlFor="actif-ch" className="text-xs">Actif</Label>
              </div>
              <div className="col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowForm(false)}>Annuler</Button>
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1.5" />}
                  Enregistrer
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Table */}
      {loading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center py-12 gap-3">
            <Car className="h-10 w-10 text-muted-foreground/40" />
            <p className="text-muted-foreground text-sm">Aucun chauffeur enregistré</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40">
                  <th className="text-left px-4 py-2.5 font-medium text-xs text-muted-foreground">Code</th>
                  <th className="text-left px-4 py-2.5 font-medium text-xs text-muted-foreground">Nom</th>
                  <th className="text-left px-4 py-2.5 font-medium text-xs text-muted-foreground">Téléphone</th>
                  <th className="text-left px-4 py-2.5 font-medium text-xs text-muted-foreground">Permis</th>
                  <th className="text-left px-4 py-2.5 font-medium text-xs text-muted-foreground">Statut</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {items.map(c => (
                  <tr key={c.code} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-2.5 font-mono text-xs">{c.code}</td>
                    <td className="px-4 py-2.5 font-medium">{c.nom} {c.prenom}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{c.telephone || '—'}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{c.num_permis || '—'}</td>
                    <td className="px-4 py-2.5">
                      <Badge variant={c.actif ? 'secondary' : 'outline'} className="text-xs">
                        {c.actif ? 'Actif' : 'Inactif'}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => startEdit(c)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => del(c.code)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/* ─── Onglet Véhicules ───────────────────────────────────────────────────── */

function VehiculesTab() {
  const [items, setItems]     = useState<Vehicule[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const [editing, setEditing] = useState<Vehicule | null>(null);
  const [form, setForm]       = useState<Vehicule>(VEHICULE_EMPTY);
  const [saving, setSaving]   = useState(false);
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/vehicules');
      setItems(await r.json());
    } catch { /* ignore */ } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  function startNew() { setEditing(null); setForm(VEHICULE_EMPTY); setError(''); setShowForm(true); }
  function startEdit(v: Vehicule) { setEditing(v); setForm(v); setError(''); setShowForm(true); }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const url    = editing ? `/api/vehicules/${editing.immatriculation}` : '/api/vehicules';
      const method = editing ? 'PUT' : 'POST';
      const r = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!r.ok) { const d = await r.json(); throw new Error(d.detail ?? 'Erreur'); }
      setShowForm(false);
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur');
    } finally { setSaving(false); }
  }

  async function del(immat: string) {
    if (!confirm(`Supprimer le véhicule ${immat} ?`)) return;
    try {
      const r = await fetch(`/api/vehicules/${immat}`, { method: 'DELETE' });
      if (!r.ok) { const d = await r.json(); throw new Error(d.detail ?? 'Erreur'); }
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur');
    }
  }

  const f = (k: keyof Vehicule) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(p => ({
      ...p,
      [k]: e.target.type === 'checkbox'
        ? e.target.checked
        : k === 'capacite_kg' ? parseFloat(e.target.value) || 0 : e.target.value,
    }));

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <span className="text-sm text-muted-foreground">{items.length} véhicule(s)</span>
        <Button size="sm" onClick={startNew}><Plus className="h-4 w-4 mr-1.5" />Ajouter</Button>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
          <AlertCircle className="h-4 w-4 shrink-0" />{error}
        </div>
      )}

      {showForm && (
        <Card className="border-primary/40">
          <CardHeader className="pb-3 flex-row items-center justify-between">
            <CardTitle className="text-sm">{editing ? 'Modifier le véhicule' : 'Nouveau véhicule'}</CardTitle>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setShowForm(false)}>
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={save} className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label className="text-xs">Immatriculation *</Label>
                <Input required value={form.immatriculation} onChange={f('immatriculation')}
                       disabled={!!editing} placeholder="AB-123-CD" />
              </div>
              <div className="space-y-1"><Label className="text-xs">Type de véhicule</Label>
                <Input value={form.type_vehicule} onChange={f('type_vehicule')} placeholder="Camionnette, Fourgon…" />
              </div>
              <div className="space-y-1"><Label className="text-xs">Capacité (kg)</Label>
                <Input type="number" min={0} step={0.1} value={form.capacite_kg} onChange={f('capacite_kg')} />
              </div>
              <div className="flex items-center gap-2 pt-4">
                <input type="checkbox" id="actif-v" checked={form.actif} onChange={f('actif')} />
                <Label htmlFor="actif-v" className="text-xs">Actif</Label>
              </div>
              <div className="col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowForm(false)}>Annuler</Button>
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1.5" />}
                  Enregistrer
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center py-12 gap-3">
            <Car className="h-10 w-10 text-muted-foreground/40" />
            <p className="text-muted-foreground text-sm">Aucun véhicule enregistré</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40">
                  <th className="text-left px-4 py-2.5 font-medium text-xs text-muted-foreground">Immatriculation</th>
                  <th className="text-left px-4 py-2.5 font-medium text-xs text-muted-foreground">Type</th>
                  <th className="text-left px-4 py-2.5 font-medium text-xs text-muted-foreground">Capacité</th>
                  <th className="text-left px-4 py-2.5 font-medium text-xs text-muted-foreground">Statut</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {items.map(v => (
                  <tr key={v.immatriculation} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2.5 font-mono font-medium">{v.immatriculation}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{v.type_vehicule || '—'}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{v.capacite_kg > 0 ? `${v.capacite_kg} kg` : '—'}</td>
                    <td className="px-4 py-2.5">
                      <Badge variant={v.actif ? 'secondary' : 'outline'} className="text-xs">
                        {v.actif ? 'Actif' : 'Inactif'}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => startEdit(v)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive"
                                onClick={() => del(v.immatriculation)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
