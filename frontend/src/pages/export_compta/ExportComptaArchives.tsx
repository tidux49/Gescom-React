/**
 * Page Archives Export Comptable — Phase 12
 * Liste des exports comptables archivés (archive fiscale).
 * Miroir de l'historique de FEN_TRANSFERT_COMPTA_NEW.wdw.
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileOutput, Download, Eye, ArrowLeft, CheckCircle, XCircle,
} from 'lucide-react';
import { Button }  from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge }   from '@/components/ui/badge';
import { api }     from '@/lib/api';

type ExportArchive = {
  id: string;
  numero: string;
  type_export: string;
  date_debut: string;
  date_fin: string;
  nb_ecritures: number;
  total_debit: number;
  total_credit: number;
  equilibre: boolean;
  created_at: string;
};

type ListResponse = { total: number; items: ExportArchive[] };

const TYPE_LABEL: Record<string, string> = {
  tout:           'Tout',
  ventes:         'Ventes',
  encaissements:  'Encaissements',
  remises_banque: 'Remises banque',
  avoirs:         'Avoirs',
};

function fmt(n: number): string {
  return n.toFixed(2).replace('.', ',');
}

export default function ExportComptaArchives() {
  const navigate = useNavigate();
  const [data,    setData]    = useState<ListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');

  useEffect(() => {
    api.exportCompta.list()
      .then(d => setData(d as ListResponse))
      .catch(e => setError((e as Error).message))
      .finally(() => setLoading(false));
  }, []);

  function handleDownload(id: string, numero: string) {
    // Télécharge le fichier CSV via la route /download
    const a = document.createElement('a');
    a.href = `/api/export-compta/${id}/download`;
    a.download = `${numero}.csv`;
    a.click();
  }

  return (
    <div className="container mx-auto max-w-5xl px-6 py-8 space-y-8 animate-fade-in">

      {/* En-tête */}
      <div className="flex items-center gap-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
          <FileOutput className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Archives export comptable</h1>
          <p className="text-sm text-muted-foreground">Historique des transferts — archive fiscale</p>
        </div>
        <Button variant="outline" size="sm" className="ml-auto" onClick={() => navigate('/export-compta')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Nouvel export
        </Button>
      </div>

      {/* Liste */}
      <Card>
        <CardHeader>
          <CardTitle>
            Exports effectués
            {data && <Badge variant="secondary" className="ml-2">{data.total}</Badge>}
          </CardTitle>
          <CardDescription>Chaque export génère un fichier CSV et marque les pièces comme transférées.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading && (
            <div className="py-12 text-center text-muted-foreground">Chargement…</div>
          )}
          {error && (
            <div className="py-8 text-center text-destructive">{error}</div>
          )}
          {!loading && !error && data?.items.length === 0 && (
            <div className="py-12 text-center text-muted-foreground">
              <FileOutput className="h-8 w-8 mx-auto mb-3 opacity-30" />
              <p>Aucun export effectué.</p>
              <Button size="sm" className="mt-4" onClick={() => navigate('/export-compta')}>
                Créer un export
              </Button>
            </div>
          )}
          {!loading && !error && data && data.items.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/50">
                  <tr>
                    {['Numéro','Type','Période','Écritures','Débit','Crédit','Équilibre','Créé le','Actions'].map(h => (
                      <th key={h} className="px-4 py-3 text-left font-semibold text-muted-foreground whitespace-nowrap text-xs">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.items.map(exp => (
                    <tr key={exp.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-mono font-semibold text-primary">{exp.numero}</td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">{TYPE_LABEL[exp.type_export] ?? exp.type_export}</Badge>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground">
                        {exp.date_debut} → {exp.date_fin}
                      </td>
                      <td className="px-4 py-3 text-right font-mono">{exp.nb_ecritures}</td>
                      <td className="px-4 py-3 text-right font-mono text-blue-600">{fmt(exp.total_debit)}</td>
                      <td className="px-4 py-3 text-right font-mono text-green-600">{fmt(exp.total_credit)}</td>
                      <td className="px-4 py-3">
                        {exp.equilibre
                          ? <CheckCircle className="h-4 w-4 text-green-500 mx-auto" />
                          : <XCircle    className="h-4 w-4 text-destructive mx-auto" />
                        }
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground">
                        {new Date(exp.created_at).toLocaleDateString('fr-FR', { day:'2-digit', month:'2-digit', year:'numeric' })}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          <Button
                            variant="ghost" size="icon"
                            title="Voir le détail"
                            onClick={() => navigate(`/export-compta/archives/${exp.id}`)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost" size="icon"
                            title="Télécharger le CSV"
                            onClick={() => handleDownload(exp.id, exp.numero)}
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
