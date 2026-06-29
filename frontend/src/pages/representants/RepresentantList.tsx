/**
 * LISTE_REPRESENTANT.wdw — Liste des représentants commerciaux
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Plus, Search, Pencil, Trash2, Phone, Mail, TableProperties } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { api, Representant } from '@/lib/api';

export default function RepresentantList() {
  const [representants, setRepresentants] = useState<Representant[]>([]);
  const [recherche, setRecherche] = useState('');
  const [loading, setLoading] = useState(true);

  const charger = async () => {
    setLoading(true);
    try {
      const data = await api.representants.list(recherche);
      setRepresentants(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { charger(); }, [recherche]);

  const supprimer = async (code: string) => {
    if (!confirm(`Supprimer le représentant ${code} ?`)) return;
    try {
      await api.representants.delete(code);
      charger();
    } catch (e: any) {
      alert(e.message || 'Erreur lors de la suppression');
    }
  };

  return (
    <div className="container mx-auto max-w-5xl px-6 py-10 space-y-8 animate-fade-in">
      {/* En-tête */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Représentants</h1>
          <p className="text-muted-foreground mt-1">
            Gestion des représentants commerciaux et de leurs tables de commission
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link to="/commissions/tables">
              <TableProperties className="h-4 w-4 mr-2" />
              Tables de commission
            </Link>
          </Button>
          <Button asChild>
            <Link to="/representants/new">
              <Plus className="h-4 w-4 mr-2" />
              Nouveau
            </Link>
          </Button>
        </div>
      </div>

      {/* Recherche */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder="Code ou nom..."
          value={recherche}
          onChange={e => setRecherche(e.target.value)}
        />
      </div>

      {/* Tableau */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {representants.length} représentant{representants.length !== 1 ? 's' : ''}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-16 text-center text-muted-foreground text-sm">Chargement…</div>
          ) : representants.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <Users className="h-10 w-10 mx-auto text-muted-foreground/40" />
              <p className="text-muted-foreground text-sm">Aucun représentant</p>
              <Button size="sm" asChild>
                <Link to="/representants/new"><Plus className="h-3.5 w-3.5 mr-1.5" />Ajouter</Link>
              </Button>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/30">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Code</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Nom</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Contact</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Table commission</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Statut</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {representants.map(rep => (
                  <tr key={rep.code} className="hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 font-mono font-semibold text-primary">{rep.code}</td>
                    <td className="px-4 py-3 font-medium">{rep.nom}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
                        {rep.telephone && (
                          <span className="flex items-center gap-1.5">
                            <Phone className="h-3 w-3" />{rep.telephone}
                          </span>
                        )}
                        {rep.email && (
                          <span className="flex items-center gap-1.5">
                            <Mail className="h-3 w-3" />{rep.email}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {rep.table_calcul_code
                        ? <Badge variant="secondary" className="font-mono text-xs">{rep.table_calcul_code}</Badge>
                        : <span className="text-muted-foreground text-xs italic">—</span>
                      }
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={rep.actif ? 'default' : 'secondary'}>
                        {rep.actif ? 'Actif' : 'Inactif'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 justify-end">
                        <Button size="icon" variant="ghost" asChild>
                          <Link to={`/representants/${rep.code}/edit`}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => supprimer(rep.code)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
