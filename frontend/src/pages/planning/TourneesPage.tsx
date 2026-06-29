/**
 * TourneesPage.tsx — Liste & détail des tournées de livraison.
 * Miroir de FI_TOURNEE.wdw.
 * TABLE_TOURNEE : COL_NUMERO, COL_DATE, COL_CHAUFFEUR, COL_VEHICULE,
 *                 COL_STATUT, COL_NB_BL, COL_POIDS
 */
import { useState, useEffect, useCallback } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  Route, Plus, ChevronLeft, Loader2, AlertCircle,
  Package, Car, CalendarDays, Trash2, CheckCircle2, Clock,
  MapPin,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

/* ─── Types ────────────────────────────────────────────────────────────────── */

interface BLResume {
  id: string;
  reference: string;
  client_nom: string;
  adresse: string;
  poids: number;
  statut: string;
}

interface Tournee {
  id: string;
  numero: string;
  date_tournee: string;
  chauffeur_code: string;
  immatriculation: string;
  statut: string;
  bl_ids: string[];
  nb_bls: number;
  poids_total: number;
  bls?: BLResume[];
  note?: string;
}

/* ─── Constantes ────────────────────────────────────────────────────────────── */

const STATUT_BADGE: Record<string, string> = {
  brouillon:  'secondary',
  confirmee:  'outline',
  en_cours:   'outline',
  livree:     'outline',
  annulee:    'destructive',
};

const STATUT_LABEL: Record<string, string> = {
  brouillon:  'Brouillon',
  confirmee:  'Confirmée',
  en_cours:   'En cours',
  livree:     'Livrée',
  annulee:    'Annulée',
};

const STATUT_COLOR: Record<string, string> = {
  brouillon: 'text-muted-foreground',
  confirmee: 'text-blue-700',
  en_cours:  'text-yellow-700',
  livree:    'text-green-700',
  annulee:   'text-destructive',
};

function fmtFr(iso: string) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

/* ═══════════════════════════════════════════════════════════════════════════
   LISTE
══════════════════════════════════════════════════════════════════════════ */

export function TourneeList() {
  const [items, setItems]       = useState<Tournee[]>([]);
  const [total, setTotal]       = useState(0);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');
  const [statut, setStatut]     = useState('');
  const [dateDebut, setDateDebut] = useState('');
  const [dateFin, setDateFin]   = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const qs = new URLSearchParams();
    if (statut)    qs.set('statut', statut);
    if (dateDebut) qs.set('date_debut', dateDebut);
    if (dateFin)   qs.set('date_fin', dateFin);
    try {
      const r = await fetch(`/api/tournees?${qs}`);
      if (!r.ok) throw new Error(await r.text());
      const d = await r.json();
      setItems(d.items);
      setTotal(d.total);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur réseau');
    } finally {
      setLoading(false);
    }
  }, [statut, dateDebut, dateFin]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="container mx-auto max-w-5xl px-6 py-8 space-y-6 animate-fade-in">
      {/* En-tête */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Route className="h-6 w-6 text-primary" />
            Tournées de livraison
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {total} tournée{total > 1 ? 's' : ''} — FI_TOURNEE
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to="/planning"><CalendarDays className="h-4 w-4 mr-1.5" />Planning</Link>
          </Button>
          <Button size="sm" asChild>
            <Link to="/planning/tournees/new"><Plus className="h-4 w-4 mr-1.5" />Nouvelle tournée</Link>
          </Button>
        </div>
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap gap-3">
        <div className="flex gap-2 items-center">
          <Label className="text-xs">De</Label>
          <Input type="date" className="w-36 h-8 text-xs" value={dateDebut} onChange={e => setDateDebut(e.target.value)} />
          <Label className="text-xs">À</Label>
          <Input type="date" className="w-36 h-8 text-xs" value={dateFin} onChange={e => setDateFin(e.target.value)} />
        </div>
        <select
          className="h-8 rounded-md border border-input bg-background px-2 text-xs"
          value={statut}
          onChange={e => setStatut(e.target.value)}
        >
          <option value="">Tous les statuts</option>
          {Object.entries(STATUT_LABEL).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <Button size="sm" variant="outline" className="h-8 text-xs" onClick={load}>Filtrer</Button>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
          <AlertCircle className="h-4 w-4 shrink-0" />{error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 gap-3">
            <Route className="h-10 w-10 text-muted-foreground/40" />
            <p className="text-muted-foreground">Aucune tournée trouvée</p>
            <Button size="sm" asChild>
              <Link to="/planning/tournees/new"><Plus className="h-4 w-4 mr-1.5" />Créer une tournée</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map(t => (
            <Link key={t.id} to={`/planning/tournees/${t.id}`}>
              <Card className="hover:border-primary/40 transition-colors cursor-pointer">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10')}>
                        <Route className="h-4 w-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm">{t.numero}</div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5 flex-wrap">
                          <span className="flex items-center gap-1"><CalendarDays className="h-3 w-3" />{fmtFr(t.date_tournee)}</span>
                          <span className="flex items-center gap-1"><Car className="h-3 w-3" />{t.chauffeur_code}</span>
                          {t.immatriculation && <span>{t.immatriculation}</span>}
                          <span className="flex items-center gap-1"><Package className="h-3 w-3" />{t.nb_bls} BL</span>
                          {t.poids_total > 0 && <span>{t.poids_total.toFixed(1)} kg</span>}
                        </div>
                      </div>
                    </div>
                    <Badge
                      variant={STATUT_BADGE[t.statut] as 'secondary' | 'outline' | 'destructive'}
                      className={cn('shrink-0', STATUT_COLOR[t.statut])}
                    >
                      {STATUT_LABEL[t.statut] ?? t.statut}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   FORMULAIRE CRÉATION
══════════════════════════════════════════════════════════════════════════ */

export function TourneeForm() {
  const navigate = useNavigate();
  const [chauffeurs, setChauffeurs] = useState<{ code: string; nom: string; prenom: string }[]>([]);
  const [vehicules, setVehicules]   = useState<{ immatriculation: string; type_vehicule: string }[]>([]);
  const [blsDispo, setBlsDispo]     = useState<{
    id: string; reference: string; client_nom: string; date_bl: string; ville: string; poids: number
  }[]>([]);
  const [form, setForm] = useState({
    date_tournee: new Date().toISOString().slice(0, 10),
    chauffeur_code: '',
    immatriculation: '',
    note: '',
  });
  const [selectedBls, setSelectedBls] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');

  useEffect(() => {
    Promise.all([
      fetch('/api/chauffeurs?actif=true').then(r => r.json()),
      fetch('/api/vehicules?actif=true').then(r => r.json()),
      fetch('/api/planning/bls-disponibles').then(r => r.json()),
    ]).then(([c, v, b]) => {
      setChauffeurs(c);
      setVehicules(v);
      setBlsDispo(b);
    }).catch(() => {});
  }, []);

  function toggleBl(id: string) {
    setSelectedBls(prev => {
      const s = new Set(prev);
      s.has(id) ? s.delete(id) : s.add(id);
      return s;
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.chauffeur_code) { setError('Sélectionnez un chauffeur.'); return; }
    if (selectedBls.size === 0) { setError('Sélectionnez au moins un bon de livraison.'); return; }
    setSaving(true);
    setError('');
    try {
      const r = await fetch('/api/tournees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, bl_ids: Array.from(selectedBls) }),
      });
      if (!r.ok) {
        const d = await r.json();
        throw new Error(d.detail ?? 'Erreur');
      }
      const created = await r.json();
      navigate(`/planning/tournees/${created.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="container mx-auto max-w-3xl px-6 py-8 space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/planning/tournees"><ChevronLeft className="h-4 w-4" /></Link>
        </Button>
        <h1 className="text-xl font-bold">Nouvelle tournée</h1>
      </div>

      <form onSubmit={submit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Paramètres de la tournée</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Date de tournée *</Label>
                <Input
                  type="date"
                  value={form.date_tournee}
                  onChange={e => setForm(f => ({ ...f, date_tournee: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Chauffeur *</Label>
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value={form.chauffeur_code}
                  onChange={e => setForm(f => ({ ...f, chauffeur_code: e.target.value }))}
                  required
                >
                  <option value="">-- Sélectionner --</option>
                  {chauffeurs.map(c => (
                    <option key={c.code} value={c.code}>{c.nom} {c.prenom} ({c.code})</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>Véhicule (immatriculation)</Label>
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value={form.immatriculation}
                  onChange={e => setForm(f => ({ ...f, immatriculation: e.target.value }))}
                >
                  <option value="">-- Aucun --</option>
                  {vehicules.map(v => (
                    <option key={v.immatriculation} value={v.immatriculation}>
                      {v.immatriculation} {v.type_vehicule && `— ${v.type_vehicule}`}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>Note</Label>
                <Input
                  placeholder="Remarque interne…"
                  value={form.note}
                  onChange={e => setForm(f => ({ ...f, note: e.target.value }))}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Sélection BL */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Bons de livraison à affecter</CardTitle>
            <CardDescription>
              Sélectionnez les BL à inclure dans cette tournée ({selectedBls.size} sélectionné(s))
            </CardDescription>
          </CardHeader>
          <CardContent>
            {blsDispo.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">Aucun BL disponible</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {blsDispo.map(bl => (
                  <label
                    key={bl.id}
                    className={cn(
                      'flex items-center gap-3 rounded-lg border p-3 cursor-pointer transition-colors',
                      selectedBls.has(bl.id)
                        ? 'border-primary bg-primary/5'
                        : 'hover:bg-muted/50',
                    )}
                  >
                    <input
                      type="checkbox"
                      className="shrink-0"
                      checked={selectedBls.has(bl.id)}
                      onChange={() => toggleBl(bl.id)}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium">{bl.reference}</div>
                      <div className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                        <span>{bl.client_nom}</span>
                        {bl.ville && <span className="flex items-center gap-0.5"><MapPin className="h-3 w-3" />{bl.ville}</span>}
                        <span>{fmtFr(bl.date_bl)}</span>
                        {bl.poids > 0 && <span>{bl.poids.toFixed(1)} kg</span>}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {error && (
          <div className="flex items-center gap-2 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />{error}
          </div>
        )}

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" asChild>
            <Link to="/planning/tournees">Annuler</Link>
          </Button>
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            Créer la tournée
          </Button>
        </div>
      </form>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   DÉTAIL TOURNÉE
══════════════════════════════════════════════════════════════════════════ */

export function TourneeDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [tournee, setTournee]   = useState<Tournee | null>(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [deleting, setDeleting] = useState(false);
  const [updStatut, setUpdStatut] = useState('');
  const [saving, setSaving]     = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const r = await fetch(`/api/tournees/${id}`);
      if (!r.ok) throw new Error('Tournée introuvable');
      setTournee(await r.json());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  async function changeStatut() {
    if (!updStatut || !id) return;
    setSaving(true);
    try {
      const r = await fetch(`/api/tournees/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ statut: updStatut }),
      });
      if (!r.ok) { const d = await r.json(); throw new Error(d.detail); }
      await load();
      setUpdStatut('');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setSaving(false);
    }
  }

  async function deleteTournee() {
    if (!id || !confirm('Supprimer cette tournée ?')) return;
    setDeleting(true);
    try {
      const r = await fetch(`/api/tournees/${id}`, { method: 'DELETE' });
      if (!r.ok) { const d = await r.json(); throw new Error(d.detail); }
      navigate('/planning/tournees');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur');
      setDeleting(false);
    }
  }

  if (loading) return (
    <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
  );
  if (!tournee) return (
    <div className="container mx-auto max-w-3xl px-6 py-8">
      <p className="text-destructive">{error || 'Tournée introuvable'}</p>
    </div>
  );

  const canDelete = ['brouillon', 'annulee'].includes(tournee.statut);

  return (
    <div className="container mx-auto max-w-3xl px-6 py-8 space-y-6 animate-fade-in">
      {/* En-tête */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/planning/tournees"><ChevronLeft className="h-4 w-4" /></Link>
          </Button>
          <div>
            <h1 className="text-xl font-bold">{tournee.numero}</h1>
            <p className="text-sm text-muted-foreground">
              {fmtFr(tournee.date_tournee)} — {tournee.nb_bls} BL — {tournee.poids_total.toFixed(1)} kg
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={STATUT_BADGE[tournee.statut] as 'secondary' | 'outline' | 'destructive'}
                 className={STATUT_COLOR[tournee.statut]}>
            {STATUT_LABEL[tournee.statut] ?? tournee.statut}
          </Badge>
          {canDelete && (
            <Button variant="destructive" size="sm" onClick={deleteTournee} disabled={deleting}>
              <Trash2 className="h-4 w-4 mr-1.5" />
              Supprimer
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
          <AlertCircle className="h-4 w-4 shrink-0" />{error}
        </div>
      )}

      {/* Infos */}
      <Card>
        <CardHeader><CardTitle className="text-base">Détails</CardTitle></CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <div><dt className="text-muted-foreground">Chauffeur</dt><dd className="font-medium flex items-center gap-1.5 mt-0.5"><Car className="h-4 w-4 text-primary" />{tournee.chauffeur_code}</dd></div>
            {tournee.immatriculation && <div><dt className="text-muted-foreground">Véhicule</dt><dd className="font-medium mt-0.5">{tournee.immatriculation}</dd></div>}
            <div><dt className="text-muted-foreground">Bons de livraison</dt><dd className="font-medium flex items-center gap-1 mt-0.5"><Package className="h-4 w-4 text-primary" />{tournee.nb_bls}</dd></div>
            <div><dt className="text-muted-foreground">Poids total</dt><dd className="font-medium mt-0.5">{tournee.poids_total.toFixed(2)} kg</dd></div>
            {tournee.note && <div className="col-span-2"><dt className="text-muted-foreground">Note</dt><dd className="mt-0.5">{tournee.note}</dd></div>}
          </dl>
        </CardContent>
      </Card>

      {/* Changement statut */}
      {tournee.statut !== 'livree' && tournee.statut !== 'annulee' && (
        <Card>
          <CardHeader><CardTitle className="text-base">Changer le statut</CardTitle></CardHeader>
          <CardContent className="flex items-center gap-3">
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm flex-1"
              value={updStatut}
              onChange={e => setUpdStatut(e.target.value)}
            >
              <option value="">-- Sélectionner --</option>
              {Object.entries(STATUT_LABEL)
                .filter(([k]) => k !== tournee.statut)
                .map(([k, v]) => <option key={k} value={k}>{v}</option>)
              }
            </select>
            <Button size="sm" onClick={changeStatut} disabled={!updStatut || saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-1.5" />}
              Appliquer
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Liste BL */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Package className="h-4 w-4" />
            Bons de livraison ({tournee.nb_bls})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {(!tournee.bls || tournee.bls.length === 0) ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Aucun BL</p>
          ) : (
            <div className="space-y-2">
              {tournee.bls.map(bl => (
                <div key={bl.id} className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <div className="text-sm font-medium">{bl.reference}</div>
                    <div className="text-xs text-muted-foreground flex items-center gap-2">
                      <span>{bl.client_nom}</span>
                      {bl.adresse && <span className="flex items-center gap-0.5"><MapPin className="h-3 w-3" />{bl.adresse}</span>}
                      {bl.poids > 0 && <span>{bl.poids.toFixed(1)} kg</span>}
                    </div>
                  </div>
                  <Badge variant="secondary" className="text-xs">{bl.statut}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="text-xs text-muted-foreground flex items-center gap-1">
        <Clock className="h-3 w-3" />
        Numéro : {tournee.numero}
      </div>
    </div>
  );
}
