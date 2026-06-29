import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Package2, Plus, AlertTriangle, Search, RefreshCw, Eye, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { api, type Lot } from '@/lib/api';

// ─── Statut config ───────────────────────────────────────────────────────────

type BadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline';

const STATUT_CONFIG: Record<string, { label: string; variant: BadgeVariant; cls?: string }> = {
  conditionnable:     { label: 'Conditionnable',    variant: 'secondary', cls: 'bg-green-100 text-green-800 border-green-200' },
  test_en_cours:      { label: 'Test en cours',      variant: 'default' },
  brut_trie:          { label: 'Brut trié',          variant: 'outline',   cls: 'text-yellow-700 border-yellow-400' },
  brut_non_trie:      { label: 'Brut non trié',      variant: 'outline' },
  non_conditionnable: { label: 'Non conditionnable', variant: 'destructive' },
  epuise:             { label: 'Épuisé',             variant: 'outline',   cls: 'text-muted-foreground' },
};

const STATUTS_CALIBRE = [
  { value: '', label: 'Tous statuts' },
  { value: 'conditionnable', label: 'Conditionnable' },
  { value: 'test_en_cours', label: 'Test en cours' },
  { value: 'non_conditionnable', label: 'Non conditionnable' },
  { value: 'epuise', label: 'Épuisé' },
];

const STATUTS_BRUT = [
  { value: '', label: 'Tous statuts' },
  { value: 'brut_trie', label: 'Brut trié' },
  { value: 'brut_non_trie', label: 'Brut non trié' },
  { value: 'epuise', label: 'Épuisé' },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

const fmtPoids = (v: number) =>
  v ? v.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' kg' : '—';

const fmtPct = (v: number) => (v ? `${v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %` : '—');

function StatutBadge({ statut }: { statut: string }) {
  const cfg = STATUT_CONFIG[statut] ?? { label: statut, variant: 'outline' as BadgeVariant };
  return (
    <Badge variant={cfg.variant} className={cn('text-xs', cfg.cls)}>
      {cfg.label}
    </Badge>
  );
}

// ─── Page principale ─────────────────────────────────────────────────────────

export default function LotList() {
  const navigate = useNavigate();
  const [lots, setLots] = useState<Lot[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filtres
  const [typeLot, setTypeLot] = useState('');
  const [statut, setStatut] = useState('');
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [exclureEpuises, setExclureEpuises] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  // Réinitialiser statut si le type change
  useEffect(() => {
    setStatut('');
  }, [typeLot]);

  const statuts = typeLot === 'calibre' ? STATUTS_CALIBRE : typeLot === 'brut' ? STATUTS_BRUT : [
    { value: '', label: 'Tous statuts' },
    ...STATUTS_BRUT.slice(1),
    ...STATUTS_CALIBRE.slice(1),
  ];

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.lots.list({
        type_lot: typeLot || undefined,
        statut: statut || undefined,
        q: debouncedQ || undefined,
        exclure_epuises: exclureEpuises || undefined,
        limit: 200,
      });
      setLots(res.items);
      setTotal(res.total);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [typeLot, statut, debouncedQ, exclureEpuises]);

  useEffect(() => { load(); }, [load]);

  const nbAlertes = lots.filter(l => l.germination_a_prevoir || l.conditionnement_a_prevoir).length;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="container mx-auto max-w-7xl px-6 py-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <Package2 className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">Lots</h1>
                <p className="text-sm text-muted-foreground">
                  {loading ? '…' : `${total} lot${total !== 1 ? 's' : ''}`}
                  {nbAlertes > 0 && (
                    <span className="ml-2 text-orange-600 font-medium">
                      · {nbAlertes} alerte{nbAlertes !== 1 ? 's' : ''}
                    </span>
                  )}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => navigate('/lots/reception')}>
                <Plus className="h-4 w-4 mr-2" />
                Nouvelle réception
              </Button>
              <Button onClick={() => navigate('/lots/new')}>
                <Plus className="h-4 w-4 mr-2" />
                Ajouter un lot
              </Button>
            </div>
          </div>

          {/* Filtres */}
          <div className="mt-5 flex flex-wrap gap-3 items-center">
            {/* Type lot */}
            <select
              value={typeLot}
              onChange={e => setTypeLot(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="">Tous types</option>
              <option value="calibre">Lots calibrés</option>
              <option value="brut">Lots bruts</option>
            </select>

            {/* Statut */}
            <select
              value={statut}
              onChange={e => setStatut(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
            >
              {statuts.map(s => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>

            {/* Recherche */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Code lot, variété, producteur…"
                className="pl-9 h-9"
                value={q}
                onChange={e => setQ(e.target.value)}
              />
            </div>

            {/* Exclure épuisés */}
            <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
              <input
                type="checkbox"
                checked={exclureEpuises}
                onChange={e => setExclureEpuises(e.target.checked)}
                className="h-4 w-4 rounded border-input"
              />
              Exclure épuisés
            </label>

            <Button variant="ghost" size="icon" onClick={load} title="Actualiser">
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            </Button>
          </div>
        </div>
      </div>

      {/* Tableau */}
      <div className="container mx-auto max-w-7xl px-6 py-6">
        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-2">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="h-12 animate-pulse rounded bg-muted" />
            ))}
          </div>
        ) : lots.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
              <Package2 className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold">Aucun lot trouvé</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Modifiez vos filtres ou ajoutez un nouveau lot.
            </p>
            <Button className="mt-4" onClick={() => navigate('/lots/new')}>
              <Plus className="h-4 w-4 mr-2" />
              Ajouter un lot
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-md border bg-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40">
                  <th className="px-3 py-3 text-left font-medium text-muted-foreground whitespace-nowrap">Code Lot</th>
                  <th className="px-3 py-3 text-left font-medium text-muted-foreground whitespace-nowrap">Variété</th>
                  <th className="px-3 py-3 text-left font-medium text-muted-foreground whitespace-nowrap">Producteur</th>
                  <th className="px-3 py-3 text-center font-medium text-muted-foreground whitespace-nowrap">Année</th>
                  <th className="px-3 py-3 text-left font-medium text-muted-foreground whitespace-nowrap">Statut</th>
                  <th className="px-3 py-3 text-right font-medium text-muted-foreground whitespace-nowrap">Poids Brut</th>
                  <th className="px-3 py-3 text-right font-medium text-muted-foreground whitespace-nowrap">Poids Net</th>
                  <th className="px-3 py-3 text-right font-medium text-muted-foreground whitespace-nowrap">PMG</th>
                  <th className="px-3 py-3 text-right font-medium text-muted-foreground whitespace-nowrap">Germi%</th>
                  <th className="px-3 py-3 text-center font-medium text-muted-foreground whitespace-nowrap">Germi à prévoir</th>
                  <th className="px-3 py-3 text-center font-medium text-muted-foreground whitespace-nowrap">Condi à prévoir</th>
                  <th className="px-3 py-3 text-right font-medium text-muted-foreground whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {lots.map(lot => {
                  const hasAlerte = lot.germination_a_prevoir || lot.conditionnement_a_prevoir;
                  return (
                    <tr
                      key={lot.code_lot}
                      className={cn(
                        'hover:bg-muted/30 transition-colors',
                        hasAlerte && 'bg-orange-50/50 dark:bg-orange-950/10',
                      )}
                    >
                      {/* Code Lot */}
                      <td className="px-3 py-2 font-mono text-xs font-medium whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          {hasAlerte && (
                            <AlertTriangle className="h-3.5 w-3.5 text-orange-500 shrink-0" />
                          )}
                          {lot.code_lot}
                        </div>
                      </td>

                      {/* Variété */}
                      <td className="px-3 py-2 whitespace-nowrap">
                        <p className="font-medium truncate max-w-[140px]">{lot.lib_variete || lot.code_variete}</p>
                        {lot.lib_espece && (
                          <p className="text-xs text-muted-foreground truncate max-w-[140px]">{lot.lib_espece}</p>
                        )}
                      </td>

                      {/* Producteur */}
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span className="truncate max-w-[130px] block">{lot.lib_producteur || lot.code_fournisseur}</span>
                      </td>

                      {/* Année */}
                      <td className="px-3 py-2 text-center whitespace-nowrap">{lot.annee_recolte}</td>

                      {/* Statut */}
                      <td className="px-3 py-2 whitespace-nowrap">
                        <StatutBadge statut={lot.statut} />
                      </td>

                      {/* Poids Brut */}
                      <td className="px-3 py-2 text-right whitespace-nowrap text-muted-foreground">
                        {fmtPoids(lot.poids_livre_brut)}
                      </td>

                      {/* Poids Net */}
                      <td className="px-3 py-2 text-right whitespace-nowrap text-muted-foreground">
                        {fmtPoids(lot.poids_livre_net)}
                      </td>

                      {/* PMG */}
                      <td className="px-3 py-2 text-right whitespace-nowrap text-muted-foreground">
                        {lot.pmg ? `${lot.pmg} g` : '—'}
                      </td>

                      {/* Germi% */}
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        {fmtPct(lot.germination_taux)}
                      </td>

                      {/* Germi à prévoir */}
                      <td className="px-3 py-2 text-center">
                        {lot.germination_a_prevoir ? (
                          <span className="inline-flex items-center gap-1 text-orange-600 text-xs font-medium">
                            <AlertTriangle className="h-3.5 w-3.5" /> Oui
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </td>

                      {/* Condi à prévoir */}
                      <td className="px-3 py-2 text-center">
                        {lot.conditionnement_a_prevoir ? (
                          <span className="inline-flex items-center gap-1 text-orange-600 text-xs font-medium">
                            <AlertTriangle className="h-3.5 w-3.5" /> Oui
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1 justify-end">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title="Modifier"
                            onClick={() => navigate(`/lots/${encodeURIComponent(lot.code_lot)}/edit`)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title="Ventes"
                            onClick={() => navigate(`/lots/${encodeURIComponent(lot.code_lot)}/ventes`)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
