import { useState, useEffect } from 'react';
import { Plus, Pencil, Trash2, Check, X, UsersRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { api, FamilleClient } from '@/lib/api';
import { cn } from '@/lib/utils';

const MODE_ENVOI = ['', 'Courrier', 'Email', 'Aucun'];

const emptyForm = (): Omit<FamilleClient, 'id'> => ({
  code: '',
  libelle: '',
  civilite: '',
  mode_envoi_catalogue: '',
  support_bl: '',
  support_commande: '',
  support_devis: '',
  support_facture: '',
  relance: true,
  releve_facture: true,
  une_facture_par_bl: false,
  une_fact_par_livre: false,
  observation: '',
  mode_reglement_defaut: '',
  pays_defaut: '',
  transporteur_defaut: '',
});

export default function FamilleClientList() {
  const [items, setItems] = useState<FamilleClient[]>([]);
  const [editing, setEditing] = useState<string | null>(null); // 'new' | id
  const [form, setForm] = useState(emptyForm());
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      setLoading(true);
      const data = await api.famillesClients.list();
      setItems(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const startNew = () => {
    setForm(emptyForm());
    setEditing('new');
    setError('');
  };

  const startEdit = (item: FamilleClient) => {
    setForm({ ...item });
    setEditing(item.id);
    setError('');
  };

  const cancel = () => { setEditing(null); setError(''); };

  const set = (k: keyof typeof form, v: any) => setForm(f => ({ ...f, [k]: v }));

  const save = async () => {
    if (!form.libelle.trim()) { setError('Libellé obligatoire'); return; }
    if (editing === 'new' && !form.code.trim()) { setError('Code obligatoire'); return; }
    setSaving(true);
    setError('');
    try {
      if (editing === 'new') {
        await api.famillesClients.create({ ...form, code: form.code.toUpperCase() });
      } else {
        const { code, ...rest } = form;
        await api.famillesClients.update(editing!, rest);
      }
      await load();
      setEditing(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item: FamilleClient) => {
    if (!confirm(`Supprimer la famille client "${item.code} — ${item.libelle}" ?`)) return;
    try {
      await api.famillesClients.delete(item.id);
      await load();
    } catch (e: any) {
      alert(e.message);
    }
  };

  return (
    <div className="container mx-auto max-w-5xl px-6 py-8 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <UsersRound className="h-5 w-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold">Familles clients</h1>
          <p className="text-muted-foreground text-sm">Catégories de clients et paramètres associés</p>
        </div>
        <Badge variant="secondary" className="text-sm">{items.length}</Badge>
        <Button onClick={startNew} disabled={editing === 'new'}>
          <Plus className="h-4 w-4 mr-2" />Ajouter
        </Button>
      </div>

      {/* Formulaire inline */}
      {editing !== null && (
        <Card className="border-primary/40 bg-primary/5">
          <CardContent className="pt-5 space-y-4">
            <p className="font-semibold text-sm">
              {editing === 'new' ? 'Nouvelle famille client' : 'Modifier la famille client'}
            </p>

            {/* Identification */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="fc-code">Code *</Label>
                <Input
                  id="fc-code"
                  placeholder="GRA"
                  value={form.code}
                  onChange={e => set('code', e.target.value.toUpperCase())}
                  className="font-mono"
                  readOnly={editing !== 'new'}
                  disabled={editing !== 'new'}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="fc-libelle">Libellé *</Label>
                <Input
                  id="fc-libelle"
                  placeholder="Grandes surfaces"
                  value={form.libelle}
                  onChange={e => set('libelle', e.target.value)}
                />
              </div>
            </div>

            {/* Paramètres catalogue */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="fc-civilite">Civilité défaut</Label>
                <Input
                  id="fc-civilite"
                  placeholder="M., Mme, …"
                  value={form.civilite}
                  onChange={e => set('civilite', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fc-envoi">Mode envoi catalogue</Label>
                <select
                  id="fc-envoi"
                  value={form.mode_envoi_catalogue}
                  onChange={e => set('mode_envoi_catalogue', e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {MODE_ENVOI.map(m => (
                    <option key={m} value={m}>{m || '— Aucun —'}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fc-reglement">Mode règlement défaut</Label>
                <Input
                  id="fc-reglement"
                  placeholder="Virement, Chèque…"
                  value={form.mode_reglement_defaut}
                  onChange={e => set('mode_reglement_defaut', e.target.value)}
                />
              </div>
            </div>

            {/* Supports documents */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="fc-sbl">Support BL</Label>
                <Input id="fc-sbl" placeholder="Papier" value={form.support_bl} onChange={e => set('support_bl', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fc-scmd">Support commande</Label>
                <Input id="fc-scmd" placeholder="Email" value={form.support_commande} onChange={e => set('support_commande', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fc-sdev">Support devis</Label>
                <Input id="fc-sdev" placeholder="Email" value={form.support_devis} onChange={e => set('support_devis', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fc-sfact">Support facture</Label>
                <Input id="fc-sfact" placeholder="Papier" value={form.support_facture} onChange={e => set('support_facture', e.target.value)} />
              </div>
            </div>

            {/* Options booléennes */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-2">
              {([
                ['relance', 'Relances actives'],
                ['releve_facture', 'Relevé de facture'],
                ['une_facture_par_bl', 'Une facture par BL'],
                ['une_fact_par_livre', 'Une facture par livre'],
              ] as [keyof typeof form, string][]).map(([k, label]) => (
                <label key={k} className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={!!form[k]}
                    onChange={e => set(k, e.target.checked)}
                    className="h-4 w-4 rounded border-input accent-primary"
                  />
                  <span className="text-sm">{label}</span>
                </label>
              ))}
            </div>

            {/* Pays & Transporteur */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="fc-pays">Pays défaut</Label>
                <Input id="fc-pays" placeholder="France" value={form.pays_defaut} onChange={e => set('pays_defaut', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fc-transport">Transporteur défaut</Label>
                <Input id="fc-transport" placeholder="TNT" value={form.transporteur_defaut} onChange={e => set('transporteur_defaut', e.target.value)} />
              </div>
            </div>

            {/* Observation */}
            <div className="space-y-1.5">
              <Label htmlFor="fc-obs">Observation</Label>
              <textarea
                id="fc-obs"
                rows={2}
                placeholder="Remarques sur cette famille de clients…"
                value={form.observation}
                onChange={e => set('observation', e.target.value)}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
              />
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}
            <div className="flex gap-2">
              <Button onClick={save} disabled={saving}>
                <Check className="h-4 w-4 mr-1" />{saving ? 'Enregistrement…' : 'Enregistrer'}
              </Button>
              <Button variant="outline" onClick={cancel}>
                <X className="h-4 w-4 mr-1" />Annuler
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tableau */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-16 text-center text-muted-foreground text-sm">Chargement…</div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-muted-foreground text-sm">Aucune famille client configurée</p>
              <Button size="sm" onClick={startNew}><Plus className="h-4 w-4 mr-1" />Ajouter</Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[680px]">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground w-24">Code</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Libellé</th>
                    <th className="text-center px-3 py-3 font-medium text-muted-foreground w-20">Relance</th>
                    <th className="text-center px-3 py-3 font-medium text-muted-foreground w-20">Relevé</th>
                    <th className="text-center px-3 py-3 font-medium text-muted-foreground w-28 hidden md:table-cell">1 fact./BL</th>
                    <th className="text-left px-3 py-3 font-medium text-muted-foreground hidden lg:table-cell">Mode envoi</th>
                    <th className="px-4 py-3 w-24" />
                  </tr>
                </thead>
                <tbody>
                  {items.map(item => (
                    <tr
                      key={item.id}
                      className={cn('border-b last:border-0 hover:bg-muted/30 transition-colors', editing === item.id && 'bg-primary/5')}
                    >
                      <td className="px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap">{item.code}</td>
                      <td className="px-4 py-3 font-medium">{item.libelle}</td>
                      <td className="px-3 py-3 text-center">
                        {item.relance
                          ? <Badge variant="secondary" className="bg-green-100 text-green-700 text-xs">Oui</Badge>
                          : <Badge variant="outline" className="text-xs">Non</Badge>}
                      </td>
                      <td className="px-3 py-3 text-center">
                        {item.releve_facture
                          ? <Badge variant="secondary" className="bg-green-100 text-green-700 text-xs">Oui</Badge>
                          : <Badge variant="outline" className="text-xs">Non</Badge>}
                      </td>
                      <td className="px-3 py-3 text-center hidden md:table-cell">
                        {item.une_facture_par_bl
                          ? <Badge variant="secondary" className="bg-blue-100 text-blue-700 text-xs">Oui</Badge>
                          : <Badge variant="outline" className="text-xs">Non</Badge>}
                      </td>
                      <td className="px-3 py-3 text-muted-foreground hidden lg:table-cell text-xs">
                        {item.mode_envoi_catalogue || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => startEdit(item)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive"
                            onClick={() => remove(item)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
