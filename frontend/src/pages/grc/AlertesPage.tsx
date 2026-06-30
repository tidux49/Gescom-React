/**
 * Phase 15 — Alertes GRC
 * Sources : FICHE_GRC_ALERTE.WDW, LISTE_GRC_ALERTES.WDW, FI_GRC_TDB_ALERTE.wdw
 *
 * Statuts : en_attente | traite | repoussee
 * Priorités : niv1 (urgente) … niv5 (minimale)
 * Multi-clients : TB_ClientsAssocies dans FICHE_GRC_ALERTE.WDW
 * Intervenants : CB_AlerteIntervenant1, TB_Intervenants2 (CB_AlerteIntervenant2)
 * Actions : BT_Traiter, BT_Repousser, MENU_Repousser
 */
import { useEffect, useState } from 'react';
import {
  Bell, Plus, Search, CheckCircle, Clock, AlertTriangle, ChevronDown, ChevronUp,
  Trash2, Edit, Calendar, User,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

const API = '/api';

// ─── types ───────────────────────────────────────────────────────────────────

interface Alerte {
  id: string;
  titre: string;
  descriptif: string;
  date_alerte: string;
  heure_alerte: string;
  priorite: string;
  statut: string;
  intervenant1: string;
  intervenant2: string;
  client_ids: string[];
  archivee: boolean;
  date_traitement?: string;
  intervenant_traitement?: string;
  created_at: string;
}

interface Client { id: string; nom: string; }
interface UtilisateurGRC { id: string; code: string; nom_complet: string; intervenant: boolean; }

// ─── helpers ─────────────────────────────────────────────────────────────────

const PRIORITE_LABELS: Record<string, string> = {
  niv1: 'Urgente', niv2: 'Haute', niv3: 'Normale', niv4: 'Basse', niv5: 'Minimale',
};
const STATUT_LABELS: Record<string, string> = {
  en_attente: 'En attente', traite: 'Traitée', repoussee: 'Repoussée',
};
const PRIORITE_DOT: Record<string, string> = {
  niv1: 'bg-red-500', niv2: 'bg-orange-500', niv3: 'bg-yellow-500',
  niv4: 'bg-blue-400', niv5: 'bg-gray-300',
};
const STATUT_VARIANT: Record<string, 'default' | 'secondary' | 'destructive'> = {
  en_attente: 'default', traite: 'secondary', repoussee: 'secondary',
};

const EMPTY_FORM = {
  titre: '', descriptif: '', date_alerte: '', heure_alerte: '',
  priorite: 'niv3', intervenant1: '', intervenant2: '',
  client_ids: [] as string[], archivee: false,
};

// ─── Formulaire Alerte ────────────────────────────────────────────────────────

function AlerteForm({
  initial, clients, utilisateurs, onSave, onCancel,
}: {
  initial: typeof EMPTY_FORM;
  clients: Client[];
  utilisateurs: UtilisateurGRC[];
  onSave: (data: typeof EMPTY_FORM) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState(initial);
  const set = (k: string, v: string | string[] | boolean) =>
    setForm(f => ({ ...f, [k]: v }));

  const toggleClient = (id: string) => {
    const ids = form.client_ids.includes(id)
      ? form.client_ids.filter(x => x !== id)
      : [...form.client_ids, id];
    set('client_ids', ids);
  };

  const intervenants = utilisateurs.filter(u => u.intervenant);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Titre *</Label>
        <Input value={form.titre} onChange={e => set('titre', e.target.value)} placeholder="Titre de l'alerte" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label>Date</Label>
          <Input type="date" value={form.date_alerte} onChange={e => set('date_alerte', e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Heure</Label>
          <Input type="time" value={form.heure_alerte} onChange={e => set('heure_alerte', e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Priorité</Label>
          <select
            value={form.priorite}
            onChange={e => set('priorite', e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            {Object.entries(PRIORITE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Intervenant 1</Label>
          <select
            value={form.intervenant1}
            onChange={e => set('intervenant1', e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="">— Aucun —</option>
            {intervenants.map(u => (
              <option key={u.code} value={u.code}>{u.nom_complet}</option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label>Intervenant 2</Label>
          <select
            value={form.intervenant2}
            onChange={e => set('intervenant2', e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="">— Aucun —</option>
            {intervenants.map(u => (
              <option key={u.code} value={u.code}>{u.nom_complet}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Descriptif</Label>
        <textarea
          value={form.descriptif}
          onChange={e => set('descriptif', e.target.value)}
          rows={3}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          placeholder="Description de l'alerte…"
        />
      </div>

      {/* TB_ClientsAssocies — multi-sélection */}
      <div className="space-y-2">
        <Label>Clients concernés ({form.client_ids.length} sélectionné{form.client_ids.length !== 1 ? 's' : ''})</Label>
        <div className="border rounded-md max-h-40 overflow-y-auto p-2 space-y-1">
          {clients.slice(0, 200).map(c => (
            <label key={c.id} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-muted/50 px-1 rounded">
              <input
                type="checkbox"
                checked={form.client_ids.includes(c.id)}
                onChange={() => toggleClient(c.id)}
                className="h-3.5 w-3.5"
              />
              <span className="truncate">{c.nom}</span>
            </label>
          ))}
          {clients.length === 0 && (
            <p className="text-xs text-muted-foreground px-1">Aucun client disponible</p>
          )}
        </div>
      </div>

      <div className="flex gap-2 justify-end pt-2">
        <Button variant="outline" onClick={onCancel}>Annuler</Button>
        <Button onClick={() => onSave(form)} disabled={!form.titre}>
          Enregistrer
        </Button>
      </div>
    </div>
  );
}

// ─── Modal repousser ──────────────────────────────────────────────────────────

function RepousserModal({
  alerte,
  onConfirm,
  onCancel,
}: {
  alerte: Alerte;
  onConfirm: (date: string, heure: string) => void;
  onCancel: () => void;
}) {
  const [date, setDate] = useState(alerte.date_alerte || '');
  const [heure, setHeure] = useState(alerte.heure_alerte || '');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <Card className="w-full max-w-sm mx-4">
        <CardHeader>
          <CardTitle className="text-base">Repousser l'alerte</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Nouvelle date</Label>
            <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Nouvelle heure</Label>
            <Input type="time" value={heure} onChange={e => setHeure(e.target.value)} />
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" size="sm" onClick={onCancel}>Annuler</Button>
            <Button size="sm" onClick={() => onConfirm(date, heure)}>Repousser</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Page principale ──────────────────────────────────────────────────────────

export default function AlertesPage() {
  const [alertes, setAlertes] = useState<Alerte[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [utilisateurs, setUtilisateurs] = useState<UtilisateurGRC[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatut, setFilterStatut] = useState('');
  const [filterPriorite, setFilterPriorite] = useState('');
  const [showArchivees, setShowArchivees] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<Alerte | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [repousserTarget, setRepousserTarget] = useState<Alerte | null>(null);

  const load = async (
    q = search, statut = filterStatut,
    priorite = filterPriorite, archivee = showArchivees,
  ) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (q) params.set('q', q);
      if (statut) params.set('statut', statut);
      if (priorite) params.set('priorite', priorite);
      params.set('archivee', String(archivee));
      const r = await fetch(`${API}/grc/alertes?${params}`);
      const data = await r.json();
      setAlertes(data.items || []);
      setTotal(data.total || 0);
    } finally { setLoading(false); }
  };

  useEffect(() => {
    load();
    fetch(`${API}/clients?limit=500`).then(r => r.json()).then(d => setClients(d.items || []));
    fetch(`${API}/grc/utilisateurs?intervenant=true`).then(r => r.json()).then(d => setUtilisateurs(d || []));
  }, []);

  const handleSave = async (form: typeof EMPTY_FORM) => {
    const url = editTarget ? `${API}/grc/alertes/${editTarget.id}` : `${API}/grc/alertes`;
    const method = editTarget ? 'PUT' : 'POST';
    const r = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (!r.ok) return;
    setShowForm(false);
    setEditTarget(null);
    load();
  };

  const handleTraiter = async (id: string) => {
    await fetch(`${API}/grc/alertes/${id}/traiter`, { method: 'POST' });
    load();
  };

  const handleRepousser = async (id: string, date: string, heure: string) => {
    const params = new URLSearchParams();
    if (date) params.set('nouvelle_date', date);
    if (heure) params.set('nouvelle_heure', heure);
    await fetch(`${API}/grc/alertes/${id}/repousser?${params}`, { method: 'POST' });
    setRepousserTarget(null);
    load();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Supprimer cette alerte ?')) return;
    await fetch(`${API}/grc/alertes/${id}`, { method: 'DELETE' });
    load();
  };

  const getClientNames = (ids: string[]) =>
    ids.map(id => clients.find(c => c.id === id)?.nom || id).join(', ');

  const formInitial = editTarget
    ? {
        titre: editTarget.titre,
        descriptif: editTarget.descriptif,
        date_alerte: editTarget.date_alerte,
        heure_alerte: editTarget.heure_alerte,
        priorite: editTarget.priorite,
        intervenant1: editTarget.intervenant1,
        intervenant2: editTarget.intervenant2,
        client_ids: editTarget.client_ids,
        archivee: editTarget.archivee,
      }
    : { ...EMPTY_FORM };

  const urgentes = alertes.filter(a => a.priorite === 'niv1' && a.statut === 'en_attente').length;

  return (
    <div className="p-4 sm:p-6 space-y-6 animate-fade-in">
      {/* Hero */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Bell className="h-6 w-6 text-primary" />
            Alertes GRC
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {total} alerte{total !== 1 ? 's' : ''}
            {urgentes > 0 && (
              <span className="ml-2 text-red-600 font-medium">
                · {urgentes} urgente{urgentes !== 1 ? 's' : ''}
              </span>
            )}
          </p>
        </div>
        <Button onClick={() => { setEditTarget(null); setShowForm(true); }}>
          <Plus className="h-4 w-4 mr-2" />Nouvelle alerte
        </Button>
      </div>

      {/* Filtres */}
      <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher…"
            value={search}
            onChange={e => { setSearch(e.target.value); load(e.target.value, filterStatut, filterPriorite, showArchivees); }}
            className="pl-9"
          />
        </div>
        <select
          value={filterStatut}
          onChange={e => { setFilterStatut(e.target.value); load(search, e.target.value, filterPriorite, showArchivees); }}
          className="rounded-md border border-input bg-background px-3 py-2 text-sm"
        >
          <option value="">Tous les statuts</option>
          {Object.entries(STATUT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select
          value={filterPriorite}
          onChange={e => { setFilterPriorite(e.target.value); load(search, filterStatut, e.target.value, showArchivees); }}
          className="rounded-md border border-input bg-background px-3 py-2 text-sm"
        >
          <option value="">Toutes priorités</option>
          {Object.entries(PRIORITE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={showArchivees}
            onChange={e => { setShowArchivees(e.target.checked); load(search, filterStatut, filterPriorite, e.target.checked); }}
            className="h-4 w-4"
          />
          Inclure archivées
        </label>
      </div>

      {/* Formulaire */}
      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {editTarget ? 'Modifier l\'alerte' : 'Nouvelle alerte GRC'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <AlerteForm
              initial={formInitial as typeof EMPTY_FORM}
              clients={clients}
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
      ) : alertes.length === 0 ? (
        <Card className="py-16 text-center">
          <Bell className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
          <p className="text-muted-foreground">Aucune alerte</p>
          <Button className="mt-4" onClick={() => { setEditTarget(null); setShowForm(true); }}>
            <Plus className="h-4 w-4 mr-2" />Créer la première
          </Button>
        </Card>
      ) : (
        <div className="space-y-2">
          {alertes.map(al => (
            <Card key={al.id} className={cn(
              'overflow-hidden',
              al.statut === 'traite' && 'opacity-60',
            )}>
              <div
                className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={() => setExpandedId(expandedId === al.id ? null : al.id)}
              >
                {/* Priorité dot */}
                <span className={cn('h-2.5 w-2.5 rounded-full shrink-0', PRIORITE_DOT[al.priorite] || 'bg-gray-300')} />

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-sm truncate">{al.titre}</span>
                    <Badge variant={STATUT_VARIANT[al.statut] || 'secondary'} className="text-xs shrink-0">
                      {STATUT_LABELS[al.statut] || al.statut}
                    </Badge>
                    <Badge variant="outline" className="text-xs shrink-0">
                      {PRIORITE_LABELS[al.priorite] || al.priorite}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {al.date_alerte}{al.heure_alerte && ` ${al.heure_alerte}`}
                    {al.client_ids.length > 0 && ` · ${al.client_ids.length} client${al.client_ids.length !== 1 ? 's' : ''}`}
                    {al.intervenant1 && ` · ${al.intervenant1}`}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {al.statut === 'en_attente' && (
                    <>
                      <Button
                        variant="ghost" size="icon" className="h-7 w-7 text-green-600"
                        title="Marquer traitée"
                        onClick={e => { e.stopPropagation(); handleTraiter(al.id); }}
                      >
                        <CheckCircle className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost" size="icon" className="h-7 w-7 text-orange-500"
                        title="Repousser"
                        onClick={e => { e.stopPropagation(); setRepousserTarget(al); }}
                      >
                        <Clock className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  )}
                  <Button
                    variant="ghost" size="icon" className="h-7 w-7"
                    onClick={e => { e.stopPropagation(); setEditTarget(al); setShowForm(true); setExpandedId(null); }}
                  >
                    <Edit className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost" size="icon" className="h-7 w-7 text-destructive"
                    onClick={e => { e.stopPropagation(); handleDelete(al.id); }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                  {expandedId === al.id
                    ? <ChevronUp className="h-4 w-4 text-muted-foreground" />
                    : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                </div>
              </div>

              {expandedId === al.id && (
                <div className="border-t px-4 py-3 bg-muted/20 space-y-2">
                  {al.client_ids.length > 0 && (
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <User className="h-3 w-3" />
                      <span className="font-medium">Clients :</span> {getClientNames(al.client_ids)}
                    </p>
                  )}
                  {al.descriptif && (
                    <p className="text-sm whitespace-pre-wrap">{al.descriptif}</p>
                  )}
                  {al.intervenant2 && (
                    <p className="text-xs text-muted-foreground">
                      Intervenant 2 : <span className="font-medium text-foreground">{al.intervenant2}</span>
                    </p>
                  )}
                  {al.statut === 'traite' && al.date_traitement && (
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      Traité le {al.date_traitement}
                      {al.intervenant_traitement && ` par ${al.intervenant_traitement}`}
                    </p>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Modal repousser */}
      {repousserTarget && (
        <RepousserModal
          alerte={repousserTarget}
          onConfirm={(date, heure) => handleRepousser(repousserTarget.id, date, heure)}
          onCancel={() => setRepousserTarget(null)}
        />
      )}
    </div>
  );
}
