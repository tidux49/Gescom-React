import { useEffect, useState, useCallback } from 'react';
import {
  ReceiptText, Search, AlertCircle, CheckCircle,
  Clock, XCircle, CreditCard, ChevronDown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { api, type Avoir } from '@/lib/api';

// ─── Config statuts ──────────────────────────────────────────────────────────

const STATUTS = [
  { value: '', label: 'Tous' },
  { value: 'emis', label: 'Émis' },
  { value: 'partiellement_impute', label: 'Part. imputé' },
  { value: 'impute', label: 'Imputé' },
  { value: 'annule', label: 'Annulé' },
];

const STATUT_CONFIG: Record<string, {
  label: string;
  variant: 'default' | 'secondary' | 'destructive';
  icon: React.ElementType;
  cls: string;
}> = {
  emis: { label: 'Émis', variant: 'default', icon: Clock, cls: 'text-primary' },
  partiellement_impute: { label: 'Part. imputé', variant: 'default', icon: CreditCard, cls: 'text-primary' },
  impute: { label: 'Imputé', variant: 'secondary', icon: CheckCircle, cls: 'text-green-600' },
  annule: { label: 'Annulé', variant: 'destructive', icon: XCircle, cls: 'text-destructive' },
};

const eur = (v: number) => v.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

// ─── Modal Imputation ────────────────────────────────────────────────────────

function ImputerModal({ avoir, onClose, onSaved }: {
  avoir: Avoir;
  onClose: () => void;
  onSaved: (a: Avoir) => void;
}) {
  const solde = avoir.total_ttc - avoir.montant_impute;
  const [factureId, setFactureId] = useState('');
  const [montant, setMontant] = useState(String(solde.toFixed(2)));
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const handleSave = async () => {
    if (!factureId.trim()) { setErr('ID de la facture requis.'); return; }
    const m = parseFloat(montant);
    if (!m || m <= 0 || m > solde) {
      setErr(`Montant invalide. Solde disponible : ${eur(solde)}`);
      return;
    }
    setSaving(true);
    setErr('');
    try {
      const updated = await api.avoirs.imputer(avoir.id, { facture_id: factureId.trim(), montant: m });
      onSaved(updated);
      onClose();
    } catch (e) {
      setErr((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-xl border bg-card p-6 shadow-xl">
        <h2 className="text-lg font-semibold mb-1">Imputer l'avoir</h2>
        <p className="text-sm text-muted-foreground mb-4">
          {avoir.numero} — Solde disponible : <strong>{eur(solde)}</strong>
        </p>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">ID de la facture cible *</label>
            <Input
              placeholder="Identifiant MongoDB de la facture"
              value={factureId}
              onChange={e => setFactureId(e.target.value)}
              autoFocus
            />
            <p className="text-xs text-muted-foreground">Retrouvez l'ID dans l'URL de la facture (/factures/ID)</p>
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Montant à imputer (€) *</label>
            <Input
              type="number" step="0.01" min="0.01" max={solde}
              value={montant}
              onChange={e => setMontant(e.target.value)}
            />
          </div>
          {err && <p className="text-sm text-destructive">{err}</p>}
        </div>
        <div className="mt-5 flex gap-2 justify-end">
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Imputation…' : 'Valider'}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Page principale ─────────────────────────────────────────────────────────

export default function AvoirList() {
  const [avoirs, setAvoirs] = useState<Avoir[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [statut, setStatut] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imputerFor, setImputerFor] = useState<Avoir | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.avoirs.list({ statut: statut || undefined, q: debouncedQ || undefined });
      setAvoirs(res.items);
      setTotal(res.total);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [statut, debouncedQ]);

  useEffect(() => { load(); }, [load]);

  const handleAnnuler = async (avoir: Avoir) => {
    if (!window.confirm(`Annuler l'avoir ${avoir.numero} ?`)) return;
    try {
      const updated = await api.avoirs.annuler(avoir.id);
      setAvoirs(prev => prev.map(a => a.id === updated.id ? updated : a));
    } catch (e) {
      alert((e as Error).message);
    }
  };

  const totalSolde = avoirs
    .filter(a => ['emis', 'partiellement_impute'].includes(a.statut))
    .reduce((s, a) => s + a.total_ttc - a.montant_impute, 0);

  return (
    <div className="min-h-screen bg-background">
      {imputerFor && (
        <ImputerModal
          avoir={imputerFor}
          onClose={() => setImputerFor(null)}
          onSaved={updated => setAvoirs(prev => prev.map(a => a.id === updated.id ? updated : a))}
        />
      )}

      {/* Header */}
      <div className="border-b bg-card">
        <div className="container mx-auto max-w-5xl px-6 py-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <ReceiptText className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">Avoirs</h1>
                <p className="text-sm text-muted-foreground flex flex-wrap items-center gap-x-1">
                  <span>{loading ? '…' : `${total} avoir${total !== 1 ? 's' : ''}`}</span>
                  {totalSolde > 0 && (
                    <span className="text-primary font-medium whitespace-nowrap">
                      · {eur(totalSolde)} à imputer
                    </span>
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* Filtres */}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="N° avoir, facture, nom client…" className="pl-9" value={q}
                onChange={e => setQ(e.target.value)} />
            </div>
            <div className="flex gap-1 overflow-x-auto">
              {STATUTS.map(s => (
                <Button key={s.value} variant={statut === s.value ? 'default' : 'outline'}
                  size="sm" onClick={() => setStatut(s.value)} className="shrink-0">
                  {s.label}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Liste */}
      <div className="container mx-auto max-w-5xl px-6 py-8">
        {error && (
          <div className="mb-6 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />)}
          </div>
        ) : avoirs.length === 0 ? (
          <Card className="py-16 text-center">
            <CardContent className="pt-6">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <ReceiptText className="h-6 w-6 text-muted-foreground" />
              </div>
              <h3 className="font-semibold">Aucun avoir</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Les avoirs sont créés depuis les pages de détail de factures.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {avoirs.map(av => {
              const cfg = STATUT_CONFIG[av.statut] ?? STATUT_CONFIG.emis;
              const Icon = cfg.icon;
              const solde = av.total_ttc - av.montant_impute;
              const canImputer = ['emis', 'partiellement_impute'].includes(av.statut);
              const isExpanded = expanded === av.id;

              return (
                <Card key={av.id} className="transition-all hover:shadow-md">
                  <CardContent className="py-4">
                    <div className="flex items-center gap-4">
                      {/* Icône statut */}
                      <div className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                        av.statut === 'impute' ? 'bg-green-100' :
                        av.statut === 'annule' ? 'bg-muted' : 'bg-primary/10',
                      )}>
                        <Icon className={cn('h-4 w-4', cfg.cls)} />
                      </div>

                      {/* Infos */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium font-mono text-sm">{av.numero}</span>
                          <Badge variant={cfg.variant} className="text-xs">{cfg.label}</Badge>
                          <span className="text-xs text-muted-foreground">
                            Facture : {av.facture_numero}
                          </span>
                        </div>
                        <div className="mt-0.5 text-sm text-muted-foreground">
                          {av.client_nom} · {av.date_avoir}
                          {av.motif && <span> · {av.motif}</span>}
                        </div>
                        {av.montant_impute > 0 && (
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            Imputé : {eur(av.montant_impute)}
                            {' '}· Solde : <strong className={solde > 0 ? 'text-primary' : ''}>{eur(solde)}</strong>
                          </div>
                        )}
                      </div>

                      {/* Montant */}
                      <div className="hidden sm:block shrink-0 text-right">
                        <div className="text-sm font-bold whitespace-nowrap">
                          {eur(av.total_ttc)}
                        </div>
                        <div className="text-xs text-muted-foreground whitespace-nowrap">
                          HT {eur(av.total_ht)}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-1 shrink-0">
                        {canImputer && (
                          <Button variant="outline" size="sm" className="h-8 text-xs"
                            onClick={() => setImputerFor(av)}>
                            <CreditCard className="h-3.5 w-3.5 mr-1" /> Imputer
                          </Button>
                        )}
                        {av.statut !== 'annule' && av.statut !== 'impute' && (
                          <Button variant="ghost" size="sm" className="h-8 text-xs text-destructive hover:text-destructive"
                            onClick={() => handleAnnuler(av)}>
                            <XCircle className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        <Button variant="ghost" size="icon" className="h-8 w-8"
                          onClick={() => setExpanded(isExpanded ? null : av.id)}>
                          <ChevronDown className={cn('h-4 w-4 transition-transform', isExpanded && 'rotate-180')} />
                        </Button>
                      </div>
                    </div>

                    {/* Lignes expandées */}
                    {isExpanded && av.lignes.length > 0 && (
                      <div className="mt-4 border-t pt-4">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="text-muted-foreground border-b">
                              <th className="pb-2 text-left font-medium">Désignation</th>
                              <th className="pb-2 text-right font-medium">Qté</th>
                              <th className="pb-2 text-right font-medium">PU HT</th>
                              <th className="pb-2 text-right font-medium">Montant HT</th>
                            </tr>
                          </thead>
                          <tbody>
                            {av.lignes.map((lg, i) => (
                              <tr key={i} className="border-b last:border-0">
                                <td className="py-1.5">
                                  {lg.designation}
                                  {lg.reference && <span className="text-muted-foreground ml-1">({lg.reference})</span>}
                                </td>
                                <td className="py-1.5 text-right">{lg.quantite}</td>
                                <td className="py-1.5 text-right">{eur(lg.prix_unitaire_ht)}</td>
                                <td className="py-1.5 text-right font-medium">{eur(lg.montant_ht)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
