/**
 * LISTE_COMMISSIONS.WDW + FICHE_COMMISSION.wdw
 * Gestion des tables de calcul des commissions (ENTETE_COMMISSION + LGCOMMISSION)
 */
import { useEffect, useState } from 'react';
import { TableProperties, Plus, Pencil, Trash2, ChevronDown, ChevronRight, Save, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { api, TableCommission, LigneCommission } from '@/lib/api';

// ─── Formulaire d'une ligne de commission (palier) ─────────────────────────
function LignesEditor({
  lignes,
  onChange,
}: {
  lignes: LigneCommission[];
  onChange: (lignes: LigneCommission[]) => void;
}) {
  const ajouterLigne = (type: 'article' | 'global') => {
    onChange([...lignes, {
      type,
      article_code: '',
      article_designation: '',
      de: 0,
      a: 9999999,
      pourcentage: 0,
      fixe: 0,
      ligne: lignes.length,
    }]);
  };

  const modifierLigne = (i: number, champ: string, valeur: any) => {
    const nouvelles = [...lignes];
    (nouvelles[i] as any)[champ] = valeur;
    onChange(nouvelles);
  };

  const supprimerLigne = (i: number) => {
    onChange(lignes.filter((_, idx) => idx !== i));
  };

  const articles = lignes.filter(l => l.type === 'article');
  const globaux  = lignes.filter(l => l.type === 'global');
  const indexInOriginal = (type: string, idx: number) =>
    lignes.findIndex((l, i) => l.type === type && lignes.slice(0, i + 1).filter(x => x.type === type).length === idx + 1);

  const renderTable = (rows: LigneCommission[], type: 'article' | 'global', label: string) => (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <Button size="sm" variant="outline" onClick={() => ajouterLigne(type)}>
          <Plus className="h-3 w-3 mr-1" />Ajouter palier
        </Button>
      </div>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground italic px-2">Aucun palier</p>
      ) : (
        <table className="w-full text-xs border rounded-md overflow-hidden">
          <thead className="bg-muted/40">
            <tr>
              {type === 'article' && <th className="px-2 py-1.5 text-left font-medium">Article</th>}
              <th className="px-2 py-1.5 text-left font-medium">De (HT)</th>
              <th className="px-2 py-1.5 text-left font-medium">À (HT)</th>
              <th className="px-2 py-1.5 text-left font-medium">% Commission</th>
              <th className="px-2 py-1.5 text-left font-medium">Montant fixe</th>
              <th className="px-2 py-1.5" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((lg, i) => {
              const origIdx = indexInOriginal(type, i);
              return (
                <tr key={i} className="hover:bg-muted/20">
                  {type === 'article' && (
                    <td className="px-2 py-1">
                      <Input
                        className="h-6 text-xs font-mono"
                        value={lg.article_code}
                        onChange={e => modifierLigne(origIdx, 'article_code', e.target.value.toUpperCase())}
                        placeholder="CODE"
                      />
                    </td>
                  )}
                  <td className="px-2 py-1">
                    <Input
                      className="h-6 text-xs"
                      type="number"
                      step="0.01"
                      value={lg.de}
                      onChange={e => modifierLigne(origIdx, 'de', parseFloat(e.target.value) || 0)}
                    />
                  </td>
                  <td className="px-2 py-1">
                    <Input
                      className="h-6 text-xs"
                      type="number"
                      step="0.01"
                      value={lg.a}
                      onChange={e => modifierLigne(origIdx, 'a', parseFloat(e.target.value) || 0)}
                    />
                  </td>
                  <td className="px-2 py-1">
                    <Input
                      className="h-6 text-xs"
                      type="number"
                      step="0.01"
                      value={lg.pourcentage}
                      onChange={e => modifierLigne(origIdx, 'pourcentage', parseFloat(e.target.value) || 0)}
                    />
                  </td>
                  <td className="px-2 py-1">
                    <Input
                      className="h-6 text-xs"
                      type="number"
                      step="0.01"
                      value={lg.fixe}
                      onChange={e => modifierLigne(origIdx, 'fixe', parseFloat(e.target.value) || 0)}
                    />
                  </td>
                  <td className="px-2 py-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-5 w-5 text-destructive"
                      onClick={() => supprimerLigne(origIdx)}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      {renderTable(articles, 'article', 'Paliers par article (LGC_TYPE = C_ARTICLE)')}
      {renderTable(globaux,  'global',  'Paliers globaux (LGC_TYPE = C_GLOBAL)')}
    </div>
  );
}

// ─── Ligne expandable d'une table ─────────────────────────────────────────
function TableRow({
  table,
  onDeleted,
}: {
  table: TableCommission;
  onDeleted: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(false);
  const [form, setForm] = useState({ designation: table.designation, inclure_transport: table.inclure_transport });
  const [lignes, setLignes] = useState<LigneCommission[]>(table.lignes || []);
  const [saving, setSaving] = useState(false);

  const sauvegarder = async () => {
    setSaving(true);
    try {
      await api.tablesCommission.update(table.code, { ...form, lignes });
      setEdit(false);
    } finally {
      setSaving(false);
    }
  };

  const supprimer = async () => {
    if (!confirm(`Supprimer la table ${table.code} ?`)) return;
    await api.tablesCommission.delete(table.code);
    onDeleted();
  };

  return (
    <>
      <tr className="hover:bg-muted/20 transition-colors">
        <td className="px-4 py-3">
          <button
            onClick={() => setOpen(o => !o)}
            className="flex items-center gap-1.5 text-primary font-medium"
          >
            {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            <span className="font-mono">{table.code}</span>
          </button>
        </td>
        <td className="px-4 py-3">{table.designation}</td>
        <td className="px-4 py-3">
          <Badge variant={table.inclure_transport ? 'default' : 'secondary'}>
            {table.inclure_transport ? 'Oui' : 'Non'}
          </Badge>
        </td>
        <td className="px-4 py-3 text-muted-foreground text-xs">
          {(table.lignes || []).length} palier(s)
        </td>
        <td className="px-4 py-3">
          <div className="flex gap-1 justify-end">
            <Button size="icon" variant="ghost" onClick={() => { setOpen(true); setEdit(e => !e); }}>
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button size="icon" variant="ghost" className="text-destructive hover:text-destructive" onClick={supprimer}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </td>
      </tr>
      {open && (
        <tr>
          <td colSpan={5} className="px-4 pb-4 pt-0 bg-muted/5">
            <div className="border rounded-lg p-4 space-y-4">
              {edit ? (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label>Désignation</Label>
                      <Input
                        value={form.designation}
                        onChange={e => setForm(f => ({ ...f, designation: e.target.value }))}
                      />
                    </div>
                    <div className="flex items-center gap-2 mt-5">
                      <input
                        type="checkbox"
                        id={`transport-${table.code}`}
                        checked={form.inclure_transport}
                        onChange={e => setForm(f => ({ ...f, inclure_transport: e.target.checked }))}
                        className="h-4 w-4"
                      />
                      <Label htmlFor={`transport-${table.code}`}>Inclure transport (EC_TRANSPORT)</Label>
                    </div>
                  </div>
                  <LignesEditor lignes={lignes} onChange={setLignes} />
                  <div className="flex gap-2 justify-end pt-2">
                    <Button size="sm" variant="outline" onClick={() => setEdit(false)}>Annuler</Button>
                    <Button size="sm" onClick={sauvegarder} disabled={saving}>
                      <Save className="h-3.5 w-3.5 mr-1.5" />
                      {saving ? 'Sauvegarde…' : 'Enregistrer'}
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <div className="text-sm text-muted-foreground">Transport inclus : {table.inclure_transport ? 'Oui' : 'Non'}</div>
                  <LignesEditor lignes={table.lignes || []} onChange={() => {}} />
                </>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

// ─── Page principale ───────────────────────────────────────────────────────
export default function TableCommissionList() {
  const [tables, setTables] = useState<TableCommission[]>([]);
  const [loading, setLoading] = useState(true);
  const [ajout, setAjout] = useState(false);
  const [nouvForm, setNouvForm] = useState({ code: '', designation: '', inclure_transport: false });
  const [nouvLignes, setNouvLignes] = useState<LigneCommission[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const charger = async () => {
    setLoading(true);
    try { setTables(await api.tablesCommission.list()); } finally { setLoading(false); }
  };

  useEffect(() => { charger(); }, []);

  const creer = async () => {
    setError('');
    setSaving(true);
    try {
      await api.tablesCommission.create({ ...nouvForm, lignes: nouvLignes });
      setAjout(false);
      setNouvForm({ code: '', designation: '', inclure_transport: false });
      setNouvLignes([]);
      charger();
    } catch (e: any) {
      setError(e.message || 'Erreur');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container mx-auto max-w-5xl px-6 py-10 space-y-8 animate-fade-in">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Tables de commission</h1>
          <p className="text-muted-foreground mt-1">
            Grilles de calcul (ENTETE_COMMISSION + LGCOMMISSION)
          </p>
        </div>
        <Button onClick={() => setAjout(a => !a)}>
          <Plus className="h-4 w-4 mr-2" />Nouvelle table
        </Button>
      </div>

      {/* Formulaire nouvelle table */}
      {ajout && (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader>
            <CardTitle className="text-base">Nouvelle table de commission</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Code (EC_CODE) *</Label>
                <Input
                  value={nouvForm.code}
                  onChange={e => setNouvForm(f => ({ ...f, code: e.target.value.toUpperCase() }))}
                  placeholder="Ex : STANDARD"
                  className="font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Désignation *</Label>
                <Input
                  value={nouvForm.designation}
                  onChange={e => setNouvForm(f => ({ ...f, designation: e.target.value }))}
                  placeholder="Libellé de la table"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="transport-new"
                checked={nouvForm.inclure_transport}
                onChange={e => setNouvForm(f => ({ ...f, inclure_transport: e.target.checked }))}
                className="h-4 w-4"
              />
              <Label htmlFor="transport-new">Inclure transport (EC_TRANSPORT)</Label>
            </div>
            <LignesEditor lignes={nouvLignes} onChange={setNouvLignes} />
            {error && <p className="text-sm text-destructive">{error}</p>}
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setAjout(false)}>Annuler</Button>
              <Button onClick={creer} disabled={saving}>
                <Save className="h-4 w-4 mr-2" />{saving ? 'Sauvegarde…' : 'Créer'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-16 text-center text-muted-foreground text-sm">Chargement…</div>
          ) : tables.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <TableProperties className="h-10 w-10 mx-auto text-muted-foreground/40" />
              <p className="text-muted-foreground text-sm">Aucune table de commission</p>
              <Button size="sm" onClick={() => setAjout(true)}>
                <Plus className="h-3.5 w-3.5 mr-1.5" />Créer
              </Button>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/30">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Code</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Désignation</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Transport</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Paliers</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {tables.map(t => (
                  <TableRow key={t.code} table={t} onDeleted={charger} />
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
