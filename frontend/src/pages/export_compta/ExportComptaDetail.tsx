/**
 * Page Détail Export Comptable — Phase 12
 * Miroir de FEN_DETAIL_TRANSFERT_COMPTA.wdw :
 *   COL_ARTICLE, COL_CODECLIENT, COL_DESIGNATION, COL_MONTANT,
 *   COL_NOMCLIENT, COL_NUMERO, COL_QUANTITE, COL_TVA, COL_TYPE
 */
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Download, FileOutput, CheckCircle, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge }  from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { api }    from '@/lib/api';

type Ecriture = {
  journal: string;
  date: string;
  compte: string;
  contrepartie: string;
  libelle: string;
  num_piece: string;
  type_ecriture: string;
  taux_tva: string;
  mode_paiement: string;
  debit: string;
  credit: string;
  montant_ht: string;
};

type ExportDetail = {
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
  ecritures: Ecriture[];
};

const TYPE_LABELS: Record<string, string> = {
  VENTE:          'Vente',
  VENTE_HT:       'Vente HT',
  TVA:            'TVA',
  ENCAISSEMENT:   'Encaissement',
  REMISE_BANQUE:  'Remise banque',
  AVOIR:          'Avoir',
  AVOIR_HT:       'Avoir HT',
  TVA_AVOIR:      'TVA avoir',
};

function fmt(n: string | number): string {
  const v = typeof n === 'string' ? parseFloat(n.replace(',', '.')) : n;
  return isNaN(v) ? '0,00' : v.toFixed(2).replace('.', ',');
}

export default function ExportComptaDetail() {
  const { id }    = useParams<{ id: string }>();
  const navigate  = useNavigate();
  const [exp,     setExp]     = useState<ExportDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');

  useEffect(() => {
    if (!id) return;
    api.exportCompta.get(id)
      .then(d => setExp(d as ExportDetail))
      .catch(e => setError((e as Error).message))
      .finally(() => setLoading(false));
  }, [id]);

  function handleDownload() {
    if (!exp) return;
    const a = document.createElement('a');
    a.href = `/api/export-compta/${exp.id}/download`;
    a.download = `${exp.numero}.csv`;
    a.click();
  }

  if (loading) {
    return <div className="container mx-auto px-6 py-12 text-center text-muted-foreground">Chargement…</div>;
  }
  if (error || !exp) {
    return (
      <div className="container mx-auto px-6 py-12 text-center">
        <p className="text-destructive mb-4">{error || 'Export introuvable'}</p>
        <Button variant="outline" onClick={() => navigate('/export-compta/archives')}>Retour</Button>
      </div>
    );
  }

  const totalDebit  = exp.ecritures.reduce((s, e) => s + parseFloat(String(e.debit).replace(',', '.') || '0'), 0);
  const totalCredit = exp.ecritures.reduce((s, e) => s + parseFloat(String(e.credit).replace(',', '.') || '0'), 0);

  return (
    <div className="container mx-auto max-w-7xl px-6 py-8 space-y-8 animate-fade-in">

      {/* En-tête */}
      <div className="flex items-center gap-4 flex-wrap">
        <Button variant="ghost" size="icon" onClick={() => navigate('/export-compta/archives')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
          <FileOutput className="h-5 w-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">{exp.numero}</h1>
          <p className="text-sm text-muted-foreground">
            {exp.type_export} · {exp.date_debut} → {exp.date_fin} ·{' '}
            {new Date(exp.created_at).toLocaleDateString('fr-FR')}
          </p>
        </div>
        <Button onClick={handleDownload} size="sm">
          <Download className="mr-2 h-4 w-4" />
          Télécharger CSV
        </Button>
      </div>

      {/* Résumé */}
      <div className="grid sm:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Écritures</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold">{exp.nb_ecritures}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Total débit</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold text-blue-600">{fmt(totalDebit)} €</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Total crédit</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold text-green-600">{fmt(totalCredit)} €</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Équilibre</CardTitle></CardHeader>
          <CardContent className="flex items-center gap-2">
            {exp.equilibre
              ? <><CheckCircle className="h-5 w-5 text-green-500" /><span className="font-semibold text-green-600">Équilibré</span></>
              : <><XCircle    className="h-5 w-5 text-destructive" /><span className="font-semibold text-destructive">Déséquilibré</span></>
            }
          </CardContent>
        </Card>
      </div>

      {/* Journal comptable (miroir COL_ARTICLE, COL_CODECLIENT… de FEN_DETAIL_TRANSFERT_COMPTA) */}
      <Card>
        <CardHeader>
          <CardTitle>Journal comptable</CardTitle>
          <CardDescription>
            Détail ligne par ligne — miroir de FEN_DETAIL_TRANSFERT_COMPTA.wdw
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b bg-muted/50">
                <tr>
                  {['Journal','Date','Compte','Contrepartie','Libellé','Pièce (COL_NUMERO)','Type','Taux TVA','Mode','Débit','Crédit','Montant HT'].map(h => (
                    <th key={h} className="px-3 py-2.5 text-left font-semibold text-muted-foreground whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {exp.ecritures.map((e, i) => (
                  <tr key={i} className="hover:bg-muted/30 transition-colors">
                    <td className="px-3 py-2 font-mono font-semibold text-primary">{e.journal}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{e.date}</td>
                    <td className="px-3 py-2 font-mono">{e.compte}</td>
                    <td className="px-3 py-2 font-mono text-muted-foreground">{e.contrepartie}</td>
                    <td className="px-3 py-2 max-w-xs truncate">{e.libelle}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{e.num_piece}</td>
                    <td className="px-3 py-2">
                      <Badge variant="outline" className="text-xs">
                        {TYPE_LABELS[e.type_ecriture] ?? e.type_ecriture}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-right">{e.taux_tva ? `${e.taux_tva}%` : ''}</td>
                    <td className="px-3 py-2">{e.mode_paiement}</td>
                    <td className="px-3 py-2 text-right font-mono">
                      {parseFloat(String(e.debit).replace(',','.')) > 0
                        ? <span className="text-blue-600 font-semibold">{fmt(e.debit)}</span>
                        : ''}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {parseFloat(String(e.credit).replace(',','.')) > 0
                        ? <span className="text-green-600 font-semibold">{fmt(e.credit)}</span>
                        : ''}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {parseFloat(String(e.montant_ht).replace(',','.')) > 0 ? fmt(e.montant_ht) : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t bg-muted/50 font-semibold text-xs">
                <tr>
                  <td colSpan={9} className="px-3 py-2 text-muted-foreground">Total</td>
                  <td className="px-3 py-2 text-right font-mono text-blue-600">{fmt(totalDebit)}</td>
                  <td className="px-3 py-2 text-right font-mono text-green-600">{fmt(totalCredit)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
