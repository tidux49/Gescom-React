/**
 * PlanningPage.tsx — Vue calendrier des livraisons.
 * Miroir de FI_PLANNING.wdw.
 * Affiche les tournées par jour sur la semaine sélectionnée.
 * COL_DATE, COL_NB_TOURNEES, COL_NB_BL, COL_CHAUFFEUR, COL_VEHICULE, COL_STATUT
 */
import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays, ChevronLeft, ChevronRight, Plus,
  Package, Route, Car, AlertCircle, Loader2,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface TourneeResume {
  id: string;
  numero: string;
  chauffeur_code: string;
  immatriculation: string;
  statut: string;
  nb_bls: number;
}

interface JourPlanning {
  date: string;
  tournees: TourneeResume[];
  nb_tournees: number;
  nb_bls: number;
}

interface PlanningResponse {
  date_debut: string;
  date_fin: string;
  jours: JourPlanning[];
  nb_bl_disponibles: number;
}

const STATUT_BADGE: Record<string, string> = {
  brouillon:  'bg-muted text-muted-foreground',
  confirmee:  'bg-blue-100 text-blue-800',
  en_cours:   'bg-yellow-100 text-yellow-800',
  livree:     'bg-green-100 text-green-800',
  annulee:    'bg-red-100 text-red-800',
};

const STATUT_LABEL: Record<string, string> = {
  brouillon:  'Brouillon',
  confirmee:  'Confirmée',
  en_cours:   'En cours',
  livree:     'Livrée',
  annulee:    'Annulée',
};

/** Calcule le lundi de la semaine ISO d'une date JS. */
function mondayOf(d: Date): Date {
  const day = d.getDay(); // 0=dim
  const diff = (day === 0 ? -6 : 1 - day);
  const m = new Date(d);
  m.setDate(d.getDate() + diff);
  m.setHours(0, 0, 0, 0);
  return m;
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

function fmt(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function fmtFr(iso: string): string {
  const [y, m, day] = iso.split('-');
  return `${day}/${m}/${y}`;
}

const JOURS_FR = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

export default function PlanningPage() {
  const [monday, setMonday] = useState<Date>(() => mondayOf(new Date()));
  const [data, setData]     = useState<PlanningResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]   = useState('');

  const dateDebut = fmt(monday);
  const dateFin   = fmt(addDays(monday, 6));

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await fetch(`/api/planning?date_debut=${dateDebut}&date_fin=${dateFin}`);
      if (!r.ok) throw new Error(await r.text());
      setData(await r.json());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur réseau');
    } finally {
      setLoading(false);
    }
  }, [dateDebut, dateFin]);

  useEffect(() => { load(); }, [load]);

  // Construit un tableau des 7 jours de la semaine
  const weekDays: { iso: string; label: string; jour: JourPlanning | undefined }[] = [];
  for (let i = 0; i < 7; i++) {
    const iso = fmt(addDays(monday, i));
    weekDays.push({
      iso,
      label: `${JOURS_FR[i]} ${fmtFr(iso)}`,
      jour: data?.jours.find(j => j.date === iso),
    });
  }

  const isToday = (iso: string) => iso === fmt(new Date());

  return (
    <div className="container mx-auto max-w-6xl px-6 py-8 space-y-6 animate-fade-in">
      {/* En-tête */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <CalendarDays className="h-6 w-6 text-primary" />
            Planning des livraisons
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Vue semaine — tournées affectées par jour (FI_PLANNING)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to="/planning/tournees">
              <Route className="h-4 w-4 mr-2" />
              Toutes les tournées
            </Link>
          </Button>
          <Button size="sm" asChild>
            <Link to="/planning/tournees/new">
              <Plus className="h-4 w-4 mr-2" />
              Nouvelle tournée
            </Link>
          </Button>
        </div>
      </div>

      {/* Navigation semaine */}
      <div className="flex items-center gap-3">
        <Button variant="outline" size="icon" onClick={() => setMonday(m => addDays(m, -7))}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="text-sm font-medium min-w-[180px] text-center">
          {fmtFr(dateDebut)} → {fmtFr(dateFin)}
        </span>
        <Button variant="outline" size="icon" onClick={() => setMonday(m => addDays(m, 7))}>
          <ChevronRight className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setMonday(mondayOf(new Date()))}>
          Aujourd'hui
        </Button>
        {data && data.nb_bl_disponibles > 0 && (
          <Badge variant="secondary" className="ml-2">
            {data.nb_bl_disponibles} BL non affectés
          </Badge>
        )}
      </div>

      {/* Erreur */}
      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Grille semaine */}
      {loading ? (
        <div className="flex justify-center py-16 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map(({ iso, label, jour }) => (
            <div
              key={iso}
              className={cn(
                'rounded-xl border bg-card p-3 space-y-2 min-h-[140px]',
                isToday(iso) && 'border-primary ring-1 ring-primary/30',
              )}
            >
              {/* Entête jour */}
              <div className="flex items-center justify-between">
                <span className={cn(
                  'text-xs font-semibold',
                  isToday(iso) ? 'text-primary' : 'text-muted-foreground',
                )}>
                  {label}
                </span>
                {(jour?.nb_tournees ?? 0) > 0 && (
                  <Badge variant="secondary" className="text-xs px-1.5 py-0">
                    {jour!.nb_tournees}
                  </Badge>
                )}
              </div>

              {/* Tournées du jour */}
              {jour && jour.tournees.length > 0 ? (
                <div className="space-y-1.5">
                  {jour.tournees.map(t => (
                    <Link key={t.id} to={`/planning/tournees/${t.id}`}>
                      <div className="rounded-md bg-muted/60 px-2 py-1.5 text-xs hover:bg-muted transition-colors space-y-0.5">
                        <div className="font-medium text-foreground truncate">{t.numero}</div>
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <Car className="h-3 w-3" />
                          <span className="truncate">{t.chauffeur_code}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground flex items-center gap-1">
                            <Package className="h-3 w-3" />
                            {t.nb_bls} BL
                          </span>
                          <span className={cn(
                            'rounded-full px-1.5 py-0.5 text-[10px] font-medium',
                            STATUT_BADGE[t.statut] ?? 'bg-muted text-muted-foreground',
                          )}>
                            {STATUT_LABEL[t.statut] ?? t.statut}
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-4 text-muted-foreground/50 text-xs gap-1">
                  <CalendarDays className="h-5 w-5" />
                  <span>Vide</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Légende statuts */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Légende des statuts</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            {Object.entries(STATUT_LABEL).map(([k, v]) => (
              <span key={k} className={cn('rounded-full px-2.5 py-1 text-xs font-medium', STATUT_BADGE[k])}>
                {v}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
