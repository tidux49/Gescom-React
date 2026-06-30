/**
 * Phase 16 — Certificats Agriculture Biologique / Prolavage
 * Source : FEN_CERTIFICAT.wdw, LISTE_TRAVAUX_CERTIFICAT.wdw
 * Table  : PL_CERTIFICAT / certificats_ab
 *
 * Champs : num_certificat, type_certification (AB|HVE|IGP|AOP),
 *          organisme_certificateur, client, appellation, millesime,
 *          dates validité, lien BL/facture, statut
 */
import { useEffect, useState } from 'react';
import {
  Leaf, Plus, Search, Trash2, Edit, ChevronDown, ChevronUp,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

const API = '/api';

interface Certificat {
  id: string;
  num_certificat: string; num_certificat_provisoire: string;
  type_certification: string; organisme_certificateur: string;
  client_id: string; client_nom: string; code_article: string;
  appellation: string; millesime: number; surface_ha: number;
  date_certification: string; date_debut_validite: string; date_fin_validite: string;
  num_piece_bl: string; num_piece_facture: string;
  chauffeur: string; immat1: string; immat2: string; nom_laveur: string;
  notes: string; statut: string;
}

interface Client { id: string; nom: string; }

const EMPTY: Omit<Certificat, 'id'> = {
  num_certificat: '', num_certificat_provisoire: '',
  type_certification: 'AB', organisme_certificateur: '',
  client_id: '', client_nom: '', code_article: '',
  appellation: '', millesime: new Date().getFullYear(), surface_ha: 0,
  date_certification: '', date_debut_validite: '', date_fin_validite: '',
  num_piece_bl: '', num_piece_facture: '',
  chauffeur: '', immat1: '', immat2: '', nom_laveur: '',
  notes: '', statut: 'actif',
};

const TYPE_COLORS: Record<string, string> = {
  AB: 'bg-green-500/15 text-green-700 border-green-400/40',
  HVE: 'bg-lime-500/15 text-lime-700 border-lime-400/40',
  IGP: 'bg-blue-500/15 text-blue-700 border-blue-400/40',
  AOP: 'bg-purple-500/15 text-purple-700 border-purple-400/40',
};

const STATUT_VARIANTS: Record<string, 'default' | 'secondary' | 'destructive'> = {
  actif: 'default', suspendu: 'secondary', retire: 'destructive',
};

export default function CertificatsPage() {
  const [items, setItems] = useState<Certificat[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStatut, setFilterStatut] = useState('actif');
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<Certificat | null>(null);
  const [form, setForm] = useState({ ...EMPTY });
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const set = (k: string, v: unknown) => setForm(f => ({ ...f, [k]: v }));

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterType) params.set('type_certification', filterType);
      if (filterStatut) params.set('statut', filterStatut);
      if (search) params.set('q', search);
      const r = await fetch(`${API}/certificats?${params}`);
      setItems(await r.json());
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [filterType, filterStatut]);
  useEffect(() => {
    fetch(`${API}/clients?limit=500`).then(r => r.json()).then(d => setClients(d.items || []));
  }, []);

  const handleSave = async () => {
    const url = editTarget ? `${API}/certificats/${editTarget.id}` : `${API}/certificats`;
    const method = editTarget ? 'PUT' : 'POST';
    // Sync client_nom from selected client
    const clientNom = clients.find(c => c.id === form.client_id)?.nom || form.client_nom;
    const payload = { ...form, client_nom: clientNom };
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    if (!r.ok) { const e = await r.json(); alert(e.detail || 'Erreur'); return; }
    setShowForm(false); setEditTarget(null); load();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Supprimer ce certificat ?')) return;
    await fetch(`${API}/certificats/${id}`, { method: 'DELETE' });
    load();
  };

  const openEdit = (c: Certificat) => {
    setEditTarget(c);
    setForm({ ...c });
    setShowForm(true);
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Leaf className="h-6 w-6 text-green-600" />
            Certificats — AB / HVE / IGP / AOP
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Suivi des certifications Agriculture Biologique et autres labels
          </p>
        </div>
        <Button onClick={() => { setEditTarget(null); setForm({ ...EMPTY }); setShowForm(true); }}>
          <Plus className="h-4 w-4 mr-2" />Nouveau certificat
        </Button>
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-40">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="N° certificat, client, appellation…" value={search}
            onChange={e => { setSearch(e.target.value); load(); }} className="pl-9" />
        </div>
        <select value={filterType} onChange={e => setFilterType(e.target.value)}
          className="rounded-md border border-input bg-background px-3 py-2 text-sm">
          <option value="">Tous types</option>
          <option value="AB">AB — Agriculture Biologique</option>
          <option value="HVE">HVE — Haute Valeur Environnementale</option>
          <option value="IGP">IGP</option>
          <option value="AOP">AOP</option>
        </select>
        <select value={filterStatut} onChange={e => setFilterStatut(e.target.value)}
          className="rounded-md border border-input bg-background px-3 py-2 text-sm">
          <option value="">Tous statuts</option>
          <option value="actif">Actifs</option>
          <option value="suspendu">Suspendus</option>
          <option value="retire">Retirés</option>
        </select>
      </div>

      {/* Formulaire */}
      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>{editTarget ? 'Modifier le certificat' : 'Nouveau certificat'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Type + Numéros */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Type certification *</Label>
                <select value={form.type_certification} onChange={e => set('type_certification', e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  <option value="AB">AB — Agriculture Biologique</option>
                  <option value="HVE">HVE</option>
                  <option value="IGP">IGP</option>
                  <option value="AOP">AOP</option>
                  <option value="AUTRE">Autre</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">N° certificat (NumCertificat)</Label>
                <Input value={form.num_certificat} onChange={e => set('num_certificat', e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">N° provisoire (NumCertificatProvisoire)</Label>
                <Input value={form.num_certificat_provisoire} onChange={e => set('num_certificat_provisoire', e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Organisme certificateur</Label>
                <Input value={form.organisme_certificateur} onChange={e => set('organisme_certificateur', e.target.value)} placeholder="Ecocert, Bureau Veritas…" />
              </div>
            </div>

            {/* Client + Produit */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Client</Label>
                <select value={form.client_id} onChange={e => set('client_id', e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  <option value="">— Sélectionner —</option>
                  {clients.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Appellation</Label>
                <Input value={form.appellation} onChange={e => set('appellation', e.target.value)} placeholder="Ex: Côtes du Rhône AOC" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Millésime</Label>
                <Input type="number" value={form.millesime} onChange={e => set('millesime', parseInt(e.target.value) || 0)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Code article</Label>
                <Input value={form.code_article} onChange={e => set('code_article', e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Surface (ha)</Label>
                <Input type="number" step="0.01" value={form.surface_ha} onChange={e => set('surface_ha', parseFloat(e.target.value) || 0)} />
              </div>
            </div>

            {/* Dates */}
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Date certification (DateCertificat)</Label>
                <Input type="date" value={form.date_certification} onChange={e => set('date_certification', e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Début validité</Label>
                <Input type="date" value={form.date_debut_validite} onChange={e => set('date_debut_validite', e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Fin validité</Label>
                <Input type="date" value={form.date_fin_validite} onChange={e => set('date_fin_validite', e.target.value)} />
              </div>
            </div>

            {/* Lien BL/Facture */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">N° BL lié (NumPieceBL)</Label>
                <Input value={form.num_piece_bl} onChange={e => set('num_piece_bl', e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">N° Facture liée (NumpieceFACTURE)</Label>
                <Input value={form.num_piece_facture} onChange={e => set('num_piece_facture', e.target.value)} />
              </div>
            </div>

            {/* Prolavage (FEN_CERTIFICAT) */}
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Prolavage / Véhicule</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Immat. 1 (Immat1)</Label>
                  <Input value={form.immat1} onChange={e => set('immat1', e.target.value.toUpperCase())} className="uppercase" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Immat. 2 (Immat2)</Label>
                  <Input value={form.immat2} onChange={e => set('immat2', e.target.value.toUpperCase())} className="uppercase" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Chauffeur</Label>
                  <Input value={form.chauffeur} onChange={e => set('chauffeur', e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Nom laveur (NomLaveur)</Label>
                  <Input value={form.nom_laveur} onChange={e => set('nom_laveur', e.target.value)} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Statut</Label>
                <select value={form.statut} onChange={e => set('statut', e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  <option value="actif">Actif</option>
                  <option value="suspendu">Suspendu</option>
                  <option value="retire">Retiré</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Notes</Label>
                <Input value={form.notes} onChange={e => set('notes', e.target.value)} />
              </div>
            </div>

            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => { setShowForm(false); setEditTarget(null); }}>Annuler</Button>
              <Button onClick={handleSave}>Enregistrer</Button>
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
            <Leaf className="h-10 w-10 text-muted-foreground/40" />
            <p className="text-muted-foreground">Aucun certificat enregistré</p>
            <Button onClick={() => { setEditTarget(null); setForm({ ...EMPTY }); setShowForm(true); }}>
              <Plus className="h-4 w-4 mr-2" />Créer le premier
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {items.map(cert => (
            <Card key={cert.id} className="overflow-hidden">
              <div className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={() => setExpandedId(expandedId === cert.id ? null : cert.id)}>
                <Badge className={cn('text-xs shrink-0', TYPE_COLORS[cert.type_certification] || 'bg-muted')}>
                  {cert.type_certification}
                </Badge>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-sm truncate">
                      {cert.num_certificat || cert.num_certificat_provisoire || 'N° non renseigné'}
                      {cert.client_nom && ` — ${cert.client_nom}`}
                    </span>
                    <Badge variant={STATUT_VARIANTS[cert.statut] || 'secondary'} className="text-xs shrink-0">
                      {cert.statut}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {cert.appellation}
                    {cert.millesime > 0 && ` · ${cert.millesime}`}
                    {cert.organisme_certificateur && ` · ${cert.organisme_certificateur}`}
                    {cert.date_fin_validite && ` · Valide jusqu'au ${cert.date_fin_validite}`}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button variant="ghost" size="icon" className="h-7 w-7"
                    onClick={e => { e.stopPropagation(); openEdit(cert); }}>
                    <Edit className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive"
                    onClick={e => { e.stopPropagation(); handleDelete(cert.id); }}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                  {expandedId === cert.id ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                </div>
              </div>
              {expandedId === cert.id && (
                <div className="border-t px-4 py-3 bg-muted/20 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div><p className="text-muted-foreground">Certification</p><p className="font-medium">{cert.date_certification || '—'}</p></div>
                  <div><p className="text-muted-foreground">Surface</p><p className="font-medium">{cert.surface_ha > 0 ? `${cert.surface_ha} ha` : '—'}</p></div>
                  <div><p className="text-muted-foreground">BL lié</p><p className="font-medium">{cert.num_piece_bl || '—'}</p></div>
                  <div><p className="text-muted-foreground">Facture liée</p><p className="font-medium">{cert.num_piece_facture || '—'}</p></div>
                  {cert.immat1 && <div><p className="text-muted-foreground">Immat. 1</p><p className="font-medium">{cert.immat1}</p></div>}
                  {cert.chauffeur && <div><p className="text-muted-foreground">Chauffeur</p><p className="font-medium">{cert.chauffeur}</p></div>}
                  {cert.nom_laveur && <div><p className="text-muted-foreground">Laveur</p><p className="font-medium">{cert.nom_laveur}</p></div>}
                  {cert.notes && <div className="col-span-2 sm:col-span-4"><p className="text-muted-foreground">Notes</p><p>{cert.notes}</p></div>}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
