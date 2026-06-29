import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, User, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface Client { id: string; nom: string; }
interface FactureOuverte {
  id: string;
  numero: string;
  date_emission: string;
  date_echeance: string;
  total_ttc: number;
  montant_paye: number;
  restant_a_payer: number;
  statut: string;
}
interface Affectation { [factureId: string]: string; } // factureId → montant saisi

const MODES_PAIEMENT = ['Virement', 'Chèque', 'CB', 'Espèces', 'Prélèvement', 'LCR', 'Autre'];

export default function EncaissementForm() {
  const navigate = useNavigate();

  // Client
  const [clientQ,       setClientQ]       = useState('');
  const [clientResults, setClientResults] = useState<Client[]>([]);
  const [clientId,      setClientId]      = useState('');
  const [clientNom,     setClientNom]     = useState('');
  const clientTimer = useRef<ReturnType<typeof setTimeout>>();

  // Factures ouvertes du client
  const [factures, setFactures] = useState<FactureOuverte[]>([]);
  const [loadingFact, setLoadingFact] = useState(false);

  // Affectations (factureId → montant string)
  const [affectations, setAffectations] = useState<Affectation>({});

  // En-tête encaissement
  const [form, setForm] = useState({
    date_encaissement: new Date().toISOString().split('T')[0],
    mode_paiement:     'Virement',
    reference_banque:  '',
    note:              '',
  });
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  // ── Recherche client
  useEffect(() => {
    clearTimeout(clientTimer.current);
    if (clientQ.length < 2) { setClientResults([]); return; }
    clientTimer.current = setTimeout(async () => {
      const res = await fetch(`/api/clients?q=${encodeURIComponent(clientQ)}&limit=8`);
      const d   = await res.json();
      setClientResults(d.items ?? []);
    }, 250);
  }, [clientQ]);

  // ── Charger factures ouvertes quand client sélectionné
  useEffect(() => {
    if (!clientId) { setFactures([]); setAffectations({}); return; }
    setLoadingFact(true);
    fetch(`/api/encaissements/factures-ouvertes?client_id=${clientId}`)
      .then(r => r.json())
      .then((data: FactureOuverte[]) => {
        setFactures(data);
        // Pré-cocher toutes les factures avec leur restant
        const aff: Affectation = {};
        data.forEach(f => { aff[f.id] = String(f.restant_a_payer); });
        setAffectations(aff);
        setLoadingFact(false);
      })
      .catch(() => setLoadingFact(false));
  }, [clientId]);

  const selectClient = (c: Client) => {
    setClientId(c.id);
    setClientNom(c.nom);
    setClientQ(c.nom);
    setClientResults([]);
  };

  const setAff = (factureId: string, value: string) => {
    setAffectations(a => ({ ...a, [factureId]: value }));
  };

  const toggleFacture = (f: FactureOuverte) => {
    setAffectations(a => {
      const next = { ...a };
      if (next[f.id] !== undefined) {
        delete next[f.id];
      } else {
        next[f.id] = String(f.restant_a_payer);
      }
      return next;
    });
  };

  // Totaux
  const totalAffecte = Object.values(affectations)
    .reduce((s, v) => s + (parseFloat(v) || 0), 0);

  const fmt     = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2 });
  const fmtDate = (s: string) => s ? new Date(s).toLocaleDateString('fr-FR') : '—';

  const isOverdue = (f: FactureOuverte) =>
    f.date_echeance && new Date(f.date_echeance) < new Date();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId)       { setError('Sélectionnez un client');          return; }
    if (totalAffecte <= 0) { setError('Saisissez au moins un montant'); return; }

    setSaving(true); setError('');
    try {
      const payload = {
        client_id:   clientId,
        client_nom:  clientNom,
        ...form,
        affectations: Object.entries(affectations)
          .filter(([, v]) => parseFloat(v) > 0)
          .map(([factureId, v]) => {
            const f = factures.find(x => x.id === factureId)!;
            return {
              facture_id:      factureId,
              facture_numero:  f?.numero ?? '',
              montant_affecte: parseFloat(v),
            };
          }),
      };

      const res = await fetch('/api/encaissements', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(payload),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.detail ?? 'Erreur serveur');
      }
      navigate('/encaissements');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container mx-auto max-w-3xl px-6 py-8 space-y-6 animate-fade-in">

      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/encaissements')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold">Nouveau règlement</h1>
          <p className="text-sm text-muted-foreground">Enregistrer un encaissement client</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">

        {/* Client */}
        <Card>
          <CardHeader><CardTitle className="text-base">Client</CardTitle></CardHeader>
          <CardContent>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher un client…"
                value={clientQ}
                onChange={e => {
                  setClientQ(e.target.value);
                  if (clientId) { setClientId(''); setClientNom(''); setFactures([]); setAffectations({}); }
                }}
                className="pl-9"
              />
              {clientResults.length > 0 && (
                <div className="absolute z-20 w-full bg-background border rounded-md shadow-lg mt-1 max-h-52 overflow-y-auto">
                  {clientResults.map(c => (
                    <button key={c.id} type="button"
                      className="w-full text-left px-4 py-2.5 text-sm hover:bg-muted/60"
                      onClick={() => selectClient(c)}>
                      {c.nom}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {clientId && (
              <p className="text-xs text-green-700 font-medium mt-2 flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />{clientNom} sélectionné
              </p>
            )}
          </CardContent>
        </Card>

        {/* En-tête du règlement */}
        <Card>
          <CardHeader><CardTitle className="text-base">Informations du règlement</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="enc-date">Date de règlement *</Label>
                <Input id="enc-date" type="date" required
                  value={form.date_encaissement}
                  onChange={e => setForm(f => ({ ...f, date_encaissement: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="enc-mode">Mode de paiement</Label>
                <select id="enc-mode"
                  value={form.mode_paiement}
                  onChange={e => setForm(f => ({ ...f, mode_paiement: e.target.value }))}
                  className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm">
                  {MODES_PAIEMENT.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="enc-ref">Référence banque / chèque</Label>
                <Input id="enc-ref" placeholder="VIR-2026-06-001…"
                  value={form.reference_banque}
                  onChange={e => setForm(f => ({ ...f, reference_banque: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="enc-note">Note</Label>
                <Input id="enc-note" placeholder="Commentaire…"
                  value={form.note}
                  onChange={e => setForm(f => ({ ...f, note: e.target.value }))} />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Factures à affecter */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Affectation aux factures</CardTitle>
            <CardDescription>
              {!clientId
                ? 'Sélectionnez un client pour voir ses factures en attente'
                : loadingFact
                ? 'Chargement des factures…'
                : factures.length === 0
                ? 'Aucune facture en attente pour ce client'
                : `${factures.length} facture(s) en attente — cochez celles à solder`}
            </CardDescription>
          </CardHeader>

          {factures.length > 0 && (
            <CardContent className="space-y-3">
              {factures.map(f => {
                const selected = affectations[f.id] !== undefined;
                const overdue  = isOverdue(f);
                return (
                  <div key={f.id}
                    className={cn(
                      'rounded-lg border p-3 transition-colors',
                      selected ? 'border-primary/40 bg-primary/5' : 'bg-muted/20',
                    )}>
                    <div className="flex items-start gap-3">
                      {/* Checkbox */}
                      <input
                        type="checkbox"
                        id={`chk-${f.id}`}
                        checked={selected}
                        onChange={() => toggleFacture(f)}
                        className="mt-0.5 h-4 w-4 rounded border-gray-300 accent-primary cursor-pointer"
                      />
                      <label htmlFor={`chk-${f.id}`} className="flex-1 min-w-0 cursor-pointer">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-sm font-semibold">{f.numero}</span>
                          <Badge variant={f.statut === 'partiellement_payee' ? 'secondary' : 'outline'}
                            className="text-xs">
                            {f.statut === 'partiellement_payee' ? 'Partial' : 'Émise'}
                          </Badge>
                          {overdue && (
                            <span className="inline-flex items-center gap-0.5 text-xs text-destructive font-medium">
                              <AlertTriangle className="h-3 w-3" />Échu
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-x-3">
                          <span>Émission : {fmtDate(f.date_emission)}</span>
                          <span className={overdue ? 'text-destructive font-medium' : ''}>
                            Échéance : {fmtDate(f.date_echeance)}
                          </span>
                          <span>Total : {fmt(f.total_ttc)} €</span>
                          {f.montant_paye > 0 && <span>Déjà payé : {fmt(f.montant_paye)} €</span>}
                        </div>
                      </label>

                      {/* Montant affecté */}
                      {selected && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Input
                            type="number"
                            step="0.01"
                            min="0.01"
                            max={f.restant_a_payer}
                            value={affectations[f.id] ?? ''}
                            onChange={e => setAff(f.id, e.target.value)}
                            className="w-28 text-right text-sm font-mono"
                          />
                          <span className="text-sm text-muted-foreground shrink-0">€</span>
                        </div>
                      )}
                      {!selected && (
                        <span className="text-sm font-mono text-muted-foreground shrink-0 pt-0.5">
                          {fmt(f.restant_a_payer)} €
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Total */}
              <div className="rounded-lg bg-muted/40 px-4 py-3 flex items-center justify-between">
                <span className="text-sm font-medium">Total à encaisser</span>
                <span className="text-xl font-bold font-mono text-primary">{fmt(totalAffecte)} €</span>
              </div>
            </CardContent>
          )}
        </Card>

        {error && (
          <div className="rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => navigate('/encaissements')}>
            Annuler
          </Button>
          <Button type="submit" disabled={saving || totalAffecte <= 0}>
            <Save className="h-4 w-4 mr-2" />
            {saving ? 'Enregistrement…' : 'Valider l\'encaissement'}
          </Button>
        </div>
      </form>
    </div>
  );
}
