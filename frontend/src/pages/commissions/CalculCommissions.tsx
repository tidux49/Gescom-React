/**
 * FEN_CALCUL_COMMISSIONS.wdw — Calcul et enregistrement des commissions
 * + LISTE_PAIEMENT_COMMISSIONS.WDW (onglet paiements)
 */
import { useEffect, useState } from 'react';
import { Calculator, CheckSquare, Square, Save, Euro, Trash2, ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { api, Representant, CommissionCalculee, PaiementCommission } from '@/lib/api';

// ─── Onglet : Calcul commissions ──────────────────────────────────────────
function OngletCalcul() {
  const [representants, setRepresentants] = useState<Representant[]>([]);
  const [codeRep, setCodeRep] = useState('');
  const [dateDebut, setDateDebut] = useState('');
  const [dateFin, setDateFin] = useState('');
  const [resultats, setResultats] = useState<CommissionCalculee[]>([]);
  const [selectionnes, setSelectionnes] = useState<Set<string>>(new Set());
  const [calculant, setCalculant] = useState(false);
  const [designation, setDesignation] = useState('');
  const [datePaiement, setDatePaiement] = useState(new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);

  useEffect(() => {
    api.representants.list().then(setRepresentants);
  }, []);

  const calculer = async () => {
    setCalculant(true);
    setSelectionnes(new Set());
    try {
      const data = await api.commissions.calculer({ code_representant: codeRep, date_debut: dateDebut, date_fin: dateFin });
      setResultats(data);
    } finally {
      setCalculant(false);
    }
  };

  const totalSelectionne = resultats
    .filter(r => selectionnes.has(r.facture_id))
    .reduce((s, r) => s + r.montant_commission, 0);

  const toggleAll = () => {
    if (selectionnes.size === resultats.length) {
      setSelectionnes(new Set());
    } else {
      setSelectionnes(new Set(resultats.map(r => r.facture_id)));
    }
  };

  const toggle = (id: string) => {
    const next = new Set(selectionnes);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelectionnes(next);
  };

  const enregistrer = async () => {
    if (selectionnes.size === 0) { alert('Sélectionnez au moins une facture'); return; }
    if (!codeRep) { alert('Sélectionnez un représentant'); return; }
    if (!datePaiement) { alert('Saisissez une date de paiement'); return; }
    if (!confirm(`Confirmer l'enregistrement des commissions ?`)) return;
    setSaving(true);
    try {
      const rep = representants.find(r => r.code === codeRep);
      await api.commissions.creerPaiement({
        code_representant: codeRep,
        nom_representant: rep?.nom || '',
        date_paiement: datePaiement,
        designation,
        facture_ids: Array.from(selectionnes),
      });
      alert('Commissions enregistrées avec succès');
      calculer();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filtres */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Paramètres de calcul</CardTitle>
          <CardDescription>
            Sélectionnez le représentant et la période pour calculer les commissions dues
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <Label>Représentant</Label>
              <select
                value={codeRep}
                onChange={e => setCodeRep(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">— Tous —</option>
                {representants.map(r => (
                  <option key={r.code} value={r.code}>{r.code} — {r.nom}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Date début</Label>
              <Input type="date" value={dateDebut} onChange={e => setDateDebut(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Date fin</Label>
              <Input type="date" value={dateFin} onChange={e => setDateFin(e.target.value)} />
            </div>
            <div className="flex items-end">
              <Button className="w-full" onClick={calculer} disabled={calculant}>
                <Calculator className="h-4 w-4 mr-2" />
                {calculant ? 'Calcul…' : 'Calculer'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Résultats */}
      {resultats.length > 0 && (
        <>
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">
                    {resultats.length} facture{resultats.length > 1 ? 's' : ''} non commissionnée{resultats.length > 1 ? 's' : ''}
                  </CardTitle>
                  <CardDescription>
                    Cochez les factures à inclure dans le paiement
                  </CardDescription>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Commission sélectionnée</p>
                  <p className="text-xl font-bold text-primary">{totalSelectionne.toFixed(2)} €</p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/30">
                  <tr>
                    <th className="px-4 py-2 w-10">
                      <button onClick={toggleAll}>
                        {selectionnes.size === resultats.length
                          ? <CheckSquare className="h-4 w-4 text-primary" />
                          : <Square className="h-4 w-4 text-muted-foreground" />}
                      </button>
                    </th>
                    <th className="px-4 py-2 text-left font-medium text-muted-foreground">N° Facture</th>
                    <th className="px-4 py-2 text-left font-medium text-muted-foreground">Date</th>
                    <th className="px-4 py-2 text-left font-medium text-muted-foreground">Client</th>
                    <th className="px-4 py-2 text-left font-medium text-muted-foreground">Représentant</th>
                    <th className="px-4 py-2 text-left font-medium text-muted-foreground">Table</th>
                    <th className="px-4 py-2 text-right font-medium text-muted-foreground">CA HT</th>
                    <th className="px-4 py-2 text-right font-medium text-muted-foreground">Commission</th>
                    <th className="px-4 py-2 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {resultats.map(r => (
                    <>
                      <tr
                        key={r.facture_id}
                        className={`hover:bg-muted/20 transition-colors cursor-pointer ${selectionnes.has(r.facture_id) ? 'bg-primary/5' : ''}`}
                        onClick={() => toggle(r.facture_id)}
                      >
                        <td className="px-4 py-2.5" onClick={e => e.stopPropagation()}>
                          <button onClick={() => toggle(r.facture_id)}>
                            {selectionnes.has(r.facture_id)
                              ? <CheckSquare className="h-4 w-4 text-primary" />
                              : <Square className="h-4 w-4 text-muted-foreground" />}
                          </button>
                        </td>
                        <td className="px-4 py-2.5 font-mono font-semibold text-xs">{r.numero}</td>
                        <td className="px-4 py-2.5 text-muted-foreground text-xs">{r.date_emission}</td>
                        <td className="px-4 py-2.5">{r.client_nom}</td>
                        <td className="px-4 py-2.5 text-xs">
                          <Badge variant="outline" className="font-mono text-xs">{r.code_representant}</Badge>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground">
                          {r.table_commission_code || <span className="italic">—</span>}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs">
                          {r.total_ht.toFixed(2)} €
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold">
                          {r.montant_commission > 0
                            ? <span className="text-primary">{r.montant_commission.toFixed(2)} €</span>
                            : <span className="text-muted-foreground text-xs">0.00 €</span>
                          }
                        </td>
                        <td className="px-4 py-2.5">
                          {r.details && r.details.length > 0 && (
                            <button
                              onClick={e => { e.stopPropagation(); setDetail(detail === r.facture_id ? null : r.facture_id); }}
                            >
                              {detail === r.facture_id
                                ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                                : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
                            </button>
                          )}
                        </td>
                      </tr>
                      {detail === r.facture_id && r.details && r.details.length > 0 && (
                        <tr>
                          <td colSpan={9} className="px-8 pb-3 pt-0 bg-muted/5">
                            <table className="w-full text-xs border rounded mt-1">
                              <thead className="bg-muted/30">
                                <tr>
                                  <th className="px-2 py-1 text-left">Article</th>
                                  <th className="px-2 py-1 text-left">Désignation</th>
                                  <th className="px-2 py-1 text-right">Montant HT</th>
                                  <th className="px-2 py-1 text-right">Commission</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y">
                                {r.details.map((d, i) => (
                                  <tr key={i}>
                                    <td className="px-2 py-1 font-mono">{d.article_code}</td>
                                    <td className="px-2 py-1 text-muted-foreground">{d.designation}</td>
                                    <td className="px-2 py-1 text-right">{d.montant_ht.toFixed(2)} €</td>
                                    <td className="px-2 py-1 text-right font-medium text-primary">{d.montant_commission.toFixed(2)} €</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      )}
                    </>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* Enregistrement */}
          <Card className="border-primary/20 bg-primary/5">
            <CardHeader>
              <CardTitle className="text-base">
                Enregistrement du paiement — {totalSelectionne.toFixed(2)} €
              </CardTitle>
              <CardDescription>
                Miroir de PL_CREE_COMMISSION_REPRESENTANT() dans le WLangage
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Date de paiement *</Label>
                  <Input type="date" value={datePaiement} onChange={e => setDatePaiement(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Désignation</Label>
                  <Input
                    value={designation}
                    onChange={e => setDesignation(e.target.value)}
                    placeholder="Ex : Commissions T1 2025"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  onClick={enregistrer}
                  disabled={saving || selectionnes.size === 0}
                >
                  <Save className="h-4 w-4 mr-2" />
                  {saving ? 'Enregistrement…' : `Enregistrer (${selectionnes.size} facture${selectionnes.size > 1 ? 's' : ''})`}
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

// ─── Onglet : Paiements enregistrés ───────────────────────────────────────
function OngletPaiements() {
  const [paiements, setPaiements] = useState<PaiementCommission[]>([]);
  const [loading, setLoading] = useState(true);

  const charger = async () => {
    setLoading(true);
    try {
      const data = await api.commissions.listPaiements();
      setPaiements(data.items);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { charger(); }, []);

  const supprimer = async (id: string) => {
    if (!confirm('Supprimer ce paiement de commission ? Les factures seront dé-commissionnées.')) return;
    await api.commissions.supprimerPaiement(id);
    charger();
  };

  return (
    <Card>
      <CardContent className="p-0">
        {loading ? (
          <div className="py-16 text-center text-muted-foreground text-sm">Chargement…</div>
        ) : paiements.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <Euro className="h-10 w-10 mx-auto text-muted-foreground/40" />
            <p className="text-muted-foreground text-sm">Aucun paiement enregistré</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/30">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Date</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Représentant</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Désignation</th>
                <th className="px-4 py-3 text-right font-medium text-muted-foreground">Nb factures</th>
                <th className="px-4 py-3 text-right font-medium text-muted-foreground">Montant total</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {paiements.map(p => (
                <tr key={p.id} className="hover:bg-muted/20">
                  <td className="px-4 py-3 text-muted-foreground text-xs">{p.date_paiement}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="font-mono text-xs">{p.code_representant}</Badge>
                      <span className="text-muted-foreground text-xs">{p.nom_representant}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{p.designation || '—'}</td>
                  <td className="px-4 py-3 text-right">{p.nb_factures}</td>
                  <td className="px-4 py-3 text-right font-bold text-primary">
                    {p.montant_total.toFixed(2)} €
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      onClick={() => supprimer(p.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Page principale ───────────────────────────────────────────────────────
export default function CalculCommissions() {
  const [onglet, setOnglet] = useState<'calcul' | 'paiements'>('calcul');

  return (
    <div className="container mx-auto max-w-6xl px-6 py-10 space-y-8 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Commissions</h1>
        <p className="text-muted-foreground mt-1">
          Calcul automatique et suivi des commissions par représentant
        </p>
      </div>

      {/* Onglets */}
      <div className="flex gap-1 border-b">
        {([
          { key: 'calcul',    label: 'Calcul des commissions' },
          { key: 'paiements', label: 'Paiements enregistrés' },
        ] as const).map(o => (
          <button
            key={o.key}
            onClick={() => setOnglet(o.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
              onglet === o.key
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>

      {onglet === 'calcul'    && <OngletCalcul />}
      {onglet === 'paiements' && <OngletPaiements />}
    </div>
  );
}
