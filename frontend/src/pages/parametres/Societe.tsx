import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, Building2, Phone, Mail, Globe, MapPin, FileText, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

interface Societe {
  raison_sociale: string;
  adresse: string;
  code_postal: string;
  ville: string;
  pays: string;
  telephone: string;
  email: string;
  site_internet: string;
  siret: string;
  siren: string;
  rcs: string;
  tva_intracommunautaire: string;
  ape: string;
  forme_juridique: string;
  capital: number | null;
  conditions_generales: string;
  iban: string;
  bic: string;
}

export default function SocietePage() {
  const navigate = useNavigate();
  const [form, setForm] = useState<Societe>({
    raison_sociale: '', adresse: '', code_postal: '', ville: '', pays: 'FR',
    telephone: '', email: '', site_internet: '',
    siret: '', siren: '', rcs: '', tva_intracommunautaire: '', ape: '',
    forme_juridique: '', capital: null, conditions_generales: '',
    iban: '', bic: '',
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/societe').then(r => r.json()).then(data => setForm(f => ({ ...f, ...data })));
  }, []);

  const set = (k: keyof Societe, v: any) => { setForm(f => ({ ...f, [k]: v })); setSaved(false); };

  const save = async () => {
    if (!form.raison_sociale.trim()) { setError('La raison sociale est obligatoire'); return; }
    setSaving(true); setError('');
    try {
      const res = await fetch('/api/societe', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.detail ?? 'Erreur'); }
      setSaved(true);
    } catch (e: any) { setError(e.message); }
    finally { setSaving(false); }
  };

  const Section = ({ icon: Icon, title, children }: { icon: React.ElementType; title: string; children: React.ReactNode }) => (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Icon className="h-4 w-4 text-primary" />{title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  );

  return (
    <div className="container mx-auto max-w-3xl px-6 py-8 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/parametres')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold">Paramètres société</h1>
          <p className="text-muted-foreground text-sm">Informations de votre entreprise</p>
        </div>
        <Button onClick={save} disabled={saving}>
          <Save className="h-4 w-4 mr-2" />
          {saving ? 'Enregistrement…' : saved ? '✓ Enregistré' : 'Enregistrer'}
        </Button>
      </div>

      {error && (
        <div className="rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">{error}</div>
      )}
      {saved && (
        <div className="rounded-md bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-700">
          Paramètres enregistrés avec succès.
        </div>
      )}

      {/* Identification */}
      <Section icon={Building2} title="Identification">
        <div className="space-y-1.5">
          <Label htmlFor="soc-rs">Raison sociale *</Label>
          <Input id="soc-rs" placeholder="Ma Société SAS" value={form.raison_sociale}
            onChange={e => set('raison_sociale', e.target.value)} className="font-semibold" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="soc-fj">Forme juridique</Label>
            <Input id="soc-fj" placeholder="SAS, SARL, SA, EI…" value={form.forme_juridique}
              onChange={e => set('forme_juridique', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="soc-cap">Capital (€)</Label>
            <Input id="soc-cap" type="number" step="1" min="0"
              value={form.capital ?? ''}
              onChange={e => set('capital', e.target.value ? parseFloat(e.target.value) : null)} />
          </div>
        </div>
      </Section>

      {/* Adresse */}
      <Section icon={MapPin} title="Adresse">
        <div className="space-y-1.5">
          <Label htmlFor="soc-adr">Adresse</Label>
          <Input id="soc-adr" placeholder="N° rue, voie…" value={form.adresse}
            onChange={e => set('adresse', e.target.value)} />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="soc-cp">Code postal</Label>
            <Input id="soc-cp" placeholder="75001" value={form.code_postal}
              onChange={e => set('code_postal', e.target.value)} />
          </div>
          <div className="space-y-1.5 col-span-2">
            <Label htmlFor="soc-vil">Ville</Label>
            <Input id="soc-vil" placeholder="Paris" value={form.ville}
              onChange={e => set('ville', e.target.value)} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="soc-pays">Pays</Label>
          <Input id="soc-pays" placeholder="FR" value={form.pays}
            onChange={e => set('pays', e.target.value)} className="max-w-[80px]" />
        </div>
      </Section>

      {/* Coordonnées */}
      <Section icon={Phone} title="Coordonnées">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="soc-tel">Téléphone</Label>
            <Input id="soc-tel" placeholder="01 23 45 67 89" value={form.telephone}
              onChange={e => set('telephone', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="soc-mail">Email</Label>
            <Input id="soc-mail" type="email" placeholder="contact@societe.fr" value={form.email}
              onChange={e => set('email', e.target.value)} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="soc-web">Site internet</Label>
          <Input id="soc-web" placeholder="https://www.societe.fr" value={form.site_internet}
            onChange={e => set('site_internet', e.target.value)} />
        </div>
      </Section>

      {/* Juridique */}
      <Section icon={FileText} title="Données juridiques">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="soc-siret">SIRET</Label>
            <Input id="soc-siret" placeholder="12345678901234" value={form.siret}
              onChange={e => set('siret', e.target.value)} className="font-mono" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="soc-siren">SIREN</Label>
            <Input id="soc-siren" placeholder="123456789" value={form.siren}
              onChange={e => set('siren', e.target.value)} className="font-mono" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="soc-tva">N° TVA intracommunautaire</Label>
            <Input id="soc-tva" placeholder="FR12345678901" value={form.tva_intracommunautaire}
              onChange={e => set('tva_intracommunautaire', e.target.value)} className="font-mono" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="soc-ape">Code APE / NAF</Label>
            <Input id="soc-ape" placeholder="4741Z" value={form.ape}
              onChange={e => set('ape', e.target.value)} className="font-mono" />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="soc-rcs">RCS</Label>
          <Input id="soc-rcs" placeholder="RCS Paris B 123 456 789" value={form.rcs}
            onChange={e => set('rcs', e.target.value)} />
        </div>
      </Section>

      {/* Coordonnées bancaires */}
      <Section icon={CreditCard} title="Coordonnées bancaires">
        <div className="space-y-1.5">
          <Label htmlFor="soc-iban">IBAN</Label>
          <Input id="soc-iban" placeholder="FR76 XXXX XXXX XXXX XXXX XXXX XXX" value={form.iban}
            onChange={e => set('iban', e.target.value)} className="font-mono" />
        </div>
        <div className="space-y-1.5 max-w-[200px]">
          <Label htmlFor="soc-bic">BIC / SWIFT</Label>
          <Input id="soc-bic" placeholder="BNPAFRPP" value={form.bic}
            onChange={e => set('bic', e.target.value.toUpperCase())} className="font-mono" />
        </div>
      </Section>

      {/* Conditions générales */}
      <Section icon={FileText} title="Conditions générales de vente">
        <div className="space-y-1.5">
          <Label htmlFor="soc-cgv">Texte affiché en bas de facture (optionnel)</Label>
          <textarea id="soc-cgv" rows={5} value={form.conditions_generales}
            onChange={e => set('conditions_generales', e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none"
            placeholder="Tout article livré reste la propriété du vendeur jusqu'au paiement intégral…" />
        </div>
      </Section>

      <div className="flex justify-end">
        <Button onClick={save} disabled={saving} size="lg">
          <Save className="h-4 w-4 mr-2" />
          {saving ? 'Enregistrement…' : 'Enregistrer les paramètres'}
        </Button>
      </div>
    </div>
  );
}
