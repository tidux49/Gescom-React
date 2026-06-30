/**
 * Phase 15 — Campagnes Mail & SMS
 * Miroir de FEN_CampagneMail.wdw et FEN_CampagneSMS.wdw
 */
import { useEffect, useState } from 'react';
import { Mail, MessageSquare, Plus, Send, Trash2, Edit, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

const API = '/api';

type Tab = 'mail' | 'sms';

const STATUT_VARIANTS: Record<string, 'default' | 'secondary' | 'destructive'> = {
  brouillon: 'secondary', en_cours: 'default', termine: 'secondary', erreur: 'destructive',
};
const STATUT_LABELS: Record<string, string> = {
  brouillon: 'Brouillon', en_cours: 'En cours', termine: 'Envoyée', erreur: 'Erreur',
};

// ─── Campagne Mail ────────────────────────────────────────────────────────────

interface CampagneMail {
  id: string; nom: string; sujet: string; corps_html: string;
  expediteur_nom: string; expediteur_email: string;
  client_ids: string[]; filtre_famille: string;
  statut: string; nb_envoyes: number; nb_erreurs: number;
  date_envoi: string | null; created_at: string;
}

const EMPTY_MAIL = { nom: '', sujet: '', corps_html: '', expediteur_nom: '', expediteur_email: '', client_ids: [] as string[], filtre_famille: '' };

function MailList() {
  const [items, setItems] = useState<CampagneMail[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<CampagneMail | null>(null);
  const [form, setForm] = useState(EMPTY_MAIL);
  const [loading, setLoading] = useState(true);

  const load = async (q = search) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (q) params.set('q', q);
      const r = await fetch(`${API}/campagnes-mail?${params}`);
      const d = await r.json();
      setItems(d.items || []); setTotal(d.total || 0);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const openForm = (c?: CampagneMail) => {
    setEditTarget(c || null);
    setForm(c ? { nom: c.nom, sujet: c.sujet, corps_html: c.corps_html, expediteur_nom: c.expediteur_nom, expediteur_email: c.expediteur_email, client_ids: c.client_ids, filtre_famille: c.filtre_famille } : EMPTY_MAIL);
    setShowForm(true);
  };

  const save = async () => {
    const url = editTarget ? `${API}/campagnes-mail/${editTarget.id}` : `${API}/campagnes-mail`;
    const method = editTarget ? 'PUT' : 'POST';
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (r.ok) { setShowForm(false); setEditTarget(null); load(); }
  };

  const envoyer = async (id: string) => {
    if (!confirm('Envoyer cette campagne email maintenant ?')) return;
    const r = await fetch(`${API}/campagnes-mail/${id}/envoyer`, { method: 'POST' });
    const d = await r.json();
    alert(d.message || 'Envoyée');
    load();
  };

  const del = async (id: string) => {
    if (!confirm('Supprimer cette campagne ?')) return;
    await fetch(`${API}/campagnes-mail/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Rechercher…" value={search} onChange={e => { setSearch(e.target.value); load(e.target.value); }} className="pl-9" />
        </div>
        <Button onClick={() => openForm()}>
          <Plus className="h-4 w-4 mr-2" />Nouvelle campagne
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader><CardTitle>{editTarget ? 'Modifier' : 'Nouvelle campagne email'}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2"><Label>Nom *</Label><Input value={form.nom} onChange={e => setForm(f => ({ ...f, nom: e.target.value }))} /></div>
              <div className="space-y-2"><Label>Sujet</Label><Input value={form.sujet} onChange={e => setForm(f => ({ ...f, sujet: e.target.value }))} /></div>
              <div className="space-y-2"><Label>Expéditeur nom</Label><Input value={form.expediteur_nom} onChange={e => setForm(f => ({ ...f, expediteur_nom: e.target.value }))} /></div>
              <div className="space-y-2"><Label>Expéditeur email</Label><Input type="email" value={form.expediteur_email} onChange={e => setForm(f => ({ ...f, expediteur_email: e.target.value }))} /></div>
            </div>
            <div className="space-y-2">
              <Label>Contenu HTML</Label>
              <textarea value={form.corps_html} onChange={e => setForm(f => ({ ...f, corps_html: e.target.value }))} rows={5} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono" placeholder="<p>Bonjour {{nom}},</p>" />
            </div>
            <div className="space-y-2"><Label>Filtre famille client (optionnel)</Label><Input value={form.filtre_famille} onChange={e => setForm(f => ({ ...f, filtre_famille: e.target.value }))} placeholder="ex: AGRI, DIST…" /></div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => { setShowForm(false); setEditTarget(null); }}>Annuler</Button>
              <Button onClick={save} disabled={!form.nom}>Enregistrer</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <p className="text-muted-foreground text-sm text-center py-8">Chargement…</p>
      ) : items.length === 0 ? (
        <Card className="py-12 text-center">
          <Mail className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
          <p className="text-muted-foreground">Aucune campagne email</p>
        </Card>
      ) : (
        <div className="space-y-2">
          {items.map(c => (
            <Card key={c.id}>
              <CardContent className="p-4">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-sm">{c.nom}</span>
                      <Badge variant={STATUT_VARIANTS[c.statut] || 'secondary'} className="text-xs">{STATUT_LABELS[c.statut] || c.statut}</Badge>
                    </div>
                    {c.sujet && <p className="text-xs text-muted-foreground mt-1 truncate">Sujet : {c.sujet}</p>}
                    {c.statut === 'termine' && (
                      <p className="text-xs text-green-600 mt-1">{c.nb_envoyes} destinataire{c.nb_envoyes !== 1 ? 's' : ''} · {c.date_envoi?.slice(0, 10)}</p>
                    )}
                  </div>
                  <div className="flex gap-1 shrink-0">
                    {c.statut === 'brouillon' && (
                      <>
                        <Button variant="outline" size="sm" onClick={() => openForm(c)}><Edit className="h-3.5 w-3.5" /></Button>
                        <Button size="sm" onClick={() => envoyer(c.id)}><Send className="h-3.5 w-3.5 mr-1" />Envoyer</Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => del(c.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Campagne SMS ─────────────────────────────────────────────────────────────

interface CampagneSMS {
  id: string; nom: string; expediteur: string; contenu_sms: string;
  client_ids: string[]; filtre_famille: string;
  statut: string; nb_envoyes: number; date_envoi: string | null; created_at: string;
}

const EMPTY_SMS = { nom: '', expediteur: '', contenu_sms: '', client_ids: [] as string[], filtre_famille: '' };

function SMSList() {
  const [items, setItems] = useState<CampagneSMS[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<CampagneSMS | null>(null);
  const [form, setForm] = useState(EMPTY_SMS);
  const [loading, setLoading] = useState(true);

  const load = async (q = search) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (q) params.set('q', q);
      const r = await fetch(`${API}/campagnes-sms?${params}`);
      const d = await r.json();
      setItems(d.items || []); setTotal(d.total || 0);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const openForm = (c?: CampagneSMS) => {
    setEditTarget(c || null);
    setForm(c ? { nom: c.nom, expediteur: c.expediteur, contenu_sms: c.contenu_sms, client_ids: c.client_ids, filtre_famille: c.filtre_famille } : EMPTY_SMS);
    setShowForm(true);
  };

  const save = async () => {
    const url = editTarget ? `${API}/campagnes-sms/${editTarget.id}` : `${API}/campagnes-sms`;
    const method = editTarget ? 'PUT' : 'POST';
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (r.ok) { setShowForm(false); setEditTarget(null); load(); }
  };

  const envoyer = async (id: string) => {
    if (!confirm('Envoyer cette campagne SMS maintenant ?')) return;
    const r = await fetch(`${API}/campagnes-sms/${id}/envoyer`, { method: 'POST' });
    const d = await r.json();
    alert(d.message || 'Envoyée');
    load();
  };

  const del = async (id: string) => {
    if (!confirm('Supprimer cette campagne ?')) return;
    await fetch(`${API}/campagnes-sms/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Rechercher…" value={search} onChange={e => { setSearch(e.target.value); load(e.target.value); }} className="pl-9" />
        </div>
        <Button onClick={() => openForm()}>
          <Plus className="h-4 w-4 mr-2" />Nouvelle campagne SMS
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader><CardTitle>{editTarget ? 'Modifier' : 'Nouvelle campagne SMS'}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* SAI_Nom_de_la_campagne */}
              <div className="space-y-2"><Label>Nom de la campagne *</Label><Input value={form.nom} onChange={e => setForm(f => ({ ...f, nom: e.target.value }))} /></div>
              {/* CB_Votre_nom */}
              <div className="space-y-2"><Label>Expéditeur (11 car. max) *</Label><Input maxLength={11} value={form.expediteur} onChange={e => setForm(f => ({ ...f, expediteur: e.target.value }))} /></div>
            </div>
            {/* SAI_Contenu_Sms */}
            <div className="space-y-2">
              <Label>Contenu SMS ({form.contenu_sms.length}/160)</Label>
              <textarea value={form.contenu_sms} onChange={e => setForm(f => ({ ...f, contenu_sms: e.target.value.slice(0, 160) }))} rows={3} maxLength={160} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" placeholder="Votre message SMS…" />
            </div>
            <div className="space-y-2"><Label>Filtre famille (optionnel)</Label><Input value={form.filtre_famille} onChange={e => setForm(f => ({ ...f, filtre_famille: e.target.value }))} placeholder="ex: AGRI, PRO…" /></div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => { setShowForm(false); setEditTarget(null); }}>Annuler</Button>
              <Button onClick={save} disabled={!form.nom || !form.expediteur || !form.contenu_sms}>Enregistrer</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <p className="text-muted-foreground text-sm text-center py-8">Chargement…</p>
      ) : items.length === 0 ? (
        <Card className="py-12 text-center">
          <MessageSquare className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
          <p className="text-muted-foreground">Aucune campagne SMS</p>
        </Card>
      ) : (
        <div className="space-y-2">
          {items.map(c => (
            <Card key={c.id}>
              <CardContent className="p-4">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-sm">{c.nom}</span>
                      <Badge variant={STATUT_VARIANTS[c.statut] || 'secondary'} className="text-xs">{STATUT_LABELS[c.statut] || c.statut}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">De : {c.expediteur}</p>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">{c.contenu_sms}</p>
                    {c.statut === 'termine' && <p className="text-xs text-green-600 mt-1">{c.nb_envoyes} destinataire{c.nb_envoyes !== 1 ? 's' : ''}</p>}
                  </div>
                  <div className="flex gap-1 shrink-0">
                    {c.statut === 'brouillon' && (
                      <>
                        <Button variant="outline" size="sm" onClick={() => openForm(c)}><Edit className="h-3.5 w-3.5" /></Button>
                        <Button size="sm" onClick={() => envoyer(c.id)}><Send className="h-3.5 w-3.5 mr-1" />Envoyer</Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => del(c.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Page conteneur avec onglets ──────────────────────────────────────────────

export default function CampagnesPage() {
  const [tab, setTab] = useState<Tab>('mail');

  return (
    <div className="p-4 sm:p-6 space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Send className="h-6 w-6 text-primary" />Campagnes marketing
        </h1>
        <p className="text-muted-foreground text-sm mt-1">Gérer vos campagnes email et SMS</p>
      </div>

      {/* Onglets */}
      <div className="flex gap-1 border-b">
        {(['mail', 'sms'] as Tab[]).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              'flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors',
              tab === t ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {t === 'mail' ? <Mail className="h-4 w-4" /> : <MessageSquare className="h-4 w-4" />}
            {t === 'mail' ? 'Email' : 'SMS'}
          </button>
        ))}
      </div>

      {tab === 'mail' ? <MailList /> : <SMSList />}
    </div>
  );
}
