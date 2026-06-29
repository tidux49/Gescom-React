/**
 * Fiche_REPRESENTANT.wdw — Création / modification d'un représentant
 */
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { api, TableCommission } from '@/lib/api';

export default function RepresentantForm() {
  const navigate = useNavigate();
  const { code } = useParams<{ code: string }>();
  const isEdit = Boolean(code);

  const [tables, setTables] = useState<TableCommission[]>([]);
  const [form, setForm] = useState({
    code: '',
    nom: '',
    telephone: '',
    email: '',
    adresse: '',
    table_calcul_code: '',
    actif: true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.tablesCommission.list().then(setTables);
    if (isEdit && code) {
      api.representants.get(code).then(rep => {
        setForm({
          code: rep.code,
          nom: rep.nom,
          telephone: rep.telephone || '',
          email: rep.email || '',
          adresse: rep.adresse || '',
          table_calcul_code: rep.table_calcul_code || '',
          actif: rep.actif,
        });
      });
    }
  }, [code]);

  const sauvegarder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (isEdit && code) {
        await api.representants.update(code, {
          nom: form.nom,
          telephone: form.telephone,
          email: form.email,
          adresse: form.adresse,
          table_calcul_code: form.table_calcul_code,
          actif: form.actif,
        });
      } else {
        await api.representants.create(form);
      }
      navigate('/representants');
    } catch (e: any) {
      setError(e.message || 'Erreur lors de la sauvegarde');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container mx-auto max-w-2xl px-6 py-10 space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/representants')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold">
            {isEdit ? 'Modifier le représentant' : 'Nouveau représentant'}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isEdit ? `Code : ${code}` : 'Fiche représentant'}
          </p>
        </div>
      </div>

      <form onSubmit={sauvegarder} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Identification</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="code">Code *</Label>
                <Input
                  id="code"
                  value={form.code}
                  onChange={e => setForm(f => ({ ...f, code: e.target.value.toUpperCase() }))}
                  disabled={isEdit}
                  required
                  placeholder="Ex : REP01"
                  className="font-mono"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="nom">Nom *</Label>
                <Input
                  id="nom"
                  value={form.nom}
                  onChange={e => setForm(f => ({ ...f, nom: e.target.value }))}
                  required
                  placeholder="Nom complet"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="telephone">Téléphone</Label>
                <Input
                  id="telephone"
                  value={form.telephone}
                  onChange={e => setForm(f => ({ ...f, telephone: e.target.value }))}
                  placeholder="06 00 00 00 00"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  placeholder="rep@example.com"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="adresse">Adresse</Label>
              <Input
                id="adresse"
                value={form.adresse}
                onChange={e => setForm(f => ({ ...f, adresse: e.target.value }))}
                placeholder="Adresse postale"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Table de commission</CardTitle>
            <CardDescription>
              Table de calcul utilisée pour les commissions de ce représentant (TableCalcul dans WLangage)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="table">Table de commission</Label>
              <select
                id="table"
                value={form.table_calcul_code}
                onChange={e => setForm(f => ({ ...f, table_calcul_code: e.target.value }))}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">— Aucune table —</option>
                {tables.map(t => (
                  <option key={t.code} value={t.code}>
                    {t.code} — {t.designation}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="actif"
                checked={form.actif}
                onChange={e => setForm(f => ({ ...f, actif: e.target.checked }))}
                className="h-4 w-4 rounded border-input"
              />
              <Label htmlFor="actif">Représentant actif</Label>
            </div>
          </CardContent>
        </Card>

        {error && (
          <p className="text-sm text-destructive bg-destructive/10 rounded-md px-4 py-2">{error}</p>
        )}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => navigate('/representants')}>
            Annuler
          </Button>
          <Button type="submit" disabled={saving}>
            <Save className="h-4 w-4 mr-2" />
            {saving ? 'Sauvegarde…' : 'Enregistrer'}
          </Button>
        </div>
      </form>
    </div>
  );
}
