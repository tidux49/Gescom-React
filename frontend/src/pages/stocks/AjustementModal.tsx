import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { X, AlertCircle, TrendingUp, TrendingDown, RefreshCw, Package } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  article: { id: string; code: string; designation: string; stock_actuel: number; unite: string };
  onClose: () => void;
  onSuccess: () => void;
}

const TYPES = [
  { value: 'entree',     label: 'Entrée en stock',       icon: TrendingUp,   color: 'text-green-600' },
  { value: 'sortie',     label: 'Sortie de stock',        icon: TrendingDown, color: 'text-red-600' },
  { value: 'inventaire', label: 'Inventaire (quantité réelle)', icon: RefreshCw, color: 'text-blue-600' },
  { value: 'ajustement', label: 'Ajustement libre',       icon: Package,      color: 'text-orange-600' },
];

export default function AjustementModal({ article, onClose, onSuccess }: Props) {
  const [type, setType] = useState('entree');
  const [quantite, setQuantite] = useState('');
  const [note, setNote] = useState('');
  const [date_mouvement, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    const q = parseFloat(quantite);
    if (!q || q <= 0) { setError('Quantité invalide'); return; }
    setSaving(true); setError('');
    const res = await fetch('/api/stocks/ajustement', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        article_id: article.id,
        type_mouvement: type,
        quantite: q,
        note,
        date_mouvement,
      }),
    });
    if (res.ok) onSuccess();
    else {
      const err = await res.json().catch(() => ({}));
      setError(err.detail || 'Erreur');
    }
    setSaving(false);
  };

  const selectedType = TYPES.find(t => t.value === type)!;
  const Icon = selectedType.icon;

  // Prévisualisation
  const q = parseFloat(quantite) || 0;
  let preview: number | null = null;
  if (q > 0) {
    if (type === 'entree') preview = article.stock_actuel + q;
    else if (type === 'sortie') preview = article.stock_actuel - q;
    else if (type === 'inventaire') preview = q;
    else preview = article.stock_actuel + q;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <Card className="w-full max-w-md shadow-2xl">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">Mouvement de stock</CardTitle>
            <p className="text-sm text-muted-foreground mt-0.5">{article.designation}</p>
            <p className="text-xs text-muted-foreground">
              Stock actuel : <strong>{article.stock_actuel} {article.unite}</strong>
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
              <AlertCircle className="h-4 w-4" /> {error}
            </div>
          )}

          {/* Type de mouvement */}
          <div className="space-y-2">
            <Label>Type de mouvement</Label>
            <div className="grid grid-cols-2 gap-2">
              {TYPES.map(t => {
                const TIcon = t.icon;
                return (
                  <button
                    key={t.value}
                    onClick={() => setType(t.value)}
                    className={cn(
                      'flex items-center gap-2 rounded-lg border p-2.5 text-sm text-left transition-colors',
                      type === t.value
                        ? 'border-primary bg-primary/5 font-medium'
                        : 'border-border hover:bg-muted'
                    )}
                  >
                    <TIcon className={cn('h-4 w-4 shrink-0', type === t.value ? 'text-primary' : t.color)} />
                    <span className="text-xs leading-tight">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Quantité ({article.unite})</Label>
            <Input
              type="number" min="0.01" step="0.01"
              value={quantite}
              onChange={e => setQuantite(e.target.value)}
              placeholder={type === 'inventaire' ? 'Quantité réelle comptée' : 'Quantité à mouvementer'}
              autoFocus
            />
            {preview !== null && (
              <p className="text-xs text-muted-foreground">
                Stock après mouvement : <strong className={preview < 0 ? 'text-destructive' : 'text-foreground'}>
                  {preview.toFixed(2)} {article.unite}
                </strong>
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Date</Label>
            <Input type="date" value={date_mouvement} onChange={e => setDate(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label>Note</Label>
            <Input value={note} onChange={e => setNote(e.target.value)} placeholder="Motif, référence…" />
          </div>
        </CardContent>

        <CardFooter className="flex gap-3 justify-end">
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button onClick={submit} disabled={saving}>
            <Icon className="h-4 w-4 mr-2" />
            {saving ? 'Enregistrement…' : 'Valider le mouvement'}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
