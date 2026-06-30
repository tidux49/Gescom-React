/**
 * Phase 15 — Programme de Fidélité
 * Miroir de FEN_GESTION_FIDELITE.wdw / cFidelite.wdc / CP_GRC.wdg
 *
 * 3 types (cst_Passage, cst_CA, cst_Point)
 * 4 tranches CA + 4 tranches Points
 * Récompenses : RemiseCadeau, ArticleCadeau, ChequeCadeau
 */
import { useEffect, useState } from 'react';
import { Star, Settings, Users, Trophy, TrendingUp, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

const API = '/api';

type Tab = 'config' | 'classement';

interface FideliteConfig {
  actif: boolean;
  nb_jours_ca: number; nb_jours_points: number; nb_jours_passage: number;
  tranche_ca_1: number; tranche_ca_2: number; tranche_ca_3: number; tranche_ca_4: number;
  tranche_pt_1: number; tranche_pt_2: number; tranche_pt_3: number; tranche_pt_4: number;
  nb_passages: number;
  recompense_remise: boolean; palier_remise: number;
  recompense_cadeau: boolean; liste_cadeaux: string;
  recompense_cheque_cadeau: boolean;
  demande_vente: boolean; pas_fidelite_si_remise: boolean;
  periode_debut_desactivee: string; periode_fin_desactivee: string;
}

interface ClientFidelite {
  client_id: string; client_nom: string;
  actif: boolean; type_calcul: string;
  nb_points: number; ca_fidelite: number; nb_passage: number;
  date_demarrage: string; date_fin: string;
}

const DEFAULT_CONFIG: FideliteConfig = {
  actif: true,
  nb_jours_ca: 365, nb_jours_points: 365, nb_jours_passage: 365,
  tranche_ca_1: 100, tranche_ca_2: 250, tranche_ca_3: 500, tranche_ca_4: 1000,
  tranche_pt_1: 50, tranche_pt_2: 100, tranche_pt_3: 200, tranche_pt_4: 500,
  nb_passages: 10,
  recompense_remise: true, palier_remise: 10,
  recompense_cadeau: false, liste_cadeaux: '',
  recompense_cheque_cadeau: false,
  demande_vente: true, pas_fidelite_si_remise: false,
  periode_debut_desactivee: '', periode_fin_desactivee: '',
};

function ConfigTab() {
  const [config, setConfig] = useState<FideliteConfig>(DEFAULT_CONFIG);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch(`${API}/fidelite/config`)
      .then(r => r.json())
      .then(d => setConfig({ ...DEFAULT_CONFIG, ...d }));
  }, []);

  const set = (k: keyof FideliteConfig, v: unknown) =>
    setConfig(c => ({ ...c, [k]: v }));

  const save = async () => {
    setSaving(true);
    try {
      await fetch(`${API}/fidelite/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally { setSaving(false); }
  };

  return (
    <div className="space-y-6">
      {/* Activation */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Activation</CardTitle>
        </CardHeader>
        <CardContent>
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={config.actif} onChange={e => set('actif', e.target.checked)} className="h-4 w-4" />
            <span className="text-sm font-medium">Programme de fidélité actif</span>
          </label>
        </CardContent>
      </Card>

      {/* Périodes */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Périodes de cumul (jours)</CardTitle>
          <CardDescription>Durée de validité des cumuls par type — FI_CASurXjours, FI_PointSurXjours, FI_PassageSurXjours</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label>CA (jours)</Label>
            <Input type="number" value={config.nb_jours_ca} onChange={e => set('nb_jours_ca', +e.target.value)} min={1} />
          </div>
          <div className="space-y-2">
            <Label>Points (jours)</Label>
            <Input type="number" value={config.nb_jours_points} onChange={e => set('nb_jours_points', +e.target.value)} min={1} />
          </div>
          <div className="space-y-2">
            <Label>Passages (jours)</Label>
            <Input type="number" value={config.nb_jours_passage} onChange={e => set('nb_jours_passage', +e.target.value)} min={1} />
          </div>
        </CardContent>
      </Card>

      {/* Tranches */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tranches de récompense</CardTitle>
          <CardDescription>moFI_CA_Tranche1..4 / moFI_PT_Tranche1..4</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <p className="text-sm font-medium mb-3">Tranches CA (€)</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {([1,2,3,4] as const).map(n => (
                <div key={n} className="space-y-1">
                  <Label className="text-xs">Tranche {n}</Label>
                  <Input type="number" value={(config as any)[`tranche_ca_${n}`]} onChange={e => set(`tranche_ca_${n}` as any, +e.target.value)} min={0} step={0.01} />
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="text-sm font-medium mb-3">Tranches Points</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {([1,2,3,4] as const).map(n => (
                <div key={n} className="space-y-1">
                  <Label className="text-xs">Tranche {n}</Label>
                  <Input type="number" value={(config as any)[`tranche_pt_${n}`]} onChange={e => set(`tranche_pt_${n}` as any, +e.target.value)} min={0} step={0.01} />
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-2 max-w-xs">
            <Label>Nb passages requis</Label>
            <Input type="number" value={config.nb_passages} onChange={e => set('nb_passages', +e.target.value)} min={1} />
          </div>
        </CardContent>
      </Card>

      {/* Récompenses */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Récompenses</CardTitle>
          <CardDescription>bFI_RecompenseRemise / bFI_Recompensecadeau / bFI_RecompenseChequeCadeau</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4 flex-wrap">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={config.recompense_remise} onChange={e => set('recompense_remise', e.target.checked)} className="h-4 w-4" />
              <span className="text-sm">Remise en €</span>
            </label>
            {config.recompense_remise && (
              <div className="flex items-center gap-2">
                <Label className="text-sm whitespace-nowrap">Montant remise (€)</Label>
                <Input type="number" value={config.palier_remise} onChange={e => set('palier_remise', +e.target.value)} min={0} step={0.5} className="w-24" />
              </div>
            )}
          </div>
          <div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={config.recompense_cadeau} onChange={e => set('recompense_cadeau', e.target.checked)} className="h-4 w-4" />
              <span className="text-sm">Article cadeau</span>
            </label>
            {config.recompense_cadeau && (
              <div className="mt-2 space-y-1">
                <Label className="text-xs">Codes articles (un par ligne)</Label>
                <textarea value={config.liste_cadeaux} onChange={e => set('liste_cadeaux', e.target.value)} rows={3} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono" />
              </div>
            )}
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={config.recompense_cheque_cadeau} onChange={e => set('recompense_cheque_cadeau', e.target.checked)} className="h-4 w-4" />
            <span className="text-sm">Chèque cadeau</span>
          </label>
        </CardContent>
      </Card>

      {/* Options */}
      <Card>
        <CardHeader><CardTitle className="text-base">Options</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={config.demande_vente} onChange={e => set('demande_vente', e.target.checked)} className="h-4 w-4" />
            <span className="text-sm">Demander confirmation lors de la vente (bFI_DemandeVente)</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={config.pas_fidelite_si_remise} onChange={e => set('pas_fidelite_si_remise', e.target.checked)} className="h-4 w-4" />
            <span className="text-sm">Pas de fidélité si remise (bFI_PasFidelietSiremise)</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="space-y-2">
              <Label>Début période désactivée</Label>
              <Input type="date" value={config.periode_debut_desactivee} onChange={e => set('periode_debut_desactivee', e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Fin période désactivée</Label>
              <Input type="date" value={config.periode_fin_desactivee} onChange={e => set('periode_fin_desactivee', e.target.value)} />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={save} disabled={saving}>
          {saved ? '✓ Enregistré' : 'Enregistrer la configuration'}
        </Button>
      </div>
    </div>
  );
}

function ClassementTab() {
  const [items, setItems] = useState<ClientFidelite[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API}/fidelite/classement?limit=50`)
      .then(r => r.json())
      .then(d => { setItems(d || []); setLoading(false); });
  }, []);

  const reset = async (clientId: string, nom: string) => {
    if (!confirm(`Réinitialiser la fidélité de ${nom} ?`)) return;
    await fetch(`${API}/fidelite/clients/${clientId}/reset`, { method: 'POST' });
    setItems(prev => prev.map(c => c.client_id === clientId
      ? { ...c, nb_points: 0, ca_fidelite: 0, nb_passage: 0 }
      : c));
  };

  return (
    <div className="space-y-4">
      {loading ? (
        <p className="text-muted-foreground text-sm text-center py-8">Chargement…</p>
      ) : items.length === 0 ? (
        <Card className="py-12 text-center">
          <Trophy className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
          <p className="text-muted-foreground">Aucun client avec fidélité enregistrée</p>
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm min-w-[540px]">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left px-4 py-3 font-medium">Client</th>
                <th className="text-left px-4 py-3 font-medium">Type</th>
                <th className="text-right px-4 py-3 font-medium">CA fidélité</th>
                <th className="text-right px-4 py-3 font-medium">Points</th>
                <th className="text-right px-4 py-3 font-medium">Passages</th>
                <th className="text-center px-4 py-3 font-medium">Début</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {items.map(c => (
                <tr key={c.client_id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 font-medium">{c.client_nom || c.client_id}</td>
                  <td className="px-4 py-3">
                    <Badge variant="secondary" className="text-xs">{c.type_calcul}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right">{c.ca_fidelite?.toFixed(2)} €</td>
                  <td className="px-4 py-3 text-right">{c.nb_points}</td>
                  <td className="px-4 py-3 text-right">{c.nb_passage}</td>
                  <td className="px-4 py-3 text-center text-muted-foreground">{c.date_demarrage}</td>
                  <td className="px-4 py-3">
                    <Button
                      variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground"
                      title="Réinitialiser la fidélité"
                      onClick={() => reset(c.client_id, c.client_nom)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function FidelitePage() {
  const [tab, setTab] = useState<Tab>('config');

  return (
    <div className="p-4 sm:p-6 space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Star className="h-6 w-6 text-primary" />Programme de fidélité
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Configuration et suivi des points de fidélité clients
        </p>
      </div>

      <div className="flex gap-1 border-b">
        {([['config', 'Configuration', Settings], ['classement', 'Classement clients', Trophy]] as const).map(([t, label, Icon]) => (
          <button
            key={t}
            onClick={() => setTab(t as Tab)}
            className={cn(
              'flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors',
              tab === t ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon className="h-4 w-4" />{label}
          </button>
        ))}
      </div>

      {tab === 'config' ? <ConfigTab /> : <ClassementTab />}
    </div>
  );
}
