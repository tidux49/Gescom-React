import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Users, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface Balance {
  client_id:    string;
  client_nom:   string;
  total_facture: number;
  total_paye:    number;
  solde:         number;
  non_echu:      number;
  retard_0_30:   number;
  retard_31_60:  number;
  retard_61_90:  number;
  retard_90plus: number;
  nb_factures:   number;
}

function AgingBar({ label, value, color }: { label: string; value: number; color: string }) {
  if (value <= 0) return null;
  const fmt = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2 });
  return (
    <div className={cn('flex flex-col items-center rounded-md px-2 py-1', color)}>
      <span className="text-xs font-medium whitespace-nowrap">{label}</span>
      <span className="text-xs font-mono font-bold">{fmt(value)} €</span>
    </div>
  );
}

export default function BalanceClients() {
  const navigate  = useNavigate();
  const [data,    setData]    = useState<Balance[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/encaissements/balance')
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const fmt = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2 });

  const totalSolde    = data.reduce((s, c) => s + c.solde,          0);
  const totalFacture  = data.reduce((s, c) => s + c.total_facture,  0);
  const totalPaye     = data.reduce((s, c) => s + c.total_paye,     0);
  const totalRetard   = data.reduce((s, c) => s + c.retard_0_30 + c.retard_31_60 + c.retard_61_90 + c.retard_90plus, 0);

  const hasRetard = (b: Balance) =>
    b.retard_0_30 > 0 || b.retard_31_60 > 0 || b.retard_61_90 > 0 || b.retard_90plus > 0;

  return (
    <div className="container mx-auto max-w-6xl px-6 py-8 space-y-6 animate-fade-in">

      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/encaissements')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold">Balance clients</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Soldes et ventilation des retards par client</p>
        </div>
        <Link to="/encaissements/new">
          <Button size="sm">Nouveau règlement</Button>
        </Link>
      </div>

      {/* KPI résumé */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total facturé',   value: totalFacture, cls: '' },
          { label: 'Total encaissé',  value: totalPaye,    cls: 'text-green-600' },
          { label: 'Solde à recouvrer', value: totalSolde, cls: 'text-primary' },
          { label: 'En retard',       value: totalRetard,  cls: 'text-destructive' },
        ].map(({ label, value, cls }) => (
          <Card key={label}>
            <CardContent className="pt-4 pb-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className={cn('text-xl font-bold font-mono mt-1 truncate', cls)}>{fmt(value)} €</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Légende aging */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span className="font-medium">Retards :</span>
        <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-4 rounded bg-yellow-200" />0 – 30 j</span>
        <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-4 rounded bg-orange-300" />31 – 60 j</span>
        <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-4 rounded bg-red-300" />61 – 90 j</span>
        <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-4 rounded bg-red-500" />&gt; 90 j</span>
      </div>

      {/* Tableau balance */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Détail par client</CardTitle>
          <CardDescription>{data.length} client(s) avec des factures</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-16 text-center text-muted-foreground text-sm">Chargement…</div>
          ) : data.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <Users className="h-10 w-10 mx-auto text-muted-foreground/30" />
              <p className="text-muted-foreground text-sm">Aucune donnée</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[700px]">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Client</th>
                    <th className="text-center px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell w-20">Fact.</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground w-32 hidden md:table-cell">Facturé</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground w-32 hidden md:table-cell">Payé</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground w-32">Solde</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Ventilation retards</th>
                    <th className="px-4 py-3 w-28 hidden lg:table-cell" />
                  </tr>
                </thead>
                <tbody>
                  {data.map(b => {
                    const solde0 = b.solde <= 0;
                    return (
                      <tr key={b.client_id || b.client_nom}
                        className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            {solde0 ? (
                              <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                            ) : hasRetard(b) ? (
                              <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
                            ) : (
                              <div className="h-4 w-4 shrink-0" />
                            )}
                            {b.client_id ? (
                              <Link to={`/clients/${b.client_id}`}
                                className="font-medium hover:text-primary hover:underline line-clamp-1">
                                {b.client_nom}
                              </Link>
                            ) : (
                              <span className="font-medium line-clamp-1">{b.client_nom}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center hidden sm:table-cell">
                          <Badge variant="outline" className="text-xs">{b.nb_factures}</Badge>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-muted-foreground whitespace-nowrap hidden md:table-cell">
                          {fmt(b.total_facture)} €
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-green-600 whitespace-nowrap hidden md:table-cell">
                          {fmt(b.total_paye)} €
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {solde0 ? (
                            <span className="text-green-600 font-semibold text-sm">Soldé</span>
                          ) : (
                            <span className={cn(
                              'font-mono font-bold text-sm',
                              hasRetard(b) ? 'text-destructive' : 'text-primary',
                            )}>
                              {fmt(b.solde)} €
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            {b.non_echu > 0 && (
                              <div className="flex flex-col items-center rounded-md px-2 py-1 bg-muted/60">
                                <span className="text-xs font-medium whitespace-nowrap text-muted-foreground">Non échu</span>
                                <span className="text-xs font-mono font-bold">{fmt(b.non_echu)} €</span>
                              </div>
                            )}
                            <AgingBar label="0–30 j"  value={b.retard_0_30}   color="bg-yellow-100 text-yellow-800" />
                            <AgingBar label="31–60 j" value={b.retard_31_60}  color="bg-orange-100 text-orange-800" />
                            <AgingBar label="61–90 j" value={b.retard_61_90}  color="bg-red-100 text-red-700" />
                            <AgingBar label=">90 j"   value={b.retard_90plus} color="bg-red-200 text-red-900 font-bold" />
                            {b.solde <= 0 && <span className="text-xs text-green-600">—</span>}
                          </div>
                        </td>
                        <td className="px-4 py-3 hidden lg:table-cell">
                          {b.solde > 0 && b.client_id && (
                            <Link to={`/encaissements/new?client_id=${b.client_id}&client_nom=${encodeURIComponent(b.client_nom)}`}>
                              <Button variant="outline" size="sm" className="text-xs whitespace-nowrap">
                                Encaisser
                              </Button>
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>

                {/* Ligne total */}
                <tfoot>
                  <tr className="border-t-2 bg-muted/30 font-semibold">
                    <td className="px-4 py-3" colSpan={2}>Total</td>
                    <td className="px-4 py-3 text-right font-mono text-sm whitespace-nowrap hidden md:table-cell">{fmt(totalFacture)} €</td>
                    <td className="px-4 py-3 text-right font-mono text-sm text-green-600 whitespace-nowrap hidden md:table-cell">{fmt(totalPaye)} €</td>
                    <td className="px-4 py-3 text-right font-mono text-sm text-primary whitespace-nowrap">{fmt(totalSolde)} €</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {totalRetard > 0 && (
                        <span className="text-destructive font-medium">{fmt(totalRetard)} € en retard</span>
                      )}
                    </td>
                    <td className="hidden lg:table-cell" />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
