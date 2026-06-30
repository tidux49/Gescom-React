/**
 * Phase 16 — DRM (Déclaration Récapitulative Mensuelle)
 * Source : FEN_DRM_NEW.wdw
 *
 * Champs : annee, mois, cloture, DR_DSA_VT/VM, DR_VRAC_VT/VM, DR_CRD_VT/VM,
 *          taux_vt/vm, droit_vt/vm, net_a_payer, dispense, notes
 * Actions : Créer, Modifier, Clôturer (BT_CLOTURE)
 */
import { useEffect, useState } from 'react';
import { FileBarChart2, Plus, Lock, RefreshCw, CheckCircle, AlertCircle, Trash2, Edit } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

const API = '/api';

const MOIS_LABELS = ['', 'Janvier','Février','Mars','Avril','Mai','Juin',
  'Juillet','Août','Septembre','Octobre','Novembre','Décembre'];

interface DRM {
  id: string; annee: number; mois: number; cloture: boolean;
  date_cloture: string; utilisateur: string;
  dsa_vt: number; dsa_vm: number; vrac_vt: number; vrac_vm: number;
  crd_vt: number; crd_vm: number; taux_vt: number; taux_vm: number;
  droit_vt: number; droit_vm: number; net_a_payer: number;
  dispense: boolean; notes: string;
}

const EMPTY: Omit<DRM, 'id'> = {
  annee: new Date().getFullYear(), mois: new Date().getMonth() + 1,
  cloture: false, date_cloture: '', utilisateur: '',
  dsa_vt: 0, dsa_vm: 0, vrac_vt: 0, vrac_vm: 0,
  crd_vt: 0, crd_vm: 0, taux_vt: 0, taux_vm: 0,
  droit_vt: 0, droit_vm: 0, net_a_payer: 0, dispense: false, notes: '',
};

function NumInput({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <Input type="number" step="0.001" value={value}
        onChange={e => onChange(parseFloat(e.target.value) || 0)}
        className="text-right text-sm" />
    </div>
  );
}

export default function DRMPage() {
  const [items, setItems] = useState<DRM[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterAnnee, setFilterAnnee] = useState<string>('');
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<DRM | null>(null);
  const [form, setForm] = useState({ ...EMPTY });
  const setF = (k: string, v: unknown) => setForm(f => ({ ...f, [k]: v }));

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterAnnee) params.set('annee', filterAnnee);
      const r = await fetch(`${API}/drm?${params}`);
      setItems(await r.json());
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [filterAnnee]);

  const handleSave = async () => {
    const url = editTarget ? `${API}/drm/${editTarget.id}` : `${API}/drm`;
    const method = editTarget ? 'PUT' : 'POST';
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (!r.ok) { const e = await r.json(); alert(e.detail || 'Erreur'); return; }
    setShowForm(false); setEditTarget(null); load();
  };

  const handleCloturer = async (id: string) => {
    if (!confirm('Clôturer cette DRM ? Cette action est irréversible.')) return;
    const r = await fetch(`${API}/drm/${id}/cloturer`, { method: 'POST' });
    if (!r.ok) { const e = await r.json(); alert(e.detail || 'Erreur'); return; }
    load();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Supprimer cette DRM ?')) return;
    const r = await fetch(`${API}/drm/${id}`, { method: 'DELETE' });
    if (!r.ok) { const e = await r.json(); alert(e.detail || 'Erreur'); return; }
    load();
  };

  const openCreate = () => { setEditTarget(null); setForm({ ...EMPTY }); setShowForm(true); };
  const openEdit = (d: DRM) => {
    setEditTarget(d);
    setForm({ annee: d.annee, mois: d.mois, cloture: d.cloture, date_cloture: d.date_cloture,
      utilisateur: d.utilisateur, dsa_vt: d.dsa_vt, dsa_vm: d.dsa_vm, vrac_vt: d.vrac_vt,
      vrac_vm: d.vrac_vm, crd_vt: d.crd_vt, crd_vm: d.crd_vm, taux_vt: d.taux_vt,
      taux_vm: d.taux_vm, droit_vt: d.droit_vt, droit_vm: d.droit_vm,
      net_a_payer: d.net_a_payer, dispense: d.dispense, notes: d.notes });
    setShowForm(true);
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileBarChart2 className="h-6 w-6 text-primary" />
            DRM — Déclarations Récapitulatives Mensuelles
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Suivi des volumes vins tranquilles (VT) et mousseux (VM) · DSA · Vrac · CRD
          </p>
        </div>
        <Button onClick={openCreate}><Plus className="h-4 w-4 mr-2" />Nouvelle DRM</Button>
      </div>

      {/* Filtre année */}
      <div className="flex items-center gap-3">
        <Label className="shrink-0 text-sm">Année :</Label>
        <Input type="number" value={filterAnnee} onChange={e => setFilterAnnee(e.target.value)}
          placeholder="Toutes" className="w-32" />
        <Button variant="ghost" size="icon" onClick={load}><RefreshCw className="h-4 w-4" /></Button>
      </div>

      {/* Formulaire */}
      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>{editTarget ? 'Modifier la DRM' : 'Nouvelle DRM'}</CardTitle>
            <CardDescription>Volumes en hectolitres (hL)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Période */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label className="text-xs">Année *</Label>
                <Input type="number" value={form.annee} onChange={e => setF('annee', parseInt(e.target.value) || 0)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Mois *</Label>
                <select value={form.mois} onChange={e => setF('mois', parseInt(e.target.value))}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  {MOIS_LABELS.slice(1).map((l, i) => <option key={i+1} value={i+1}>{l}</option>)}
                </select>
              </div>
            </div>

            {/* Volumes DSA */}
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Volumes DSA (hL)</p>
              <div className="grid grid-cols-2 gap-3">
                <NumInput label="DSA — Vins tranquilles (VT)" value={form.dsa_vt} onChange={v => setF('dsa_vt', v)} />
                <NumInput label="DSA — Vins mousseux (VM)" value={form.dsa_vm} onChange={v => setF('dsa_vm', v)} />
              </div>
            </div>

            {/* Volumes Vrac */}
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Volumes Vrac (hL)</p>
              <div className="grid grid-cols-2 gap-3">
                <NumInput label="Vrac VT" value={form.vrac_vt} onChange={v => setF('vrac_vt', v)} />
                <NumInput label="Vrac VM" value={form.vrac_vm} onChange={v => setF('vrac_vm', v)} />
              </div>
            </div>

            {/* Volumes CRD */}
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Volumes sous CRD (hL)</p>
              <div className="grid grid-cols-2 gap-3">
                <NumInput label="CRD VT" value={form.crd_vt} onChange={v => setF('crd_vt', v)} />
                <NumInput label="CRD VM" value={form.crd_vm} onChange={v => setF('crd_vm', v)} />
              </div>
            </div>

            {/* Taux & Droits */}
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Taux & Droits (€/hL)</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <NumInput label="Taux VT" value={form.taux_vt} onChange={v => setF('taux_vt', v)} />
                <NumInput label="Taux VM" value={form.taux_vm} onChange={v => setF('taux_vm', v)} />
                <NumInput label="Droit VT (€)" value={form.droit_vt} onChange={v => setF('droit_vt', v)} />
                <NumInput label="Droit VM (€)" value={form.droit_vm} onChange={v => setF('droit_vm', v)} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <NumInput label="Net à payer (€)" value={form.net_a_payer} onChange={v => setF('net_a_payer', v)} />
              <div className="space-y-1 flex flex-col justify-end">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={form.dispense}
                    onChange={e => setF('dispense', e.target.checked)} className="h-3.5 w-3.5" />
                  Dispensé de DRM (SEL_DISPENSE)
                </label>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Notes</Label>
              <textarea value={form.notes} onChange={e => setF('notes', e.target.value)}
                rows={2} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
            </div>

            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => { setShowForm(false); setEditTarget(null); }}>Annuler</Button>
              <Button onClick={handleSave} disabled={!form.annee || !form.mois}>Enregistrer</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Liste */}
      {loading ? (
        <p className="text-muted-foreground text-sm text-center py-12">Chargement…</p>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16">
            <FileBarChart2 className="h-10 w-10 text-muted-foreground/40" />
            <p className="text-muted-foreground">Aucune DRM enregistrée</p>
            <Button onClick={openCreate}><Plus className="h-4 w-4 mr-2" />Créer la première</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {items.map(d => (
            <Card key={d.id} className={cn('overflow-hidden', d.cloture && 'border-green-500/40')}>
              <div className="flex items-center gap-3 px-4 py-3">
                {d.cloture
                  ? <CheckCircle className="h-5 w-5 text-green-500 shrink-0" />
                  : <AlertCircle className="h-5 w-5 text-amber-500 shrink-0" />}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm">
                      {MOIS_LABELS[d.mois]} {d.annee}
                    </span>
                    {d.cloture
                      ? <Badge className="text-xs bg-green-500/15 text-green-700 border-green-500/30">Clôturée le {d.date_cloture}</Badge>
                      : <Badge variant="outline" className="text-xs text-amber-600 border-amber-400">En cours</Badge>}
                    {d.dispense && <Badge variant="secondary" className="text-xs">Dispensé</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    DSA {d.dsa_vt + d.dsa_vm} hL · Vrac {d.vrac_vt + d.vrac_vm} hL ·
                    CRD {d.crd_vt + d.crd_vm} hL · Net {d.net_a_payer.toFixed(2)} €
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {!d.cloture && (
                    <>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(d)}>
                        <Edit className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => handleCloturer(d.id)}>
                        <Lock className="h-3 w-3" />Clôturer
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(d.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
              {/* Détail volumes */}
              <div className="border-t px-4 py-2 bg-muted/20 grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
                {[
                  { label: 'DSA VT', val: d.dsa_vt },
                  { label: 'DSA VM', val: d.dsa_vm },
                  { label: 'Vrac VT', val: d.vrac_vt },
                  { label: 'Vrac VM', val: d.vrac_vm },
                  { label: 'CRD VT', val: d.crd_vt },
                  { label: 'CRD VM', val: d.crd_vm },
                ].map(({ label, val }) => (
                  <div key={label}>
                    <p className="text-xs text-muted-foreground">{label}</p>
                    <p className="text-sm font-medium">{val.toFixed(3)}</p>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
