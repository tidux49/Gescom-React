import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, RefreshCw, Copy, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { api, TypeTarif } from '@/lib/api';

type Mode = 'pourcentage' | 'valeur_fixe' | 'nouveau_montant';

export default function MajTarifs() {
  const navigate = useNavigate();
  const [tarifs, setTarifs] = useState<TypeTarif[]>([]);

  // MAJ en masse
  const [majTarif, setMajTarif] = useState('');
  const [majArticle, setMajArticle] = useState('');
  const [mode, setMode] = useState<Mode>('pourcentage');
  const [taux, setTaux] = useState<number>(0);
  const [valeur, setValeur] = useState<number>(0);
  const [montant, setMontant] = useState<number>(0);
  const [applying, setApplying] = useState(false);
  const [majResult, setMajResult] = useState<string | null>(null);
  const [majError, setMajError] = useState('');

  // Copie de tarif
  const [copySrc, setCopySrc] = useState('');
  const [copyDst, setCopyDst] = useState('');
  const [copying, setCopying] = useState(false);
  const [copyResult, setCopyResult] = useState<string | null>(null);
  const [copyError, setCopyError] = useState('');

  useEffect(() => {
    api.typesTarif.list().then(setTarifs).catch(() => {});
  }, []);

  const applyMaj = async () => {
    if (!majTarif) { setMajError('Sélectionnez un tarif'); return; }
    setApplying(true);
    setMajError('');
    setMajResult(null);
    try {
      const body: Parameters<typeof api.typesTarif.maj>[0] = {
        code_tarif: majTarif,
        mode,
      };
      if (majArticle.trim()) body.code_article = majArticle.trim().toUpperCase();
      if (mode === 'pourcentage') body.taux = taux;
      if (mode === 'valeur_fixe') body.valeur = valeur;
      if (mode === 'nouveau_montant') body.nouveau_montant = montant;

      const res = await api.typesTarif.maj(body);
      setMajResult(`${res.nb_articles_maj} article(s) mis à jour`);
    } catch (e: any) {
      setMajError(e.message);
    } finally {
      setApplying(false);
    }
  };

  const doCopy = async () => {
    if (!copySrc) { setCopyError('Tarif source obligatoire'); return; }
    if (!copyDst.trim()) { setCopyError('Tarif destination obligatoire'); return; }
    if (!confirm(`Copier la grille du tarif "${copySrc}" vers "${copyDst.toUpperCase()}" ?\nLa grille existante sera écrasée.`)) return;
    setCopying(true);
    setCopyError('');
    setCopyResult(null);
    try {
      const res = await api.typesTarif.copier(copySrc, copyDst);
      setCopyResult(`${res.nb_bornes_copiees} borne(s) copiée(s) vers "${copyDst.toUpperCase()}"`);
    } catch (e: any) {
      setCopyError(e.message);
    } finally {
      setCopying(false);
    }
  };

  return (
    <div className="container mx-auto max-w-3xl px-6 py-8 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/tarifs')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold">Mise à jour des tarifs</h1>
          <p className="text-muted-foreground text-sm">Mise à jour en masse ou copie de grilles de prix</p>
        </div>
      </div>

      {/* Section MAJ en masse */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-primary" />
            Mise à jour des prix
          </CardTitle>
          <CardDescription>
            Modifier les prix HT de vente des articles pour un tarif donné
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="maj-tarif">Tarif à modifier *</Label>
              <select
                id="maj-tarif"
                value={majTarif}
                onChange={e => setMajTarif(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="">— Sélectionnez un tarif —</option>
                {tarifs.map(t => (
                  <option key={t.code} value={t.code}>{t.code} — {t.libelle}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="maj-article">Article (optionnel)</Label>
              <Input
                id="maj-article"
                placeholder="Code article — laissez vide pour tous"
                value={majArticle}
                onChange={e => setMajArticle(e.target.value.toUpperCase())}
                className="font-mono"
              />
            </div>
          </div>

          {/* Mode de MAJ */}
          <div className="space-y-2">
            <Label>Mode de mise à jour</Label>
            <div className="space-y-3">
              {/* Pourcentage */}
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="radio"
                  name="mode"
                  value="pourcentage"
                  checked={mode === 'pourcentage'}
                  onChange={() => setMode('pourcentage')}
                  className="mt-0.5 accent-primary"
                />
                <div className="flex-1">
                  <span className="text-sm font-medium">Appliquer un pourcentage</span>
                  {mode === 'pourcentage' && (
                    <div className="mt-2 flex items-center gap-2">
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="ex: 5 pour +5%, -3 pour -3%"
                        value={taux}
                        onChange={e => setTaux(parseFloat(e.target.value) || 0)}
                        className="w-48 font-mono"
                      />
                      <span className="text-sm text-muted-foreground">%</span>
                    </div>
                  )}
                </div>
              </label>

              {/* Valeur fixe */}
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="radio"
                  name="mode"
                  value="valeur_fixe"
                  checked={mode === 'valeur_fixe'}
                  onChange={() => setMode('valeur_fixe')}
                  className="mt-0.5 accent-primary"
                />
                <div className="flex-1">
                  <span className="text-sm font-medium">Appliquer une valeur fixe</span>
                  {mode === 'valeur_fixe' && (
                    <div className="mt-2 flex items-center gap-2">
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="ex: 2 pour +2€, -1 pour -1€"
                        value={valeur}
                        onChange={e => setValeur(parseFloat(e.target.value) || 0)}
                        className="w-48 font-mono"
                      />
                      <span className="text-sm text-muted-foreground">€</span>
                    </div>
                  )}
                </div>
              </label>

              {/* Nouveau montant */}
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="radio"
                  name="mode"
                  value="nouveau_montant"
                  checked={mode === 'nouveau_montant'}
                  onChange={() => setMode('nouveau_montant')}
                  className="mt-0.5 accent-primary"
                />
                <div className="flex-1">
                  <span className="text-sm font-medium">Fixer un nouveau montant</span>
                  {mode === 'nouveau_montant' && (
                    <div className="mt-2 flex items-center gap-2">
                      <Input
                        type="number"
                        step="0.0001"
                        min="0"
                        placeholder="Nouveau prix HT"
                        value={montant}
                        onChange={e => setMontant(parseFloat(e.target.value) || 0)}
                        className="w-48 font-mono"
                      />
                      <span className="text-sm text-muted-foreground">€ HT</span>
                    </div>
                  )}
                </div>
              </label>
            </div>
          </div>

          {/* Avertissement */}
          <div className="flex items-start gap-2 rounded-md bg-amber-50 border border-amber-200 px-3 py-2">
            <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
            <p className="text-xs text-amber-700">
              Cette opération modifie directement les prix de vente HT des articles concernés. L'action est irréversible.
            </p>
          </div>

          {majError && <p className="text-sm text-destructive">{majError}</p>}
          {majResult && (
            <p className="text-sm text-green-700 font-medium bg-green-50 border border-green-200 rounded-md px-3 py-2">
              {majResult}
            </p>
          )}

          <Button onClick={applyMaj} disabled={applying || !majTarif}>
            <RefreshCw className={`h-4 w-4 mr-2 ${applying ? 'animate-spin' : ''}`} />
            {applying ? 'Application…' : 'Appliquer la mise à jour'}
          </Button>
        </CardContent>
      </Card>

      {/* Section copie de tarif */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Copy className="h-4 w-4 text-primary" />
            Copier une grille de tarif
          </CardTitle>
          <CardDescription>
            Copier toutes les bornes d'un tarif vers un autre tarif
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="copy-src">Tarif source *</Label>
              <select
                id="copy-src"
                value={copySrc}
                onChange={e => setCopySrc(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="">— Sélectionnez le tarif source —</option>
                {tarifs.map(t => (
                  <option key={t.code} value={t.code}>{t.code} — {t.libelle}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="copy-dst">Tarif destination *</Label>
              <Input
                id="copy-dst"
                placeholder="Code du tarif destination"
                value={copyDst}
                onChange={e => setCopyDst(e.target.value.toUpperCase())}
                className="font-mono"
              />
            </div>
          </div>

          {copyError && <p className="text-sm text-destructive">{copyError}</p>}
          {copyResult && (
            <p className="text-sm text-green-700 font-medium bg-green-50 border border-green-200 rounded-md px-3 py-2">
              {copyResult}
            </p>
          )}

          <Button variant="outline" onClick={doCopy} disabled={copying || !copySrc}>
            <Copy className="h-4 w-4 mr-2" />
            {copying ? 'Copie en cours…' : 'Copier la grille'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
