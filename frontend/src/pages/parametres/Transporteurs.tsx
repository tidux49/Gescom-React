import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Pencil, Trash2, Truck, Save, X, Phone, Mail, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface Transporteur {
  id: string;
  code: string;
  nom: string;
  adresse: string;
  code_postal: string;
  ville: string;
  telephone: string;
  email: string;
  taux_tva: number;
  montant_forfait: number;
  actif: boolean;
}

const emptyForm = () => ({
  code: '', nom: '', adresse: '', code_postal: '', ville: '',
  telephone: '', email: '', taux_tva: 20, montant_forfait: 0, actif: true,
});

export default function TransporteursPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<Transporteur[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const res = await fetch('/api/transporteurs');
    setItems(await res.json());
  };

  useEffect(() => { load(); }, []);

  const startNew = () => { setForm(emptyForm()); setEditId(null); setShowForm(true); setError(''); };
  const startEdit = (t: Transporteur) => {
    setForm({ code: t.code, nom: t.nom, adresse: t.adresse, code_postal: t.code_postal, ville: t.ville, telephone: t.telephone, email: t.email, taux_tva: t.taux_tva, montant_forfait: t.montant_forfait, actif: t.actif });
    setEditId(t.id); setShowForm(true); setError('');
  };
  const cancel = () => { setShowForm(false); setError(''); };
  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));

  const save = async () => {
    if (!form.code.trim() || !form.nom.trim()) { setError('Code et nom obligatoires'); return; }
    setSaving(true); setError('');
    try {
      const url = editId ? `/api/transporteurs/${editId}` : '/api/transporteurs';
      const method = editId ? 'PUT' : 'POST';
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      if (!res.ok) { const d = await res.json(); throw new Error(d.detail ?? 'Erreur'); }
      await load();
      setShowForm(false);
    } catch (e: any) { setError(e.message); }
    finally { setSaving(false); }
  };

  const remove = async (id: string, nom: string) => {
    if (!confirm(`Supprimer le transporteur "${nom}" ?`)) return;
    await fetch(`/api/transporteurs/${id}`, { method: 'DELETE' });
    await load();
  };

  return (
    <div className="container mx-auto max-w-3xl px-6 py-8 space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/parametres')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold">Transporteurs</h1>
          <p className="text-muted-foreground text-sm">Prestataires de livraison et leurs tarifs</p>
        </div>
        <Button onClick={startNew} disabled={showForm && !editId}>
          <Plus className="h-4 w-4 mr-2" />Nouveau
        </Button>
      </div>

      {/* Formulaire */}
      {showForm && (
        <Card className="border-primary/40 bg-primary/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{editId ? 'Modifier le transporteur' : 'Nouveau transporteur'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tr-code">Code *</Label>
                <Input id="tr-code" placeholder="LAPOSTE" value={form.code}
                  onChange={e => set('code', e.target.value.toUpperCase())} className="font-mono" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tr-nom">Nom *</Label>
                <Input id="tr-nom" placeholder="La Poste" value={form.nom}
                  onChange={e => set('nom', e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tr-adr">Adresse</Label>
              <Input id="tr-adr" placeholder="Adresse complète" value={form.adresse}
                onChange={e => set('adresse', e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tr-cp">Code postal</Label>
                <Input id="tr-cp" placeholder="75001" value={form.code_postal}
                  onChange={e => set('code_postal', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tr-vil">Ville</Label>
                <Input id="tr-vil" placeholder="Paris" value={form.ville}
                  onChange={e => set('ville', e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tr-tel">Téléphone</Label>
                <Input id="tr-tel" placeholder="01 23 45 67 89" value={form.telephone}
                  onChange={e => set('telephone', e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tr-mail">Email</Label>
                <Input id="tr-mail" type="email" placeholder="contact@transporteur.fr" value={form.email}
                  onChange={e => set('email', e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tr-tva">Taux TVA (%)</Label>
                <Input id="tr-tva" type="number" step="0.1" min="0" max="100"
                  value={form.taux_tva} onChange={e => set('taux_tva', parseFloat(e.target.value) || 0)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tr-forfait">Forfait transport (€ HT)</Label>
                <Input id="tr-forfait" type="number" step="0.01" min="0"
                  value={form.montant_forfait} onChange={e => set('montant_forfait', parseFloat(e.target.value) || 0)} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" id="tr-actif" checked={form.actif}
                onChange={e => set('actif', e.target.checked)}
                className="h-4 w-4 rounded border-input accent-primary" />
              <Label htmlFor="tr-actif" className="cursor-pointer">Transporteur actif</Label>
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <div className="flex gap-2">
              <Button onClick={save} disabled={saving}>
                <Save className="h-4 w-4 mr-1" />{saving ? 'Enregistrement…' : 'Enregistrer'}
              </Button>
              <Button variant="outline" onClick={cancel}><X className="h-4 w-4 mr-1" />Annuler</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Liste */}
      <div className="space-y-3">
        {items.length === 0 && !showForm ? (
          <Card>
            <CardContent className="py-16 text-center space-y-3">
              <Truck className="h-10 w-10 mx-auto text-muted-foreground/40" />
              <p className="text-muted-foreground text-sm">Aucun transporteur configuré</p>
              <Button size="sm" onClick={startNew}><Plus className="h-4 w-4 mr-1" />Créer</Button>
            </CardContent>
          </Card>
        ) : (
          items.map(t => (
            <Card key={t.id} className="hover:shadow-sm transition-shadow">
              <CardContent className="py-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-100">
                    <Truck className="h-4 w-4 text-orange-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-semibold text-muted-foreground">{t.code}</span>
                      <span className="font-medium">{t.nom}</span>
                      {!t.actif && <Badge variant="outline" className="text-xs text-muted-foreground">Inactif</Badge>}
                      {t.montant_forfait > 0 && (
                        <Badge variant="secondary" className="text-xs">
                          {t.montant_forfait.toFixed(2)} € HT forfait
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-1 text-xs text-muted-foreground">
                      {(t.code_postal || t.ville) && (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {[t.code_postal, t.ville].filter(Boolean).join(' ')}
                        </span>
                      )}
                      {t.telephone && (
                        <span className="flex items-center gap-1 whitespace-nowrap">
                          <Phone className="h-3 w-3" />{t.telephone}
                        </span>
                      )}
                      {t.email && (
                        <span className="flex items-center gap-1 min-w-0">
                          <Mail className="h-3 w-3 shrink-0" />
                          <span className="truncate">{t.email}</span>
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => startEdit(t)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => remove(t.id, t.nom)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
