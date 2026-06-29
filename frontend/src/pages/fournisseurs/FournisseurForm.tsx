import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const PAYS = ['FR', 'BE', 'CH', 'DE', 'ES', 'IT', 'NL', 'PT', 'GB'];

export default function FournisseurForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    code: '', nom: '', adresse: '', adresse_suite: '',
    code_postal: '', ville: '', pays: 'FR',
    email: '', telephone: '', telecopie: '', site_internet: '',
    contact_nom: '', contact_email: '', contact_telephone: '',
    siret: '', tva_intracommunautaire: '',
    categorie: '', delai_livraison_jours: '', conditions_paiement: '',
    remise_accordee: '', note: '', actif: true,
  });

  useEffect(() => {
    if (!isEdit) return;
    fetch(`/api/fournisseurs/${id}`)
      .then(r => r.json())
      .then(data => {
        setForm({
          code: data.code ?? '',
          nom: data.nom ?? '',
          adresse: data.adresse ?? '',
          adresse_suite: data.adresse_suite ?? '',
          code_postal: data.code_postal ?? '',
          ville: data.ville ?? '',
          pays: data.pays ?? 'FR',
          email: data.email ?? '',
          telephone: data.telephone ?? '',
          telecopie: data.telecopie ?? '',
          site_internet: data.site_internet ?? '',
          contact_nom: data.contact_nom ?? '',
          contact_email: data.contact_email ?? '',
          contact_telephone: data.contact_telephone ?? '',
          siret: data.siret ?? '',
          tva_intracommunautaire: data.tva_intracommunautaire ?? '',
          categorie: data.categorie ?? '',
          delai_livraison_jours: String(data.delai_livraison_jours ?? ''),
          conditions_paiement: data.conditions_paiement ?? '',
          remise_accordee: String(data.remise_accordee ?? ''),
          note: data.note ?? '',
          actif: data.actif ?? true,
        });
        setLoading(false);
      });
  }, [id, isEdit]);

  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        ...form,
        delai_livraison_jours: parseInt(form.delai_livraison_jours) || 0,
        remise_accordee: parseFloat(form.remise_accordee) || 0,
      };
      const method = isEdit ? 'PUT' : 'POST';
      const url = isEdit ? `/api/fournisseurs/${id}` : '/api/fournisseurs';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail ?? 'Erreur serveur');
      }
      navigate('/fournisseurs');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="py-16 text-center text-muted-foreground">Chargement…</div>;

  const Field = ({ label, id, required, ...props }: any) => (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}{required ? ' *' : ''}</Label>
      <Input id={id} required={required} value={form[id as keyof typeof form] as string}
        onChange={e => set(id, e.target.value)} {...props} />
    </div>
  );

  return (
    <div className="container mx-auto max-w-3xl px-6 py-8 space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/fournisseurs')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold">{isEdit ? 'Modifier le fournisseur' : 'Nouveau fournisseur'}</h1>
          <p className="text-sm text-muted-foreground">Gestion des approvisionnements</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Identification</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Code fournisseur" id="code" required placeholder="FOUR01"
                disabled={isEdit} className={isEdit ? 'bg-muted' : ''} />
              <Field label="Raison sociale" id="nom" required placeholder="Nom du fournisseur" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Catégorie" id="categorie" placeholder="Distributeur, Producteur…" />
              <div className="space-y-2">
                <Label>Conditions de paiement</Label>
                <select value={form.conditions_paiement} onChange={e => set('conditions_paiement', e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  <option value="">—</option>
                  <option>Comptant</option>
                  <option>30j net</option>
                  <option>30j fin de mois</option>
                  <option>45j fin de mois</option>
                  <option>60j net</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Délai livraison (jours)" id="delai_livraison_jours" type="number" min="0" placeholder="0" />
              <Field label="Remise accordée (%)" id="remise_accordee" type="number" step="0.01" min="0" placeholder="0" />
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" id="actif" checked={form.actif}
                onChange={e => set('actif', e.target.checked)} className="rounded" />
              <Label htmlFor="actif">Fournisseur actif</Label>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Coordonnées</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <Field label="Adresse" id="adresse" placeholder="N° et nom de rue" />
            <Field label="Complément d'adresse" id="adresse_suite" placeholder="Bâtiment, CS…" />
            <div className="grid grid-cols-3 gap-4">
              <Field label="Code postal" id="code_postal" />
              <div className="col-span-1 space-y-2">
                <Label htmlFor="ville">Ville</Label>
                <Input id="ville" value={form.ville} onChange={e => set('ville', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Pays</Label>
                <select value={form.pays} onChange={e => set('pays', e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  {PAYS.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Email" id="email" type="email" placeholder="contact@fournisseur.fr" />
              <Field label="Téléphone" id="telephone" placeholder="+33 1 …" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Télécopie" id="telecopie" placeholder="" />
              <Field label="Site internet" id="site_internet" placeholder="https://…" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Contact</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <Field label="Nom contact" id="contact_nom" placeholder="Prénom Nom" />
              <Field label="Email contact" id="contact_email" type="email" placeholder="" />
              <Field label="Tél. contact" id="contact_telephone" placeholder="" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Juridique</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Field label="SIRET" id="siret" placeholder="000 000 000 00000" />
              <Field label="N° TVA intracommunautaire" id="tva_intracommunautaire" placeholder="FR …" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="note">Notes internes</Label>
              <textarea id="note" value={form.note} onChange={e => set('note', e.target.value)}
                rows={2} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none"
                placeholder="Commentaires, conditions particulières…" />
            </div>
          </CardContent>
        </Card>

        {error && (
          <div className="rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">{error}</div>
        )}

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => navigate('/fournisseurs')}>Annuler</Button>
          <Button type="submit" disabled={saving}>
            <Save className="h-4 w-4 mr-2" />
            {saving ? 'Enregistrement…' : isEdit ? 'Mettre à jour' : 'Créer le fournisseur'}
          </Button>
        </div>
      </form>
    </div>
  );
}
