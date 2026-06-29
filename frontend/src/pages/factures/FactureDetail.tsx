import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft, Download, CreditCard, FileText, CheckCircle,
  Clock, XCircle, AlertTriangle, ReceiptText, Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { api, type Facture, type LigneFacture, type Avoir } from '@/lib/api';

// ─── Helpers ────────────────────────────────────────────────────────────────

const eur = (v: number) => v.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

const STATUT_CONFIG: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive'; icon: React.ElementType; cls: string }> = {
  brouillon: { label: 'Brouillon', variant: 'secondary', icon: FileText, cls: 'text-muted-foreground' },
  emise: { label: 'Émise', variant: 'default', icon: Clock, cls: 'text-primary' },
  partiellement_payee: { label: 'Partiellement payée', variant: 'default', icon: CreditCard, cls: 'text-primary' },
  payee: { label: 'Payée', variant: 'secondary', icon: CheckCircle, cls: 'text-green-600' },
  annulee: { label: 'Annulée', variant: 'destructive', icon: XCircle, cls: 'text-destructive' },
};

const STATUT_AVOIR: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' }> = {
  emis: { label: 'Émis', variant: 'default' },
  partiellement_impute: { label: 'Part. imputé', variant: 'default' },
  impute: { label: 'Imputé', variant: 'secondary' },
  annule: { label: 'Annulé', variant: 'destructive' },
};

// ─── Modal Paiement ─────────────────────────────────────────────────────────

function PaiementModal({ facture, onClose, onSaved }: {
  facture: Facture;
  onClose: () => void;
  onSaved: (f: Facture) => void;
}) {
  const [montant, setMontant] = useState(String(facture.total_ttc - facture.montant_paye));
  const [dateP, setDateP] = useState(new Date().toISOString().split('T')[0]);
  const [mode, setMode] = useState(facture.mode_paiement || '');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const handleSave = async () => {
    setSaving(true);
    setErr('');
    try {
      const updated = await api.factures.enregistrerPaiement(facture.id, {
        montant_paye: parseFloat(montant) || 0,
        date_paiement: dateP,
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
      <div className="w-full max-w-sm rounded-xl border bg-card p-6 shadow-xl">
        <h2 className="text-lg font-semibold mb-4">Enregistrer un paiement</h2>
        <div className="space-y-4">
          <div>
            <p className="text-xs text-muted-foreground mb-1">Facture {facture.numero}</p>
            <p className="text-sm">
              Total TTC : <strong>{eur(facture.total_ttc)}</strong>
              {facture.montant_paye > 0 && (
                <span className="text-muted-foreground ml-2">(déjà réglé : {eur(facture.montant_paye)})</span>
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
            <Input type="date" value={dateP} onChange={e => setDateP(e.target.value)} />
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

// ─── Modal Avoir ─────────────────────────────────────────────────────────────

function AvoirModal({ facture, onClose, onCreated }: {
  facture: Facture;
  onClose: () => void;
  onCreated: (avoir: Avoir) => void;
}) {
  const navigate = useNavigate();
  const [motif, setMotif] = useState('');
  const [dateAv, setDateAv] = useState(new Date().toISOString().split('T')[0]);
  const [selected, setSelected] = useState<boolean[]>(facture.lignes.map(() => true));
  const [qtés, setQtés] = useState<number[]>(facture.lignes.map(l => l.quantite));
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const toggleLine = (i: number) => {
    setSelected(prev => { const n = [...prev]; n[i] = !n[i]; return n; });
  };

  const handleCreate = async () => {
    const indices = facture.lignes
      .map((_, i) => i)
      .filter(i => selected[i]);
    if (indices.length === 0) {
      setErr('Sélectionnez au moins une ligne.');
      return;
    }
    setSaving(true);
    setErr('');
    try {
      // Rebuild lignes with adjusted quantities
      const lignesAjustees = indices.map(i => {
        const orig = facture.lignes[i];
        const qty = qtés[i] ?? orig.quantite;
        const pu = orig.prix_unitaire_ht;
        const remise = orig.remise_pct / 100;
        const tva = orig.taux_tva / 100;
        const ht = qty * pu * (1 - remise);
        const montant_tva = ht * tva;
        return {
          ...orig,
          quantite: qty,
          montant_ht: Math.round(ht * 100) / 100,
          montant_tva: Math.round(montant_tva * 100) / 100,
          montant_ttc: Math.round((ht + montant_tva) * 100) / 100,
        };
      });

      const avoir = await api.avoirs.createFromFacture(facture.id, {
        date_avoir: dateAv,
        motif,
        lignes_indices: indices,
        note: '',
      });
      onCreated(avoir);
      navigate(`/avoirs`);
    } catch (e) {
      setErr((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-xl border bg-card p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <h2 className="text-lg font-semibold mb-1">Créer un avoir</h2>
        <p className="text-sm text-muted-foreground mb-4">Facture {facture.numero} — {facture.client_nom}</p>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Date de l'avoir</label>
              <Input type="date" value={dateAv} onChange={e => setDateAv(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Motif</label>
              <Input placeholder="Retour marchandise, erreur…" value={motif} onChange={e => setMotif(e.target.value)} />
            </div>
          </div>

          <div>
            <p className="text-sm font-medium mb-2">Lignes à inclure</p>
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="w-10 p-2"></th>
                    <th className="p-2 text-left">Désignation</th>
                    <th className="p-2 text-right">Qté max</th>
                    <th className="p-2 text-right w-28">Qté avoir</th>
                    <th className="p-2 text-right">PU HT</th>
                    <th className="p-2 text-right">Montant HT</th>
                  </tr>
                </thead>
                <tbody>
                  {facture.lignes.map((lg, i) => {
                    const qty = qtés[i] ?? lg.quantite;
                    const pu = lg.prix_unitaire_ht;
                    const remise = lg.remise_pct / 100;
                    const ht = qty * pu * (1 - remise);
                    return (
                      <tr key={i} className={cn('border-t', !selected[i] && 'opacity-50')}>
                        <td className="p-2 text-center">
                          <input type="checkbox" checked={selected[i]}
                            onChange={() => toggleLine(i)}
                            className="h-4 w-4 rounded border-gray-300" />
                        </td>
                        <td className="p-2">
                          <div className="font-medium truncate max-w-[200px]">{lg.designation}</div>
                          {lg.reference && <div className="text-xs text-muted-foreground">{lg.reference}</div>}
                        </td>
                        <td className="p-2 text-right text-muted-foreground">{lg.quantite}</td>
                        <td className="p-2">
                          <Input
                            type="number" min="0.001" max={lg.quantite} step="0.001"
                            value={qty}
                            disabled={!selected[i]}
                            onChange={e => {
                              const v = parseFloat(e.target.value) || 0;
                              setQtés(prev => { const n = [...prev]; n[i] = Math.min(v, lg.quantite); return n; });
                            }}
                            className="h-7 text-right text-sm w-full"
                          />
                        </td>
                        <td className="p-2 text-right text-muted-foreground">
                          {eur(pu)}{lg.remise_pct > 0 && <span className="text-xs ml-1">-{lg.remise_pct}%</span>}
                        </td>
                        <td className="p-2 text-right font-medium">{eur(ht)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {err && <p className="text-sm text-destructive">{err}</p>}
        </div>

        <div className="mt-5 flex gap-2 justify-end">
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button onClick={handleCreate} disabled={saving}>
            {saving ? 'Création…' : 'Créer l\'avoir'}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Page principale ─────────────────────────────────────────────────────────

export default function FactureDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [facture, setFacture] = useState<Facture | null>(null);
  const [avoirs, setAvoirs] = useState<Avoir[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paiementOpen, setPaiementOpen] = useState(false);
  const [avoirOpen, setAvoirOpen] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [fac, avoirsRes] = await Promise.all([
        api.factures.get(id),
        api.avoirs.list({ client_id: undefined, statut: undefined, q: undefined }),
      ]);
      setFacture(fac);
      // Filter avoirs linked to this facture
      setAvoirs(avoirsRes.items.filter(a => a.facture_id === id));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const handleAnnuler = async () => {
    if (!facture) return;
    if (!window.confirm(`Annuler la facture ${facture.numero} ? Cette action est irréversible.`)) return;
    try {
      await api.factures.delete(facture.id);
      navigate('/factures');
    } catch (e) {
      alert((e as Error).message);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !facture) {
    return (
      <div className="container mx-auto max-w-4xl px-6 py-12 text-center">
        <p className="text-destructive">{error ?? 'Facture introuvable'}</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate('/factures')}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Retour
        </Button>
      </div>
    );
  }

  const cfg = STATUT_CONFIG[facture.statut] ?? STATUT_CONFIG.emise;
  const Icon = cfg.icon;
  const reste = facture.total_ttc - facture.montant_paye;
  const canPay = !['payee', 'annulee'].includes(facture.statut);
  const canAvoir = facture.statut !== 'annulee';
  const canAnnuler = !['payee', 'annulee'].includes(facture.statut);

  const formatLigne = (lg: LigneFacture) => {
    const qty = lg.quantite % 1 === 0 ? lg.quantite.toString() : lg.quantite.toFixed(3);
    return qty;
  };

  return (
    <div className="min-h-screen bg-background">
      {paiementOpen && (
        <PaiementModal
          facture={facture}
          onClose={() => setPaiementOpen(false)}
          onSaved={updated => { setFacture(updated); setPaiementOpen(false); }}
        />
      )}
      {avoirOpen && (
        <AvoirModal
          facture={facture}
          onClose={() => setAvoirOpen(false)}
          onCreated={() => { setAvoirOpen(false); load(); }}
        />
      )}

      {/* Header */}
      <div className="border-b bg-card">
        <div className="container mx-auto max-w-5xl px-6 py-6">
          <div className="mb-4">
            <Button variant="ghost" size="sm" onClick={() => navigate('/factures')} className="-ml-2">
              <ArrowLeft className="h-4 w-4 mr-1" /> Factures
            </Button>
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <Icon className={cn('h-5 w-5', cfg.cls)} />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl font-semibold font-mono tracking-tight">{facture.numero}</h1>
                  <Badge variant={cfg.variant}>{cfg.label}</Badge>
                </div>
                <p className="text-sm text-muted-foreground mt-0.5">{facture.client_nom}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <a href={api.factures.pdfUrl(facture.id)} download target="_blank" rel="noreferrer">
                <Button variant="outline" size="sm">
                  <Download className="h-4 w-4 mr-1.5" /> PDF
                </Button>
              </a>
              {canPay && (
                <Button size="sm" onClick={() => setPaiementOpen(true)}>
                  <CreditCard className="h-4 w-4 mr-1.5" /> Régler
                </Button>
              )}
              {canAvoir && (
                <Button variant="outline" size="sm" onClick={() => setAvoirOpen(true)}>
                  <ReceiptText className="h-4 w-4 mr-1.5" /> Avoir
                </Button>
              )}
              {canAnnuler && (
                <Button variant="destructive" size="sm" onClick={handleAnnuler}>
                  <XCircle className="h-4 w-4 mr-1.5" /> Annuler
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Contenu */}
      <div className="container mx-auto max-w-5xl px-6 py-8 space-y-6">

        {/* Deux colonnes : client + infos facture */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                Client
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p className="font-semibold">{facture.client_nom}</p>
              {facture.client_adresse && <p className="text-muted-foreground">{facture.client_adresse}</p>}
              {facture.client_adresse_suite && <p className="text-muted-foreground">{facture.client_adresse_suite}</p>}
              {(facture.client_code_postal || facture.client_ville) && (
                <p className="text-muted-foreground">
                  {facture.client_code_postal} {facture.client_ville}
                </p>
              )}
              {facture.client_siret && (
                <p className="text-xs text-muted-foreground mt-2">SIRET : {facture.client_siret}</p>
              )}
              {facture.client_tva && (
                <p className="text-xs text-muted-foreground">TVA : {facture.client_tva}</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                Informations
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Date d'émission</span>
                <span>{facture.date_emission}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Date d'échéance</span>
                <span className={cn(
                  'font-medium',
                  ['emise', 'partiellement_payee'].includes(facture.statut) &&
                  facture.date_echeance < new Date().toISOString().split('T')[0]
                    ? 'text-destructive'
                    : '',
                )}>
                  {facture.date_echeance}
                </span>
              </div>
              {facture.commande_reference && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Commande</span>
                  <Link to={`/commandes/${facture.commande_id}`} className="text-primary hover:underline">
                    {facture.commande_reference}
                  </Link>
                </div>
              )}
              {facture.mode_paiement && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Mode paiement</span>
                  <span>{facture.mode_paiement}</span>
                </div>
              )}
              {facture.date_paiement && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Date paiement</span>
                  <span>{facture.date_paiement}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Délai paiement</span>
                <span>{facture.delai_paiement_jours} jours</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tableau des lignes */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              Lignes de facturation
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">Réf.</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">Désignation</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground uppercase">Qté</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground uppercase">PU HT</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground uppercase">Rem.</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground uppercase">TVA</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground uppercase">Montant HT</th>
                  </tr>
                </thead>
                <tbody>
                  {facture.lignes.map((lg, i) => (
                    <tr key={i} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3 text-muted-foreground font-mono text-xs">{lg.reference || '—'}</td>
                      <td className="px-4 py-3 font-medium">{lg.designation}</td>
                      <td className="px-4 py-3 text-right">{formatLigne(lg)} {lg.unite}</td>
                      <td className="px-4 py-3 text-right">{eur(lg.prix_unitaire_ht)}</td>
                      <td className="px-4 py-3 text-right text-muted-foreground">
                        {lg.remise_pct > 0 ? `${lg.remise_pct}%` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground">{lg.taux_tva}%</td>
                      <td className="px-4 py-3 text-right font-semibold">{eur(lg.montant_ht)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Totaux */}
        <div className="flex justify-end">
          <Card className="w-full max-w-xs">
            <CardContent className="pt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total HT</span>
                <span>{eur(facture.total_ht)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total TVA</span>
                <span>{eur(facture.total_tva)}</span>
              </div>
              <div className="flex justify-between text-base font-bold border-t pt-2">
                <span>Total TTC</span>
                <span className="text-primary">{eur(facture.total_ttc)}</span>
              </div>
              {facture.montant_paye > 0 && (
                <>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Déjà réglé</span>
                    <span>{eur(facture.montant_paye)}</span>
                  </div>
                  <div className={cn(
                    'flex justify-between font-semibold border-t pt-2',
                    reste > 0 ? 'text-destructive' : 'text-green-600',
                  )}>
                    <span>Reste à payer</span>
                    <span>{eur(reste)}</span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Avoirs liés */}
        {avoirs.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                <ReceiptText className="h-4 w-4" />
                Avoirs liés ({avoirs.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">Numéro</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">Date</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">Motif</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground uppercase">Montant TTC</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground uppercase">Imputé</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {avoirs.map(av => {
                    const avCfg = STATUT_AVOIR[av.statut] ?? STATUT_AVOIR.emis;
                    return (
                      <tr key={av.id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3 font-mono text-xs font-medium">{av.numero}</td>
                        <td className="px-4 py-3 text-muted-foreground">{av.date_avoir}</td>
                        <td className="px-4 py-3 text-muted-foreground truncate max-w-[150px]">{av.motif || '—'}</td>
                        <td className="px-4 py-3 text-right font-semibold">{eur(av.total_ttc)}</td>
                        <td className="px-4 py-3 text-right text-muted-foreground">{eur(av.montant_impute)}</td>
                        <td className="px-4 py-3">
                          <Badge variant={avCfg.variant} className="text-xs">{avCfg.label}</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}

        {/* Note */}
        {facture.note && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Note</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{facture.note}</p>
            </CardContent>
          </Card>
        )}

        {/* Retard */}
        {['emise', 'partiellement_payee'].includes(facture.statut) &&
         facture.date_echeance < new Date().toISOString().split('T')[0] && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Cette facture est en retard de paiement depuis le {facture.date_echeance}.
          </div>
        )}
      </div>
    </div>
  );
}
