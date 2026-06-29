import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FileText, Search, Download, ChevronRight, AlertCircle,
  CheckCircle, Clock, XCircle, CreditCard, AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { api, type Facture } from '@/lib/api';

const STATUTS = [
  { value: '', label: 'Toutes' },
  { value: 'emise', label: 'Émises' },
  { value: 'partiellement_payee', label: 'Partielles' },
  { value: 'payee', label: 'Payées' },
  { value: 'annulee', label: 'Annulées' },
];

const STATUT_CONFIG: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive'; icon: React.ElementType }> = {
  brouillon: { label: 'Brouillon', variant: 'secondary', icon: FileText },
  emise: { label: 'Émise', variant: 'default', icon: Clock },
  partiellement_payee: { label: 'Partielle', variant: 'default', icon: CreditCard },
  payee: { label: 'Payée', variant: 'secondary', icon: CheckCircle },
  annulee: { label: 'Annulée', variant: 'destructive', icon: XCircle },
};

function PaiementModal({ facture, onClose, onSaved }: {
  facture: Facture;
  onClose: () => void;
  onSaved: (f: Facture) => void;
}) {
  const [montant, setMontant] = useState(String(facture.total_ttc - facture.montant_paye));
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [mode, setMode] = useState(facture.mode_paiement || '');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const handleSave = async () => {
    setSaving(true);
    setErr('');
    try {
      const updated = await api.factures.enregistrerPaiement(facture.id, {
        montant_paye: parseFloat(montant) || 0,
        date_paiement: date,
        mode_paiement: mode,
      });
      onSaved(updated);
      onClose();
    } catch (e) {
      setErr((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-xl border bg-card p-6 shadow-xl animate-fade-in">
        <h2 className="text-lg font-semibold mb-4">Enregistrer un paiement</h2>
        <div className="space-y-4">
          <div>
            <p className="text-xs text-muted-foreground mb-1">Facture {facture.numero}</p>
            <p className="text-sm">
              Total TTC : <strong>{facture.total_ttc.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}</strong>
              {facture.montant_paye > 0 && (
                <span className="text-muted-foreground ml-2">
                  (déjà réglé : {facture.montant_paye.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })})
                </span>
              )}
            </p>
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Montant payé (€) *</label>
            <Input type="number" step="0.01" min="0" value={montant}
              onChange={e => setMontant(e.target.value)} autoFocus />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Date de paiement</label>
            <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Mode de paiement</label>
            <Input placeholder="Virement, CB, Chèque…" value={mode} onChange={e => setMode(e.target.value)} />
          </div>
          {err && <p className="text-sm text-destructive">{err}</p>}
        </div>
        <div className="mt-5 flex gap-2 justify-end">
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Enregistrement…' : 'Valider'}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function FactureList() {
  const navigate = useNavigate();
  const [factures, setFactures] = useState<Facture[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [statut, setStatut] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paiementFor, setPaiementFor] = useState<Facture | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.factures.list({ statut, q: debouncedQ });
      setFactures(res.items);
      setTotal(res.total);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [statut, debouncedQ]);

  useEffect(() => { load(); }, [load]);

  const isRetard = (f: Facture) =>
    ['emise', 'partiellement_payee'].includes(f.statut) &&
    f.date_echeance < new Date().toISOString().split('T')[0];

  const totalImpaye = factures
    .filter(f => ['emise', 'partiellement_payee'].includes(f.statut))
    .reduce((s, f) => s + f.total_ttc - f.montant_paye, 0);

  return (
    <div className="min-h-screen bg-background">
      {paiementFor && (
        <PaiementModal
          facture={paiementFor}
          onClose={() => setPaiementFor(null)}
          onSaved={updated => setFactures(prev => prev.map(f => f.id === updated.id ? updated : f))}
        />
      )}

      {/* Header */}
      <div className="border-b bg-card">
        <div className="container mx-auto max-w-5xl px-6 py-8 animate-fade-in">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">Factures</h1>
                <p className="text-sm text-muted-foreground flex flex-wrap items-center gap-x-1">
                  <span>{loading ? '…' : `${total} facture${total !== 1 ? 's' : ''}`}</span>
                  {totalImpaye > 0 && (
                    <span className="text-destructive font-medium whitespace-nowrap">
                      · {totalImpaye.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })} impayés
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
              <Input placeholder="N° facture, nom client…" className="pl-9" value={q}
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
        ) : factures.length === 0 ? (
          <Card className="py-16 text-center">
            <CardContent className="pt-6">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <FileText className="h-6 w-6 text-muted-foreground" />
              </div>
              <h3 className="font-semibold">Aucune facture</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Les factures sont générées depuis les commandes.
              </p>
              <Button className="mt-4" variant="outline" onClick={() => navigate('/commandes')}>
                Voir les commandes
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {factures.map(f => {
              const cfg = STATUT_CONFIG[f.statut] ?? STATUT_CONFIG.emise;
              const Icon = cfg.icon;
              const retard = isRetard(f);
              const reste = f.total_ttc - f.montant_paye;

              return (
                <Card key={f.id} className={cn(
                  'transition-all hover:shadow-md',
                  retard && 'border-destructive/40',
                )}>
                  <CardContent className="flex items-center gap-4 py-4">
                    {/* Icône statut */}
                    <div className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                      f.statut === 'payee' ? 'bg-green-100' : f.statut === 'annulee' ? 'bg-muted' : retard ? 'bg-destructive/10' : 'bg-primary/10',
                    )}>
                      <Icon className={cn(
                        'h-4 w-4',
                        f.statut === 'payee' ? 'text-green-600' : f.statut === 'annulee' ? 'text-muted-foreground' : retard ? 'text-destructive' : 'text-primary',
                      )} />
                    </div>

                    {/* Infos */}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium font-mono text-sm">{f.numero}</span>
                        <Badge variant={cfg.variant} className="text-xs">{cfg.label}</Badge>
                        {retard && (
                          <Badge variant="destructive" className="text-xs gap-1">
                            <AlertTriangle className="h-3 w-3" /> En retard
                          </Badge>
                        )}
                      </div>
                      <div className="mt-0.5 text-sm text-muted-foreground">
                        {f.client_nom} · Émise le {f.date_emission} · Échéance {f.date_echeance}
                      </div>
                      {f.montant_paye > 0 && f.statut !== 'payee' && (
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          Réglé : {f.montant_paye.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                          {' '}· Reste : <strong className="text-destructive">{reste.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}</strong>
                        </div>
                      )}
                    </div>

                    {/* Montant — masqué sur très petit écran pour éviter l'écrasement du texte */}
                    <div className="hidden sm:block shrink-0 text-right">
                      <div className="text-sm font-bold whitespace-nowrap">
                        {f.total_ttc.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                      </div>
                      <div className="text-xs text-muted-foreground whitespace-nowrap">
                        HT {f.total_ht.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 shrink-0">
                      {['emise', 'partiellement_payee'].includes(f.statut) && (
                        <Button variant="outline" size="sm" className="h-8 text-xs"
                          onClick={() => setPaiementFor(f)}>
                          <CreditCard className="h-3.5 w-3.5" /> Régler
                        </Button>
                      )}
                      <a href={api.factures.pdfUrl(f.id)} download target="_blank" rel="noreferrer">
                        <Button variant="ghost" size="icon" className="h-8 w-8" title="Télécharger PDF">
                          <Download className="h-4 w-4" />
                        </Button>
                      </a>
                      <Link to={`/factures/${f.id}`}>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </Link>
                    </div>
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
