import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api, type ClientCreate } from '@/lib/api';

type FormData = Partial<ClientCreate>;

const Field = ({
  label, id, value, onChange, type = 'text', placeholder = '',
}: {
  label: string; id: string; value: string | number; onChange: (v: string) => void;
  type?: string; placeholder?: string;
}) => (
  <div className="space-y-1.5">
    <Label htmlFor={id}>{label}</Label>
    <Input
      id={id}
      type={type}
      value={value ?? ''}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
    />
  </div>
);

export default function ClientForm() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEdit = Boolean(id && id !== 'new');

  const [form, setForm] = useState<FormData>({ pays: 'FR', relance: true });
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isEdit) return;
    api.clients.get(id!).then(c => {
      setForm(c as FormData);
      setLoading(false);
    }).catch(e => { setError((e as Error).message); setLoading(false); });
  }, [id, isEdit]);

  const set = (key: keyof FormData) => (v: string) =>
    setForm(prev => ({ ...prev, [key]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (isEdit) {
        await api.clients.update(id!, form);
        navigate(`/clients/${id}`);
      } else {
        const created = await api.clients.create(form);
        navigate(`/clients/${created.id}`);
      }
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="flex min-h-screen items-center justify-center">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b bg-card">
        <div className="container mx-auto max-w-3xl px-6 py-6">
          <Button variant="ghost" size="sm" onClick={() => navigate('/clients')} className="-ml-2 mb-4">
            <ArrowLeft className="h-4 w-4" /> Clients
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight">
            {isEdit ? 'Modifier le client' : 'Nouveau client'}
          </h1>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="container mx-auto max-w-3xl px-6 py-8 space-y-6 animate-fade-in">
        {error && (
          <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        )}

        {/* Identité */}
        <Card>
          <CardHeader><CardTitle>Identité</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="civilite">Civilité</Label>
              <select
                id="civilite"
                value={form.civilite ?? ''}
                onChange={e => set('civilite')(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">—</option>
                <option value="M.">M.</option>
                <option value="Mme">Mme</option>
                <option value="Société">Société</option>
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-1">
              <Label htmlFor="nom">Nom / Raison sociale *</Label>
              <Input
                id="nom"
                required
                value={form.nom ?? ''}
                onChange={e => set('nom')(e.target.value)}
                placeholder="Dupont SAS"
              />
            </div>
          </CardContent>
        </Card>

        {/* Coordonnées */}
        <Card>
          <CardHeader><CardTitle>Coordonnées</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Adresse" id="adresse" value={form.adresse ?? ''} onChange={set('adresse')} />
            </div>
            <div className="sm:col-span-2">
              <Field label="Complément d'adresse" id="adresse_suite" value={form.adresse_suite ?? ''} onChange={set('adresse_suite')} />
            </div>
            <Field label="Code postal" id="code_postal" value={form.code_postal ?? ''} onChange={set('code_postal')} placeholder="75001" />
            <Field label="Ville" id="ville" value={form.ville ?? ''} onChange={set('ville')} placeholder="Paris" />
            <Field label="Email" id="email" type="email" value={form.email ?? ''} onChange={set('email')} placeholder="contact@client.fr" />
            <Field label="Portable" id="portable" value={form.portable ?? ''} onChange={set('portable')} placeholder="06 00 00 00 00" />
            <Field label="Télécopie" id="telecopie" value={form.telecopie ?? ''} onChange={set('telecopie')} />
            <Field label="Site internet" id="site_internet" value={form.site_internet ?? ''} onChange={set('site_internet')} />
          </CardContent>
        </Card>

        {/* Données juridiques */}
        <Card>
          <CardHeader><CardTitle>Données juridiques & bancaires</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="SIRET" id="siret" value={form.siret ?? ''} onChange={set('siret')} placeholder="12345678901234" />
            <Field label="TVA intracommunautaire" id="tva" value={form.tva_intracommunautaire ?? ''} onChange={set('tva_intracommunautaire')} placeholder="FR12345678901" />
            <Field label="IBAN" id="iban" value={form.iban ?? ''} onChange={set('iban')} />
            <Field label="Registre du commerce" id="rc" value={form.registre_commerce ?? ''} onChange={set('registre_commerce')} />
          </CardContent>
        </Card>

        {/* Commercial */}
        <Card>
          <CardHeader><CardTitle>Commercial</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Code famille" id="code_famille" value={form.code_famille ?? ''} onChange={set('code_famille')} />
            <Field label="Code tarif" id="code_tarif" value={form.code_tarif ?? ''} onChange={set('code_tarif')} />
            <Field label="Représentant" id="representant" value={form.representant ?? ''} onChange={set('representant')} />
            <Field label="Remise accordée (%)" id="remise" type="number" value={form.remise_accordee ?? 0} onChange={v => setForm(p => ({ ...p, remise_accordee: parseFloat(v) || 0 }))} />
            <Field label="Encours autorisé (€)" id="encours" type="number" value={form.encours_autorise ?? 0} onChange={v => setForm(p => ({ ...p, encours_autorise: parseFloat(v) || 0 }))} />
          </CardContent>
        </Card>

        {/* Note */}
        <Card>
          <CardHeader><CardTitle>Notes internes</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="note">Note</Label>
              <textarea
                id="note"
                rows={3}
                value={form.note ?? ''}
                onChange={e => set('note')(e.target.value)}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="alerte">Alerte (affichée en rouge)</Label>
              <Input id="alerte" value={form.alerte ?? ''} onChange={e => set('alerte')(e.target.value)} />
            </div>
          </CardContent>
        </Card>

        <div className="flex items-center justify-end gap-3 pb-8">
          <Button type="button" variant="outline" onClick={() => navigate('/clients')}>
            Annuler
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {isEdit ? 'Enregistrer' : 'Créer le client'}
          </Button>
        </div>
      </form>
    </div>
  );
}
