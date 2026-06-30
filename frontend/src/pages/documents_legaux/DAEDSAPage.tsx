/**
 * Phase 16 — DAE / DSA
 * Source : FICHE_DAE.wdw, FICHE_DSA.wdw
 *
 * DAE = Document d'Accompagnement Électronique (export UE + hors UE)
 * DSA = Document Simplifié d'Accompagnement (France uniquement)
 * Les deux partagent la même table (type_doc distingue DAE/DSA).
 *
 * Champs transport, destinataire, livraison, autorités douanières,
 * exonération (DAE uniquement), certificats.
 */
import { useEffect, useState } from 'react';
import {
  FileText, Plus, Search, Trash2, Edit, CheckCircle,
  ChevronDown, ChevronUp, Truck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

const API = '/api';

interface DAEDoc {
  id: string; type_doc: string; type_source: string; num_piece: string;
  num_document: string; num_contrat: string;
  date_expedition: string; heure_expedition: string;
  organisateur_transport: string; mode_transport: string; unite_transport: string;
  immatriculation: string; nom_transporteur: string;
  adr_transporteur: string; cp_transporteur: string; ville_transporteur: string;
  tva_transporteur: string; info_transport: string;
  scelles: boolean; num_scelle: string; info_scelle: string; type_garant: string;
  nom_destinataire: string; adr_destinataire: string; adr_dest_suite: string;
  cp_destinataire: string; ville_destinataire: string; pays_destinataire: string;
  accise_destinataire: string;
  nom_livraison: string; adr_livraison: string; adr_livr_suite: string;
  cp_livraison: string; ville_livraison: string; pays_livraison: string;
  accise_livraison: string;
  autorite_depart: string; autorite_arrivee: string;
  organisme_exempte: boolean; code_etat_membre: string;
  num_certificat_exonere: string; date_certificat_exonere: string;
  type_destination: string; duree_trajet: string; type_duree_trajet: string;
  certificat1: string; certificat2: string; certificat3: string;
  export_ue: boolean; statut: string; notes: string;
}

const EMPTY: Omit<DAEDoc, 'id'> = {
  type_doc: 'DAE', type_source: 'BL', num_piece: '', num_document: '', num_contrat: '',
  date_expedition: '', heure_expedition: '',
  organisateur_transport: '', mode_transport: '', unite_transport: '',
  immatriculation: '', nom_transporteur: '', adr_transporteur: '',
  cp_transporteur: '', ville_transporteur: '', tva_transporteur: '', info_transport: '',
  scelles: false, num_scelle: '', info_scelle: '', type_garant: '',
  nom_destinataire: '', adr_destinataire: '', adr_dest_suite: '',
  cp_destinataire: '', ville_destinataire: '', pays_destinataire: 'FR', accise_destinataire: '',
  nom_livraison: '', adr_livraison: '', adr_livr_suite: '',
  cp_livraison: '', ville_livraison: '', pays_livraison: 'FR', accise_livraison: '',
  autorite_depart: '', autorite_arrivee: '',
  organisme_exempte: false, code_etat_membre: '', num_certificat_exonere: '', date_certificat_exonere: '',
  type_destination: '', duree_trajet: '', type_duree_trajet: 'H',
  certificat1: '', certificat2: '', certificat3: '',
  export_ue: false, statut: 'brouillon', notes: '',
};

const STATUT_VARIANTS: Record<string, 'default' | 'secondary' | 'destructive'> = {
  brouillon: 'secondary', valide: 'default', transmis: 'secondary',
};

// ─── Mode de transport (TABLE_EDI TAB_M10) ────────────────────────────────────
const MODES_TRANSPORT = [
  { code: '1', lib: 'Transport maritime' },
  { code: '2', lib: 'Transport ferroviaire' },
  { code: '3', lib: 'Transport routier' },
  { code: '4', lib: 'Transport aérien' },
  { code: '5', lib: 'Envoi postal' },
  { code: '7', lib: 'Installations de transport fixe' },
  { code: '8', lib: 'Navigation intérieure' },
  { code: '9', lib: 'Propulsion propre' },
];

// ─── Formulaire ───────────────────────────────────────────────────────────────

function DocForm({ initial, onSave, onCancel }: {
  initial: Omit<DAEDoc, 'id'>;
  onSave: (d: Omit<DAEDoc, 'id'>) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState(initial);
  const set = (k: string, v: unknown) => setForm(f => ({ ...f, [k]: v }));
  const isDSA = form.type_doc === 'DSA';

  return (
    <div className="space-y-5">
      {/* Type + Source */}
      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-1">
          <Label className="text-xs">Type *</Label>
          <div className="flex gap-2">
            {['DAE', 'DSA'].map(t => (
              <button key={t} type="button"
                onClick={() => set('type_doc', t)}
                className={cn('flex-1 rounded-md border py-1.5 text-sm font-medium transition-colors',
                  form.type_doc === t ? 'bg-primary text-primary-foreground border-primary' : 'border-input hover:bg-muted')}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Source pièce</Label>
          <select value={form.type_source} onChange={e => set('type_source', e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
            <option value="BL">Bon de livraison</option>
            <option value="FACTURE">Facture</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">N° pièce</Label>
          <Input value={form.num_piece} onChange={e => set('num_piece', e.target.value)} placeholder="Réf. BL / Facture" />
        </div>
      </div>

      {/* Référence document + contrat + expédition */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="space-y-1">
          <Label className="text-xs">N° document</Label>
          <Input value={form.num_document} onChange={e => set('num_document', e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">N° contrat</Label>
          <Input value={form.num_contrat} onChange={e => set('num_contrat', e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Date expédition</Label>
          <Input type="date" value={form.date_expedition} onChange={e => set('date_expedition', e.target.value)} />
        </div>
        {!isDSA && (
          <div className="space-y-1">
            <Label className="text-xs">Heure expédition</Label>
            <Input type="time" value={form.heure_expedition} onChange={e => set('heure_expedition', e.target.value)} />
          </div>
        )}
      </div>

      {/* Transport */}
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1">
          <Truck className="h-3 w-3" />Transport
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Mode de transport</Label>
            <select value={form.mode_transport} onChange={e => set('mode_transport', e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
              <option value="">— Sélectionner —</option>
              {MODES_TRANSPORT.map(m => <option key={m.code} value={m.code}>{m.code} — {m.lib}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Immatriculation</Label>
            <Input value={form.immatriculation} onChange={e => set('immatriculation', e.target.value)}
              placeholder="AA-000-AA" className="uppercase" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Unité transport</Label>
            <Input value={form.unite_transport} onChange={e => set('unite_transport', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Nom transporteur</Label>
            <Input value={form.nom_transporteur} onChange={e => set('nom_transporteur', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">CP</Label>
            <Input value={form.cp_transporteur} onChange={e => set('cp_transporteur', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Ville</Label>
            <Input value={form.ville_transporteur} onChange={e => set('ville_transporteur', e.target.value)} />
          </div>
        </div>
        {!isDSA && (
          <div className="mt-2 grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">N° TVA transporteur</Label>
              <Input value={form.tva_transporteur} onChange={e => set('tva_transporteur', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Informations complémentaires transport</Label>
              <Input value={form.info_transport} onChange={e => set('info_transport', e.target.value)} />
            </div>
          </div>
        )}
        {!isDSA && (
          <div className="mt-2 flex items-center gap-4 flex-wrap">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={form.scelles} onChange={e => set('scelles', e.target.checked)} className="h-3.5 w-3.5" />
              Scellés (INT_SCELLES)
            </label>
            {form.scelles && (
              <div className="flex gap-2 flex-1">
                <Input placeholder="N° scellé" value={form.num_scelle} onChange={e => set('num_scelle', e.target.value)} className="flex-1" />
                <Input placeholder="Info scellé" value={form.info_scelle} onChange={e => set('info_scelle', e.target.value)} className="flex-1" />
              </div>
            )}
            <div className="space-y-0">
              <Label className="text-xs">Type garant</Label>
              <Input value={form.type_garant} onChange={e => set('type_garant', e.target.value)} className="w-32" />
            </div>
          </div>
        )}
      </div>

      {/* Destinataire */}
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Destinataire</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="space-y-1 col-span-2 sm:col-span-3">
            <Label className="text-xs">Nom destinataire</Label>
            <Input value={form.nom_destinataire} onChange={e => set('nom_destinataire', e.target.value)} />
          </div>
          <div className="space-y-1 col-span-2">
            <Label className="text-xs">Adresse</Label>
            <Input value={form.adr_destinataire} onChange={e => set('adr_destinataire', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">CP</Label>
            <Input value={form.cp_destinataire} onChange={e => set('cp_destinataire', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Ville</Label>
            <Input value={form.ville_destinataire} onChange={e => set('ville_destinataire', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Pays</Label>
            <Input value={form.pays_destinataire} onChange={e => set('pays_destinataire', e.target.value.toUpperCase())} maxLength={2} className="uppercase" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">N° ACCISE destinataire</Label>
            <Input value={form.accise_destinataire} onChange={e => set('accise_destinataire', e.target.value)} />
          </div>
        </div>
      </div>

      {/* Lieu de livraison */}
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Lieu de livraison</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="space-y-1 col-span-2 sm:col-span-3">
            <Label className="text-xs">Nom lieu de livraison</Label>
            <Input value={form.nom_livraison} onChange={e => set('nom_livraison', e.target.value)} />
          </div>
          <div className="space-y-1 col-span-2">
            <Label className="text-xs">Adresse</Label>
            <Input value={form.adr_livraison} onChange={e => set('adr_livraison', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">CP</Label>
            <Input value={form.cp_livraison} onChange={e => set('cp_livraison', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Ville</Label>
            <Input value={form.ville_livraison} onChange={e => set('ville_livraison', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Pays</Label>
            <Input value={form.pays_livraison} onChange={e => set('pays_livraison', e.target.value.toUpperCase())} maxLength={2} className="uppercase" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">N° ACCISE lieu livraison</Label>
            <Input value={form.accise_livraison} onChange={e => set('accise_livraison', e.target.value)} />
          </div>
        </div>
      </div>

      {/* Autorités douanières */}
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Autorités douanières</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Bureau de départ (CB_AUTORITE_COMPETENTE_DEPART)</Label>
            <Input value={form.autorite_depart} onChange={e => set('autorite_depart', e.target.value)} placeholder="Code bureau douanier" />
          </div>
          {!isDSA && (
            <div className="space-y-1">
              <Label className="text-xs">Bureau d'arrivée (CB_AUTORITE_COMPETENTE_DESTINATAIRE)</Label>
              <Input value={form.autorite_arrivee} onChange={e => set('autorite_arrivee', e.target.value)} placeholder="Code bureau douanier" />
            </div>
          )}
        </div>
      </div>

      {/* Exonération (DAE uniquement) */}
      {!isDSA && (
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Exonération (DAE)</p>
          <div className="flex flex-wrap items-start gap-4">
            <label className="flex items-center gap-2 text-sm cursor-pointer mt-2">
              <input type="checkbox" checked={form.organisme_exempte}
                onChange={e => set('organisme_exempte', e.target.checked)} className="h-3.5 w-3.5" />
              Organisme exempté
            </label>
            {form.organisme_exempte && (
              <div className="grid grid-cols-3 gap-3 flex-1">
                <div className="space-y-1">
                  <Label className="text-xs">Code État membre</Label>
                  <Input value={form.code_etat_membre} onChange={e => set('code_etat_membre', e.target.value.toUpperCase())} maxLength={2} className="uppercase" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">N° certificat exonération</Label>
                  <Input value={form.num_certificat_exonere} onChange={e => set('num_certificat_exonere', e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Date certificat</Label>
                  <Input type="date" value={form.date_certificat_exonere} onChange={e => set('date_certificat_exonere', e.target.value)} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Destination (DAE) */}
      {!isDSA && (
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Type destination</Label>
            <Input value={form.type_destination} onChange={e => set('type_destination', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Durée trajet</Label>
            <Input type="number" value={form.duree_trajet} onChange={e => set('duree_trajet', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Unité durée</Label>
            <select value={form.type_duree_trajet} onChange={e => set('type_duree_trajet', e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
              <option value="H">Heures</option>
              <option value="D">Jours</option>
            </select>
          </div>
        </div>
      )}

      {/* Certificats */}
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Certificats</p>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Certificat 1</Label>
            <Input value={form.certificat1} onChange={e => set('certificat1', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Certificat 2</Label>
            <Input value={form.certificat2} onChange={e => set('certificat2', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Certificat 3</Label>
            <Input value={form.certificat3} onChange={e => set('certificat3', e.target.value)} />
          </div>
        </div>
      </div>

      {!isDSA && (
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input type="checkbox" checked={form.export_ue} onChange={e => set('export_ue', e.target.checked)} className="h-3.5 w-3.5" />
          Export Union Européenne (INT_EXPORT_UE)
        </label>
      )}

      <div className="space-y-1">
        <Label className="text-xs">Notes</Label>
        <textarea value={form.notes} onChange={e => set('notes', e.target.value)}
          rows={2} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
      </div>

      <div className="flex gap-2 justify-end">
        <Button variant="outline" onClick={onCancel}>Annuler</Button>
        <Button onClick={() => onSave(form)}>Enregistrer</Button>
      </div>
    </div>
  );
}

// ─── Page principale ──────────────────────────────────────────────────────────

export default function DAEDSAPage() {
  const [items, setItems] = useState<DAEDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStatut, setFilterStatut] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<DAEDoc | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterType) params.set('type_doc', filterType);
      if (filterStatut) params.set('statut', filterStatut);
      const r = await fetch(`${API}/dae?${params}`);
      let data: DAEDoc[] = await r.json();
      if (search) {
        const q = search.toLowerCase();
        data = data.filter(d =>
          d.num_piece.toLowerCase().includes(q) ||
          d.nom_destinataire.toLowerCase().includes(q) ||
          d.num_document.toLowerCase().includes(q)
        );
      }
      setItems(data);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [filterType, filterStatut]);

  const handleSave = async (form: Omit<DAEDoc, 'id'>) => {
    const url = editTarget ? `${API}/dae/${editTarget.id}` : `${API}/dae`;
    const method = editTarget ? 'PUT' : 'POST';
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (!r.ok) { const e = await r.json(); alert(e.detail || 'Erreur'); return; }
    setShowForm(false); setEditTarget(null); load();
  };

  const handleValider = async (id: string) => {
    if (!confirm('Valider ce document ?')) return;
    await fetch(`${API}/dae/${id}/valider`, { method: 'POST' });
    load();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Supprimer ce document ?')) return;
    const r = await fetch(`${API}/dae/${id}`, { method: 'DELETE' });
    if (!r.ok) { const e = await r.json(); alert(e.detail || 'Erreur'); return; }
    load();
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileText className="h-6 w-6 text-primary" />
            DAE / DSA — Documents d'accompagnement
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            DAE (export UE/hors UE) · DSA (France) · Liés aux BL et factures
          </p>
        </div>
        <Button onClick={() => { setEditTarget(null); setShowForm(true); }}>
          <Plus className="h-4 w-4 mr-2" />Nouveau document
        </Button>
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-40">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="N° pièce, destinataire…" value={search}
            onChange={e => { setSearch(e.target.value); load(); }} className="pl-9" />
        </div>
        <select value={filterType} onChange={e => setFilterType(e.target.value)}
          className="rounded-md border border-input bg-background px-3 py-2 text-sm">
          <option value="">DAE + DSA</option>
          <option value="DAE">DAE uniquement</option>
          <option value="DSA">DSA uniquement</option>
        </select>
        <select value={filterStatut} onChange={e => setFilterStatut(e.target.value)}
          className="rounded-md border border-input bg-background px-3 py-2 text-sm">
          <option value="">Tous statuts</option>
          <option value="brouillon">Brouillon</option>
          <option value="valide">Validé</option>
          <option value="transmis">Transmis</option>
        </select>
      </div>

      {/* Formulaire */}
      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>{editTarget ? `Modifier ${editTarget.type_doc}` : 'Nouveau DAE / DSA'}</CardTitle>
          </CardHeader>
          <CardContent>
            <DocForm
              initial={editTarget ? { ...editTarget } : { ...EMPTY }}
              onSave={handleSave}
              onCancel={() => { setShowForm(false); setEditTarget(null); }}
            />
          </CardContent>
        </Card>
      )}

      {/* Liste */}
      {loading ? (
        <p className="text-muted-foreground text-sm text-center py-12">Chargement…</p>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16">
            <FileText className="h-10 w-10 text-muted-foreground/40" />
            <p className="text-muted-foreground">Aucun document DAE/DSA</p>
            <Button onClick={() => { setEditTarget(null); setShowForm(true); }}>
              <Plus className="h-4 w-4 mr-2" />Créer le premier
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {items.map(doc => (
            <Card key={doc.id} className="overflow-hidden">
              <div className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={() => setExpandedId(expandedId === doc.id ? null : doc.id)}>
                <Badge variant={doc.type_doc === 'DAE' ? 'default' : 'secondary'} className="text-xs shrink-0 w-10 justify-center">
                  {doc.type_doc}
                </Badge>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-sm truncate">
                      {doc.num_piece || doc.num_document || '—'} · {doc.nom_destinataire || 'Destinataire non renseigné'}
                    </span>
                    <Badge variant={STATUT_VARIANTS[doc.statut] || 'secondary'} className="text-xs shrink-0">
                      {doc.statut}
                    </Badge>
                    {doc.export_ue && <Badge variant="outline" className="text-xs">UE</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {doc.type_source} · {doc.date_expedition || '—'} · {doc.ville_destinataire} {doc.pays_destinataire}
                    {doc.immatriculation && ` · ${doc.immatriculation}`}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {doc.statut === 'brouillon' && (
                    <>
                      <Button variant="ghost" size="icon" className="h-7 w-7"
                        onClick={e => { e.stopPropagation(); setEditTarget(doc); setShowForm(true); }}>
                        <Edit className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="outline" size="sm" className="h-7 text-xs gap-1"
                        onClick={e => { e.stopPropagation(); handleValider(doc.id); }}>
                        <CheckCircle className="h-3 w-3" />Valider
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive"
                        onClick={e => { e.stopPropagation(); handleDelete(doc.id); }}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  )}
                  {expandedId === doc.id ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                </div>
              </div>
              {expandedId === doc.id && (
                <div className="border-t px-4 py-3 bg-muted/20 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div><p className="text-muted-foreground">Transporteur</p><p className="font-medium">{doc.nom_transporteur || '—'}</p></div>
                  <div><p className="text-muted-foreground">Immatriculation</p><p className="font-medium">{doc.immatriculation || '—'}</p></div>
                  <div><p className="text-muted-foreground">ACCISE dest.</p><p className="font-medium">{doc.accise_destinataire || '—'}</p></div>
                  <div><p className="text-muted-foreground">Autorite départ</p><p className="font-medium">{doc.autorite_depart || '—'}</p></div>
                  {doc.certificat1 && <div><p className="text-muted-foreground">Certificat 1</p><p className="font-medium">{doc.certificat1}</p></div>}
                  {doc.certificat2 && <div><p className="text-muted-foreground">Certificat 2</p><p className="font-medium">{doc.certificat2}</p></div>}
                  {doc.notes && <div className="col-span-2 sm:col-span-4"><p className="text-muted-foreground">Notes</p><p>{doc.notes}</p></div>}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
