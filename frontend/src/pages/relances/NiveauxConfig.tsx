import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

interface Niveau {
  niveau: number;
  libelle: string;
  delai_jours: number;
  message_template: string;
}

const COULEURS = ['border-yellow-300 bg-yellow-50/50', 'border-orange-300 bg-orange-50/50', 'border-red-300 bg-red-50/50'];
const TITRES = ['Niveau 1 — Relance amiable', 'Niveau 2 — Mise en demeure', 'Niveau 3 — Dernier avertissement'];
const VARIABLES = ['{numero}', '{montant}', '{echeance}', '{jours_retard}', '{client_nom}'];

export default function NiveauxConfig() {
  const navigate = useNavigate();
  const [niveaux, setNiveaux] = useState<Niveau[]>([
    { niveau: 1, libelle: 'Relance amiable', delai_jours: 30, message_template: '' },
    { niveau: 2, libelle: 'Mise en demeure', delai_jours: 60, message_template: '' },
    { niveau: 3, libelle: 'Dernier avertissement', delai_jours: 90, message_template: '' },
  ]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/relances/niveaux')
      .then(r => r.json())
      .then(data => {
        if (data.niveaux) {
          setNiveaux(data.niveaux.sort((a: Niveau, b: Niveau) => a.niveau - b.niveau));
        }
        setLoading(false);
      });
  }, []);

  const setN = (idx: number, k: keyof Niveau, v: any) => {
    setNiveaux(ns => ns.map((n, i) => i === idx ? { ...n, [k]: v } : n));
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSuccess(false);
    try {
      const res = await fetch('/api/relances/niveaux', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ niveaux }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail ?? 'Erreur serveur');
      }
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="py-16 text-center text-muted-foreground">Chargement…</div>;

  return (
    <div className="container mx-auto max-w-3xl px-6 py-8 space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/relances')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Settings className="h-5 w-5 text-primary" />Paramétrage des niveaux de relance
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">Inspiré de la fenêtre FEN_NIVEAU_RELANCE de l'application originale</p>
        </div>
      </div>

      {/* Variables disponibles */}
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="pt-4 pb-3">
          <p className="text-xs font-medium mb-2">Variables utilisables dans les messages :</p>
          <div className="flex flex-wrap gap-2">
            {VARIABLES.map(v => (
              <code key={v} className="rounded bg-background border px-2 py-0.5 text-xs font-mono">{v}</code>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Les 3 niveaux */}
      <div className="space-y-4">
        {niveaux.map((n, i) => (
          <Card key={n.niveau} className={`border ${COULEURS[i]}`}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">{TITRES[i]}</CardTitle>
              <CardDescription className="text-xs">
                Se déclenche si la facture est impayée depuis plus de {n.delai_jours} jours après l'échéance.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs">Libellé</Label>
                  <Input value={n.libelle} onChange={e => setN(i, 'libelle', e.target.value)}
                    placeholder="Nom du niveau" className="text-sm" />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Délai déclencheur (jours après échéance)</Label>
                  <Input type="number" min={i > 0 ? niveaux[i-1].delai_jours + 1 : 1}
                    value={n.delai_jours}
                    onChange={e => setN(i, 'delai_jours', parseInt(e.target.value) || 1)}
                    className="text-sm" />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Message de relance (template)</Label>
                <textarea rows={3} value={n.message_template}
                  onChange={e => setN(i, 'message_template', e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none font-mono"
                  placeholder="Nous vous rappelons que la facture {numero} …" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {error && (
        <div className="rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">{error}</div>
      )}
      {success && (
        <div className="rounded-md bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-700">
          ✓ Configuration sauvegardée avec succès
        </div>
      )}

      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={() => navigate('/relances')}>Retour</Button>
        <Button onClick={handleSave} disabled={saving}>
          <Save className="h-4 w-4 mr-2" />
          {saving ? 'Sauvegarde…' : 'Sauvegarder la configuration'}
        </Button>
      </div>
    </div>
  );
}
