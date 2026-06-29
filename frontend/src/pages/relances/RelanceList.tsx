import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Bell, Settings, CheckCircle, Mail, Phone, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface Impaye {
  id: string;
  numero: string;
  client_id: string;
  client_nom: string;
  date_echeance: string;
  total_ttc: number;
  montant_restant: number;
  jours_retard: number;
  niveau_relance: number;
  statut: string;
  derniere_relance?: {
    date: string | null;
    niveau: number | null;
    moyen: string | null;
  } | null;
}

interface Stats {
  niveau_1: number;
  niveau_2: number;
  niveau_3: number;
  total_impayes: number;
  montant_total_du: number;
  delais: { n1: number; n2: number; n3: number };
}

const NIVEAUX_COLORS = {
  0: 'bg-gray-100 text-gray-600',
  1: 'bg-yellow-100 text-yellow-700',
  2: 'bg-orange-100 text-orange-700',
  3: 'bg-red-100 text-red-700',
};

const NIVEAUX_LABELS = {
  0: 'Aucun niveau',
  1: 'Niveau 1',
  2: 'Niveau 2',
  3: 'Niveau 3 — Urgent',
};

const MOYENS = [
  { value: 'email', label: 'Email', icon: Mail },
  { value: 'telephone', label: 'Téléphone', icon: Phone },
  { value: 'courrier', label: 'Courrier', icon: FileText },
];

interface EnvoiModal {
  factureId: string;
  factureNumero: string;
  clientNom: string;
  niveauSuggere: number;
}

export default function RelanceList() {
  const [impayes, setImpayes] = useState<Impaye[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [niveauFiltre, setNiveauFiltre] = useState(0);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<EnvoiModal | null>(null);
  const [moyen, setMoyen] = useState('email');
  const [notes, setNotes] = useState('');
  const [envoyant, setEnvoyant] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (niveauFiltre > 0) params.set('niveau_min', String(niveauFiltre));
      const [impRes, statsRes] = await Promise.all([
        fetch(`/api/relances/impayes?${params}`),
        fetch('/api/relances/stats'),
      ]);
      const impData = await impRes.json();
      const statsData = await statsRes.json();
      setImpayes(impData.items ?? []);
      setStats(statsData);
    } finally {
      setLoading(false);
    }
  }, [niveauFiltre]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const envoyerRelance = async () => {
    if (!modal) return;
    setEnvoyant(true);
    await fetch(`/api/relances/${modal.factureId}/envoyer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ niveau: modal.niveauSuggere, moyen, notes }),
    });
    setModal(null);
    setMoyen('email');
    setNotes('');
    setEnvoyant(false);
    fetchData();
  };

  const fmt = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2 });
  const fmtDate = (s?: string | null) => s ? new Date(s).toLocaleDateString('fr-FR') : '—';

  return (
    <div className="container mx-auto max-w-5xl px-6 py-8 space-y-6 animate-fade-in">
      {/* Hero */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">Relances impayées</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Suivi des factures en retard de paiement</p>
        </div>
        <Link to="/relances/niveaux">
          <Button variant="outline">
            <Settings className="h-4 w-4 mr-2" />Paramétrer les niveaux
          </Button>
        </Link>
      </div>

      {/* KPIs */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: `Niveau 1 (+${stats.delais.n1}j)`, value: stats.niveau_1, color: 'text-yellow-600', bg: 'bg-yellow-50' },
            { label: `Niveau 2 (+${stats.delais.n2}j)`, value: stats.niveau_2, color: 'text-orange-600', bg: 'bg-orange-50' },
            { label: `Niveau 3 (+${stats.delais.n3}j)`, value: stats.niveau_3, color: 'text-red-600', bg: 'bg-red-50' },
            { label: 'Montant total dû', value: `${fmt(stats.montant_total_du)} €`, color: 'text-foreground', bg: 'bg-muted/40' },
          ].map(({ label, value, color, bg }) => (
            <Card key={label} className={cn('border-0', bg)}>
              <CardContent className="pt-4 pb-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className={cn('text-2xl font-bold mt-1', color)}>{value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Filtres niveau */}
      <div className="flex gap-2 flex-wrap">
        {[
          { value: 0, label: 'Tous les niveaux' },
          { value: 1, label: 'Niveau 1+' },
          { value: 2, label: 'Niveau 2+' },
          { value: 3, label: 'Niveau 3 uniquement' },
        ].map(opt => (
          <Button key={opt.value} size="sm"
            variant={niveauFiltre === opt.value ? 'default' : 'outline'}
            onClick={() => setNiveauFiltre(opt.value)}>
            {opt.label}
          </Button>
        ))}
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-16 text-center text-muted-foreground text-sm">Chargement…</div>
          ) : impayes.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <CheckCircle className="h-10 w-10 mx-auto text-green-500/60" />
              <p className="text-muted-foreground text-sm font-medium">Aucune facture impayée 🎉</p>
              <p className="text-muted-foreground text-xs">Toutes vos factures sont réglées ou à jour</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[560px]">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground w-28">Facture</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Client</th>
                    <th className="text-center px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell w-28">Échéance</th>
                    <th className="text-center px-4 py-3 font-medium text-muted-foreground w-20">Retard</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground w-28">Montant dû</th>
                    <th className="text-center px-4 py-3 font-medium text-muted-foreground w-20">Niv.</th>
                    <th className="text-center px-4 py-3 font-medium text-muted-foreground hidden lg:table-cell w-36">Dern. relance</th>
                    <th className="px-4 py-3 w-28" />
                  </tr>
                </thead>
                <tbody>
                  {impayes.map(imp => {
                    const niveau = imp.niveau_relance as 0 | 1 | 2 | 3;
                    return (
                      <tr key={imp.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3">
                          <Link to={`/factures`} className="font-mono text-xs text-primary hover:underline whitespace-nowrap">
                            {imp.numero}
                          </Link>
                        </td>
                        <td className="px-4 py-3 font-medium">
                          <span className="line-clamp-1">{imp.client_nom}</span>
                        </td>
                        <td className="px-4 py-3 text-center text-muted-foreground text-xs hidden sm:table-cell whitespace-nowrap">{fmtDate(imp.date_echeance)}</td>
                        <td className="px-4 py-3 text-center">
                          <span className={cn(
                            'font-semibold whitespace-nowrap text-xs',
                            imp.jours_retard > 60 ? 'text-red-600' :
                            imp.jours_retard > 30 ? 'text-orange-600' : 'text-yellow-600'
                          )}>
                            +{imp.jours_retard}j
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-xs whitespace-nowrap">
                          {fmt(imp.montant_restant ?? imp.total_ttc)} €
                        </td>
                        <td className="px-4 py-3 text-center">
                          {niveau > 0 ? (
                            <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium', NIVEAUX_COLORS[niveau])}>
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              N{niveau}
                            </span>
                          ) : <span className="text-muted-foreground text-xs">—</span>}
                        </td>
                        <td className="px-4 py-3 text-center text-xs text-muted-foreground hidden lg:table-cell">
                          {imp.derniere_relance?.date
                            ? <span className="whitespace-nowrap">{fmtDate(imp.derniere_relance.date)} · N{imp.derniere_relance.niveau}</span>
                            : <span className="italic">Jamais</span>}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button size="sm" variant="outline"
                            onClick={() => setModal({
                              factureId: imp.id,
                              factureNumero: imp.numero,
                              clientNom: imp.client_nom,
                              niveauSuggere: niveau || 1,
                            })}>
                            <Bell className="h-3.5 w-3.5 mr-1" />Relancer
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal envoi relance */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <Card className="w-full max-w-md mx-4 shadow-2xl">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Bell className="h-4 w-4 text-primary" />
                Enregistrer une relance
              </CardTitle>
              <CardDescription>
                Facture <strong>{modal.factureNumero}</strong> — {modal.clientNom}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Niveau de relance</label>
                <div className="grid grid-cols-3 gap-2">
                  {[1, 2, 3].map(n => (
                    <button key={n} type="button"
                      className={cn(
                        'rounded-md border px-3 py-2 text-sm font-medium transition-colors',
                        modal.niveauSuggere === n
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border hover:bg-muted/60'
                      )}
                      onClick={() => setModal({ ...modal, niveauSuggere: n })}>
                      Niveau {n}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Moyen de contact</label>
                <div className="grid grid-cols-3 gap-2">
                  {MOYENS.map(({ value, label, icon: Icon }) => (
                    <button key={value} type="button"
                      className={cn(
                        'rounded-md border px-3 py-2 text-sm font-medium transition-colors flex items-center gap-1.5',
                        moyen === value
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border hover:bg-muted/60'
                      )}
                      onClick={() => setMoyen(value)}>
                      <Icon className="h-3.5 w-3.5" />{label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Notes (optionnel)</label>
                <textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none"
                  placeholder="Résumé de l'échange, engagement de paiement…" />
              </div>

              <div className="flex gap-2 pt-2">
                <Button className="flex-1" onClick={envoyerRelance} disabled={envoyant}>
                  {envoyant ? 'Enregistrement…' : 'Enregistrer la relance'}
                </Button>
                <Button variant="outline" onClick={() => setModal(null)}>Annuler</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
