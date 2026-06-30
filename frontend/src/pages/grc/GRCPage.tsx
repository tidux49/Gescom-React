/**
 * Phase 15 — GRC Historique contacts clients
 * Miroir de FEN_GRC_Historique.wdw / FICHE_GRC_EVENEMENT.WDW
 *
 * Statuts (CP_GRC.wdg) : en_cours | termine | mail_prepare | mail_transmis | mail_erreur
 * Priorités             : niv1 … niv5
 * Nouveaux champs       : heure_evenement (SAI_EveHeure), intervenant2 (CB_EveIntervenant2),
 *                         type_intervention_id (lien référentiel)
 */
import { useEffect, useState } from 'react';
import {
  MessageSquare, Plus, Search, Trash2, Edit, ChevronDown, ChevronUp,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

const API = '/api';

// ─── types ───────────────────────────────────────────────────────────────────

interface Evenement {
  id: string;
  client_id: string;
  titre: string;
  description: string;
  type_event: string;
  type_intervention_id: string;
  statut: string;
  priorite: string;
  moyen_commu: string;
  date_evenement: string;
  heure_evenement: string;
  resolution: string;
  assigne_a: string;
  intervenant2: string;
  created_at: string;
}

interface Client { id: string; nom: string; }
interface TypeIntervention { id: string; libelle: string; }
interface UtilisateurGRC { id: string; code: string; nom_complet: string; intervenant: boolean; vendeur: boolean; actif: boolean; }

// ─── helpers ─────────────────────────────────────────────────────────────────

const STATUT_LABELS: Record<string, string> = {
  en_cours: 'En cours', termine: 'Terminé',
  mail_prepare: 'Mail préparé', mail_transmis: 'Mail transmis', mail_erreur: 'Erreur mail',
};
const STATUT_VARIANTS: Record<string, 'default' | 'secondary' | 'destructive'> = {
  en_cours: 'default', termine: 'secondary',
  mail_prepare: 'secondary', mail_transmis: 'secondary', mail_erreur: 'destructive',
};

// ─── Formulaire événement ─────────────────────────────────────────────────────

const EMPTY_FORM = {
  client_id: '', titre: '', description: '', type_event: '',
  type_intervention_id: '',
  statut: 'en_cours', priorite: 'niv3', moyen_commu: 'MAIL',
  date_evenement: '', heure_evenement: '',
  resolution: '', assigne_a: '', intervenant2: '',
};

function EvenementForm({
  initial, clients, typesIntervention, utilisateurs, onSave, onCancel,
}: {
  initial: typeof EMPTY_FORM;
  clients: Client[];
  typesIntervention: TypeIntervention[];
  utilisateurs: UtilisateurGRC[];
  onSave: (data: typeof EMPTY_FORM) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState(initial);
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const intervenants = utilisateurs.filter(u => (u.intervenant || u.vendeur) && u.actif);

  return (
    <div className="space-y-4">
      {/* Client */}
      <div className="space-y-2">
        <Label>Client *</Label>
        <select
          value={form.client_id}
          onChange={e => set('client_id', e.target.value)}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        >
          <option value="">— Sélectionner un client —</option>
          {clients.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
        </select>
      </div>

      <div className="space-y-2">
        <Label>Titre *</Label>
        <Input value={form.titre} onChange={e => set('titre', e.target.value)} placeholder="Objet de l'événement" />
      </div>

      {/* Type d'intervention + Moyen + Date + Heure */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Type d'intervention</Label>
          <select
            value={form.type_intervention_id}
            onChange={e => set('type_intervention_id', e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="">— Aucun —</option>
            {typesIntervention.map(t => <option key={t.id} value={t.id}>{t.libelle}</option>)}
          </select>
        </div>
        <div className="space-y-2">
          <Label>Moyen de communication</Label>
          <select
            value={form.moyen_commu}
            onChange={e => set('moyen_commu', e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="MAIL">Email</option>
            <option value="TEL">Téléphone</option>
            <option value="PUBLI">Publipostage</option>
            <option value="SMS">SMS</option>
            <option value="RDV">RDV physique</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label>Date</Label>
          <Input type="date" value={form.date_evenement} onChange={e => set('date_evenement', e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Heure</Label>
          <Input type="time" value={form.heure_evenement} onChange={e => set('heure_evenement', e.target.value)} placeholder="HH:MM" />
        </div>
        <div className="space-y-2">
          <Label>Type libre</Label>
          <Input value={form.type_event} onChange={e => set('type_event', e.target.value)} placeholder="Optionnel" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Statut</Label>
          <select
            value={form.statut}
            onChange={e => set('statut', e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            {Object.entries(STATUT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="space-y-2">
          <Label>Priorité</Label>
          <select
            value={form.priorite}
            onChange={e => set('priorite', e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="niv1">Urgente (niv1)</option>
            <option value="niv2">Haute (niv2)</option>
            <option value="niv3">Normale (niv3)</option>
            <option value="niv4">Basse (niv4)</option>
            <option value="niv5">Minimale (niv5)</option>
          </select>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Description</Label>
        <textarea
          value={form.description}
          onChange={e => set('description', e.target.value)}
          rows={3}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          placeholder="Détails de l'événement…"
        />
      </div>

      <div className="space-y-2">
        <Label>Résolution</Label>
        <textarea
          value={form.resolution}
          onChange={e => set('resolution', e.target.value)}
          rows={2}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          placeholder="Action prise, résolution…"
        />
      </div>

      {/* Intervenants */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Intervenant principal</Label>
          {intervenants.length > 0 ? (
            <select
              value={form.assigne_a}
              onChange={e => set('assigne_a', e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">— Aucun —</option>
              {intervenants.map(u => <option key={u.code} value={u.nom_complet}>{u.nom_complet}</option>)}
            </select>
          ) : (
            <Input value={form.assigne_a} onChange={e => set('assigne_a', e.target.value)} placeholder="Nom du responsable" />
          )}
        </div>
        <div className="space-y-2">
          <Label>Intervenant 2</Label>
          {intervenants.length > 0 ? (
            <select
              value={form.intervenant2}
              onChange={e => set('intervenant2', e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">— Aucun —</option>
              {intervenants.map(u => <option key={u.code} value={u.nom_complet}>{u.nom_complet}</option>)}
            </select>
          ) : (
            <Input value={form.intervenant2} onChange={e => set('intervenant2', e.target.value)} placeholder="Second intervenant" />
          )}
        </div>
      </div>

      <div className="flex gap-2 justify-end pt-2">
        <Button variant="outline" onClick={onCancel}>Annuler</Button>
        <Button
          onClick={() => onSave(form)}
          disabled={!form.client_id || !form.titre}
        >
          Enregistrer
        </Button>
      </div>
    </div>
  );
}

// ─── Page principale ──────────────────────────────────────────────────────────

export default function GRCPage() {
  const [events, setEvents] = useState<Evenement[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [typesIntervention, setTypesIntervention] = useState<TypeIntervention[]>([]);
  const [utilisateurs, setUtilisateurs] = useState<UtilisateurGRC[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatut, setFilterStatut] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<Evenement | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const load = async (q = search, statut = filterStatut) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (q) params.set('q', q);
      if (statut) params.set('statut', statut);
      const r = await fetch(`${API}/grc/evenements?${params}`);
      const data = await r.json();
      setEvents(data.items || []);
      setTotal(data.total || 0);
    } finally { setLoading(false); }
  };

  useEffect(() => {
    load();
    fetch(`${API}/clients?limit=500`).then(r => r.json()).then(d => setClients(d.items || []));
    fetch(`${API}/grc/types-intervention`).then(r => r.json()).then(d => setTypesIntervention(Array.isArray(d) ? d : []));
    fetch(`${API}/grc/utilisateurs`).then(r => r.json()).then(d => setUtilisateurs(Array.isArray(d) ? d : []));
  }, []);

  const handleSave = async (form: typeof EMPTY_FORM) => {
    const url = editTarget ? `${API}/grc/evenements/${editTarget.id}` : `${API}/grc/evenements`;
    const method = editTarget ? 'PUT' : 'POST';
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (!r.ok) return;
    setShowForm(false);
    setEditTarget(null);
    load();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Supprimer cet événement ?')) return;
    await fetch(`${API}/grc/evenements/${id}`, { method: 'DELETE' });
    load();
  };

  const getClientName = (id: string) => clients.find(c => c.id === id)?.nom || id;
  const getTypeLabel = (id: string) => typesIntervention.find(t => t.id === id)?.libelle || '';

  const formInitial: typeof EMPTY_FORM = editTarget ? {
    client_id: editTarget.client_id,
    titre: editTarget.titre,
    description: editTarget.description,
    type_event: editTarget.type_event,
    type_intervention_id: editTarget.type_intervention_id || '',
    statut: editTarget.statut,
    priorite: editTarget.priorite,
    moyen_commu: editTarget.moyen_commu,
    date_evenement: editTarget.date_evenement,
    heure_evenement: editTarget.heure_evenement || '',
    resolution: editTarget.resolution,
    assigne_a: editTarget.assigne_a,
    intervenant2: editTarget.intervenant2 || '',
  } : { ...EMPTY_FORM };

  return (
    <div className="p-4 sm:p-6 space-y-6 animate-fade-in">
      {/* Hero */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <MessageSquare className="h-6 w-6 text-primary" />
            GRC — Historique contacts
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {total} événement{total !== 1 ? 's' : ''} enregistré{total !== 1 ? 's' : ''}
          </p>
        </div>
        <Button onClick={() => { setEditTarget(null); setShowForm(true); }}>
          <Plus className="h-4 w-4 mr-2" />Nouvel événement
        </Button>
      </div>

      {/* Filtres */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher…"
            value={search}
            onChange={e => { setSearch(e.target.value); load(e.target.value, filterStatut); }}
            className="pl-9"
          />
        </div>
        <select
          value={filterStatut}
          onChange={e => { setFilterStatut(e.target.value); load(search, e.target.value); }}
          className="rounded-md border border-input bg-background px-3 py-2 text-sm"
        >
          <option value="">Tous les statuts</option>
          {Object.entries(STATUT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      {/* Formulaire */}
      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>{editTarget ? 'Modifier l\'événement' : 'Nouvel événement GRC'}</CardTitle>
          </CardHeader>
          <CardContent>
            <EvenementForm
              initial={formInitial}
              clients={clients}
              typesIntervention={typesIntervention}
              utilisateurs={utilisateurs}
              onSave={handleSave}
              onCancel={() => { setShowForm(false); setEditTarget(null); }}
            />
          </CardContent>
        </Card>
      )}

      {/* Liste */}
      {loading ? (
        <p className="text-muted-foreground text-sm text-center py-12">Chargement…</p>
      ) : events.length === 0 ? (
        <Card className="py-16 text-center">
          <CardContent className="flex flex-col items-center gap-3">
            <MessageSquare className="h-10 w-10 text-muted-foreground/40" />
            <p className="text-muted-foreground">Aucun événement GRC</p>
            <Button onClick={() => { setEditTarget(null); setShowForm(true); }}>
              <Plus className="h-4 w-4 mr-2" />Créer le premier
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {events.map(ev => (
            <Card key={ev.id} className="overflow-hidden">
              <div
                className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={() => setExpandedId(expandedId === ev.id ? null : ev.id)}
              >
                {/* Priorité color dot */}
                <span className={cn('h-2 w-2 rounded-full shrink-0', {
                  'bg-red-500': ev.priorite === 'niv1',
                  'bg-orange-500': ev.priorite === 'niv2',
                  'bg-yellow-500': ev.priorite === 'niv3',
                  'bg-blue-400': ev.priorite === 'niv4',
                  'bg-gray-300': ev.priorite === 'niv5',
                })} />

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-sm truncate">{ev.titre}</span>
                    <Badge variant={STATUT_VARIANTS[ev.statut] || 'secondary'} className="text-xs shrink-0">
                      {STATUT_LABELS[ev.statut] || ev.statut}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {getClientName(ev.client_id)}
                    {ev.type_intervention_id && ` · ${getTypeLabel(ev.type_intervention_id)}`}
                    {!ev.type_intervention_id && ev.type_event && ` · ${ev.type_event}`}
                    {` · ${ev.moyen_commu}`}
                    {ev.date_evenement && ` · ${ev.date_evenement}`}
                    {ev.heure_evenement && ` ${ev.heure_evenement}`}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="ghost" size="icon" className="h-7 w-7"
                    onClick={e => { e.stopPropagation(); setEditTarget(ev); setShowForm(true); setExpandedId(null); }}
                  >
                    <Edit className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost" size="icon" className="h-7 w-7 text-destructive"
                    onClick={e => { e.stopPropagation(); handleDelete(ev.id); }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                  {expandedId === ev.id
                    ? <ChevronUp className="h-4 w-4 text-muted-foreground" />
                    : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                </div>
              </div>

              {expandedId === ev.id && (
                <div className="border-t px-4 py-3 bg-muted/20 space-y-2">
                  {ev.description && (
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Description</p>
                      <p className="text-sm mt-0.5 whitespace-pre-wrap">{ev.description}</p>
                    </div>
                  )}
                  {ev.resolution && (
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Résolution</p>
                      <p className="text-sm mt-0.5 whitespace-pre-wrap">{ev.resolution}</p>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                    {ev.assigne_a && (
                      <span>Intervenant 1 : <span className="font-medium text-foreground">{ev.assigne_a}</span></span>
                    )}
                    {ev.intervenant2 && (
                      <span>Intervenant 2 : <span className="font-medium text-foreground">{ev.intervenant2}</span></span>
                    )}
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
