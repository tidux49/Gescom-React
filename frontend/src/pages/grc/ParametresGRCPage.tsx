/**
 * Phase 15 — Paramètres GRC
 * Sources : LISTE_GRC_UTILISATEURS.WDW, FICHE_GRC_UTILISATEUR.WDW,
 *           LISTE_GRC_TYPE_INTERVENTION.WDW
 *
 * Deux référentiels sur la même page :
 *  1. Utilisateurs GRC (intervenants) — COL_NomComplet, COL_Vendeur, COL_Intervenant, COL_Administrateur
 *  2. Types d'intervention — COL_Libelle, COL_Verrouille
 */
import { useEffect, useState } from 'react';
import { Users, Tag, Plus, Trash2, Edit, Lock, CheckSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';

const API = '/api';

// ─── Types ───────────────────────────────────────────────────────────────────

interface UtilisateurGRC {
  id: string; code: string; nom_complet: string; nom: string;
  vendeur: boolean; intervenant: boolean; administrateur: boolean; actif: boolean;
}
interface TypeIntervention {
  id: string; libelle: string; verrouille: boolean;
}

// ─── Utilisateurs GRC ────────────────────────────────────────────────────────

const EMPTY_USER = { code: '', nom_complet: '', nom: '', vendeur: false, intervenant: true, administrateur: false, actif: true };

function UtilisateursSection() {
  const [items, setItems] = useState<UtilisateurGRC[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<UtilisateurGRC | null>(null);
  const [form, setForm] = useState({ ...EMPTY_USER });
  const setF = (k: string, v: string | boolean) => setForm(f => ({ ...f, [k]: v }));

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/grc/utilisateurs`);
      setItems(await r.json());
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const handleSave = async () => {
    const url = editTarget
      ? `${API}/grc/utilisateurs/${editTarget.code}`
      : `${API}/grc/utilisateurs`;
    const method = editTarget ? 'PUT' : 'POST';
    const r = await fetch(url, {
      method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
    });
    if (!r.ok) { const e = await r.json(); alert(e.detail || 'Erreur'); return; }
    setShowForm(false); setEditTarget(null); setForm({ ...EMPTY_USER }); load();
  };

  const handleDelete = async (code: string) => {
    if (!confirm(`Supprimer l'utilisateur GRC ${code} ?`)) return;
    await fetch(`${API}/grc/utilisateurs/${code}`, { method: 'DELETE' });
    load();
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4 text-primary" />Utilisateurs GRC
          </CardTitle>
          <CardDescription>Intervenants / vendeurs / administrateurs GRC</CardDescription>
        </div>
        <Button size="sm" onClick={() => { setEditTarget(null); setForm({ ...EMPTY_USER }); setShowForm(true); }}>
          <Plus className="h-3.5 w-3.5 mr-1" />Ajouter
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {showForm && (
          <div className="rounded-lg border bg-muted/20 p-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Code *</Label>
                <Input size={1} value={form.code} onChange={e => setF('code', e.target.value)} placeholder="EX: USR01" className="uppercase" disabled={!!editTarget} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Nom complet *</Label>
                <Input size={1} value={form.nom_complet} onChange={e => setF('nom_complet', e.target.value)} placeholder="Prénom NOM" />
              </div>
            </div>
            <div className="flex flex-wrap gap-4 text-sm">
              {[
                { k: 'vendeur', label: 'Vendeur' },
                { k: 'intervenant', label: 'Intervenant' },
                { k: 'administrateur', label: 'Administrateur' },
                { k: 'actif', label: 'Actif' },
              ].map(({ k, label }) => (
                <label key={k} className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={(form as any)[k]} onChange={e => setF(k, e.target.checked)} className="h-3.5 w-3.5" />
                  {label}
                </label>
              ))}
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => { setShowForm(false); setEditTarget(null); }}>Annuler</Button>
              <Button size="sm" onClick={handleSave} disabled={!form.code || !form.nom_complet}>Enregistrer</Button>
            </div>
          </div>
        )}

        {loading ? (
          <p className="text-xs text-muted-foreground">Chargement…</p>
        ) : items.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-4">Aucun utilisateur GRC</p>
        ) : (
          <div className="space-y-1">
            {items.map(u => (
              <div key={u.id} className="flex items-center gap-3 rounded-md px-3 py-2 hover:bg-muted/30">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{u.nom_complet}</p>
                  <p className="text-xs text-muted-foreground">{u.code}</p>
                </div>
                <div className="flex gap-1 shrink-0">
                  {u.vendeur && <Badge variant="outline" className="text-xs">Vendeur</Badge>}
                  {u.intervenant && <Badge variant="secondary" className="text-xs">Intervenant</Badge>}
                  {u.administrateur && <Badge className="text-xs">Admin</Badge>}
                  {!u.actif && <Badge variant="destructive" className="text-xs">Inactif</Badge>}
                </div>
                <div className="flex gap-1 shrink-0">
                  <Button variant="ghost" size="icon" className="h-7 w-7"
                    onClick={() => { setEditTarget(u); setForm({ code: u.code, nom_complet: u.nom_complet, nom: u.nom, vendeur: u.vendeur, intervenant: u.intervenant, administrateur: u.administrateur, actif: u.actif }); setShowForm(true); }}>
                    <Edit className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive"
                    onClick={() => handleDelete(u.code)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Types d'intervention ─────────────────────────────────────────────────────

const EMPTY_TI = { libelle: '', verrouille: false };

function TypesInterventionSection() {
  const [items, setItems] = useState<TypeIntervention[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<TypeIntervention | null>(null);
  const [form, setForm] = useState({ ...EMPTY_TI });

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/grc/types-intervention`);
      setItems(await r.json());
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const handleSave = async () => {
    const url = editTarget
      ? `${API}/grc/types-intervention/${editTarget.id}`
      : `${API}/grc/types-intervention`;
    const method = editTarget ? 'PUT' : 'POST';
    const r = await fetch(url, {
      method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
    });
    if (!r.ok) { const e = await r.json(); alert(e.detail || 'Erreur'); return; }
    setShowForm(false); setEditTarget(null); setForm({ ...EMPTY_TI }); load();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Supprimer ce type d\'intervention ?')) return;
    const r = await fetch(`${API}/grc/types-intervention/${id}`, { method: 'DELETE' });
    if (!r.ok) { const e = await r.json(); alert(e.detail || 'Erreur'); return; }
    load();
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Tag className="h-4 w-4 text-primary" />Types d'intervention
          </CardTitle>
          <CardDescription>Référentiel LISTE_GRC_TYPE_INTERVENTION</CardDescription>
        </div>
        <Button size="sm" onClick={() => { setEditTarget(null); setForm({ ...EMPTY_TI }); setShowForm(true); }}>
          <Plus className="h-3.5 w-3.5 mr-1" />Ajouter
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {showForm && (
          <div className="rounded-lg border bg-muted/20 p-4 space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Libellé *</Label>
              <Input value={form.libelle} onChange={e => setForm(f => ({ ...f, libelle: e.target.value }))} placeholder="Ex: Appel téléphonique, RDV, Email…" />
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={form.verrouille} onChange={e => setForm(f => ({ ...f, verrouille: e.target.checked }))} className="h-3.5 w-3.5" />
              Verrouillé (COL_Verrouille — protège contre la suppression)
            </label>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => { setShowForm(false); setEditTarget(null); }}>Annuler</Button>
              <Button size="sm" onClick={handleSave} disabled={!form.libelle}>Enregistrer</Button>
            </div>
          </div>
        )}

        {loading ? (
          <p className="text-xs text-muted-foreground">Chargement…</p>
        ) : items.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-4">
            Aucun type d'intervention — Exemples : Appel, RDV, Email, Courrier…
          </p>
        ) : (
          <div className="space-y-1">
            {items.map(ti => (
              <div key={ti.id} className="flex items-center gap-3 rounded-md px-3 py-2 hover:bg-muted/30">
                <span className="flex-1 text-sm">{ti.libelle}</span>
                {ti.verrouille && (
                  <Badge variant="outline" className="text-xs gap-1">
                    <Lock className="h-2.5 w-2.5" />Verrouillé
                  </Badge>
                )}
                <div className="flex gap-1 shrink-0">
                  <Button variant="ghost" size="icon" className="h-7 w-7"
                    onClick={() => { setEditTarget(ti); setForm({ libelle: ti.libelle, verrouille: ti.verrouille }); setShowForm(true); }}>
                    <Edit className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive"
                    onClick={() => handleDelete(ti.id)} disabled={ti.verrouille}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Page principale ──────────────────────────────────────────────────────────

export default function ParametresGRCPage() {
  return (
    <div className="p-4 sm:p-6 space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <CheckSquare className="h-6 w-6 text-primary" />
          Paramètres GRC
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Référentiels utilisateurs et types d'intervention
        </p>
      </div>
      <UtilisateursSection />
      <TypesInterventionSection />
    </div>
  );
}
