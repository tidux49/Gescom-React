/**
 * Phase 15 — GRC Historique contacts clients
 * Miroir de FEN_GRC_Historique.wdw / FICHE_GRC_EVENEMENT.WDW
 *
 * Statuts (CP_GRC.wdg) : en_cours | termine | mail_prepare | mail_transmis | mail_erreur
 * Priorités             : niv1 … niv5
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MessageSquare, Plus, Search, Filter, Trash2, Edit, Clock, CheckCircle,
  Mail, AlertCircle, ChevronDown, ChevronUp,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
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
  statut: string;
  priorite: string;
  moyen_commu: string;
  date_evenement: string;
  resolution: string;
  assigne_a: string;
  created_at: string;
}

interface Client { id: string; nom: string; email: string; }

// ─── helpers ─────────────────────────────────────────────────────────────────

const STATUT_LABELS: Record<string, string> = {
  en_cours: 'En cours', termine: 'Terminé',
  mail_prepare: 'Mail préparé', mail_transmis: 'Mail transmis', mail_erreur: 'Erreur mail',
};
const STATUT_VARIANTS: Record<string, 'default' | 'secondary' | 'destructive'> = {
  en_cours: 'default', termine: 'secondary',
  mail_prepare: 'secondary', mail_transmis: 'secondary', mail_erreur: 'destructive',
};
const PRIORITE_COLORS: Record<string, string> = {
  niv1: 'text-red-600', niv2: 'text-orange-500', niv3: 'text-yellow-600',
  niv4: 'text-blue-500', niv5: 'text-gray-400',
};

// ─── Formulaire événement ─────────────────────────────────────────────────────

const EMPTY_FORM = {
  client_id: '', titre: '', description: '', type_event: '',
  statut: 'en_cours', priorite: 'niv3', moyen_commu: 'MAIL',
  date_evenement: '', resolution: '', assigne_a: '',
};

function EvenementForm({
  initial, clients, onSave, onCancel,
}: {
  initial: typeof EMPTY_FORM;
  clients: Client[];
  onSave: (data: typeof EMPTY_FORM) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState(initial);
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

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

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label>Type</Label>
          <Input value={form.type_event} onChange={e => set('type_event', e.target.value)} placeholder="Appel, RDV, Email…" />
        </div>
        <div className="space-y-2">
          <Label>Moyen</Label>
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
        <div className="space-y-2">
          <Label>Date</Label>
          <Input type="date" value={form.date_evenement} onChange={e => set('date_evenement', e.target.value)} />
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
            {['niv1','niv2','niv3','niv4','niv5'].map(n => (
              <option key={n} value={n}>
                {n === 'niv1' ? 'Urgente' : n === 'niv2' ? 'Haute' : n === 'niv3' ? 'Normale' : n === 'niv4' ? 'Basse' : 'Minimale'}
              </option>
            ))}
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

      <div className="space-y-2">
        <Label>Assigné à</Label>
        <Input value={form.assigne_a} onChange={e => set('assigne_a', e.target.value)} placeholder="Nom du responsable" />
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
  const navigate = useNavigate();
  const [events, setEvents] = useState<Evenement[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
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

  const formInitial = editTarget
    ? { ...editTarget }
    : { ...EMPTY_FORM };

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
              initial={formInitial as typeof EMPTY_FORM}
              clients={clients}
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
          <MessageSquare className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
          <p className="text-muted-foreground">Aucun événement GRC</p>
          <Button className="mt-4" onClick={() => { setEditTarget(null); setShowForm(true); }}>
            <Plus className="h-4 w-4 mr-2" />Créer le premier
          </Button>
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
                    {getClientName(ev.client_id)} · {ev.type_event || ev.moyen_commu} · {ev.date_evenement}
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
                  {ev.assigne_a && (
                    <p className="text-xs text-muted-foreground">Assigné à : <span className="font-medium text-foreground">{ev.assigne_a}</span></p>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
