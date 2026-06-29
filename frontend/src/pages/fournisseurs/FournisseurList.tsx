import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Truck, ShoppingBag, Phone, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

interface Fournisseur {
  id: string;
  code: string;
  nom: string;
  ville: string;
  email?: string;
  telephone: string;
  categorie: string;
  conditions_paiement: string;
  delai_livraison_jours: number;
  actif: boolean;
}

export default function FournisseurList() {
  const [fournisseurs, setFournisseurs] = useState<Fournisseur[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/fournisseurs?q=${encodeURIComponent(q)}&limit=100`);
      const data = await res.json();
      setFournisseurs(data.items ?? []);
      setTotal(data.total ?? 0);
    } finally {
      setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    const t = setTimeout(fetchData, 250);
    return () => clearTimeout(t);
  }, [fetchData]);

  return (
    <div className="container mx-auto max-w-5xl px-6 py-8 space-y-6 animate-fade-in">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">Fournisseurs</h1>
          <p className="text-muted-foreground text-sm mt-0.5">{total} fournisseur{total !== 1 ? 's' : ''}</p>
        </div>
        <Link to="/fournisseurs/new">
          <Button><Plus className="h-4 w-4 mr-2" />Nouveau fournisseur</Button>
        </Link>
      </div>

      {/* Barre de recherche */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher (nom, code, ville, email…)"
              value={q}
              onChange={e => setQ(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      {/* Liste */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-16 text-center text-muted-foreground text-sm">Chargement…</div>
          ) : fournisseurs.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <Truck className="h-10 w-10 mx-auto text-muted-foreground/40" />
              <p className="text-muted-foreground text-sm">Aucun fournisseur trouvé</p>
              <Link to="/fournisseurs/new">
                <Button size="sm"><Plus className="h-4 w-4 mr-1" />Créer un fournisseur</Button>
              </Link>
            </div>
          ) : (
            <div className="divide-y">
              {fournisseurs.map(f => (
                <div key={f.id} className="flex items-center gap-3 px-4 py-4 hover:bg-muted/30 transition-colors">
                  {/* Avatar */}
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10">
                    <Truck className="h-4 w-4 text-primary" />
                  </div>

                  {/* Infos — flex-1 + min-w-0 pour que truncate fonctionne */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium truncate">{f.nom}</span>
                      <span className="text-xs font-mono text-muted-foreground shrink-0">{f.code}</span>
                      {!f.actif && <Badge variant="outline" className="text-xs text-muted-foreground shrink-0">Inactif</Badge>}
                      {f.categorie && <Badge variant="secondary" className="text-xs shrink-0">{f.categorie}</Badge>}
                    </div>
                    <div className="flex items-center gap-3 mt-0.5 text-xs text-muted-foreground flex-wrap">
                      {f.ville && <span className="truncate">{f.ville}</span>}
                      {f.telephone && (
                        <span className="flex items-center gap-1 shrink-0 whitespace-nowrap">
                          <Phone className="h-3 w-3" />{f.telephone}
                        </span>
                      )}
                      {f.email && (
                        <span className="flex items-center gap-1 min-w-0">
                          <Mail className="h-3 w-3 shrink-0" />
                          <span className="truncate">{f.email}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions — shrink-0 pour ne jamais être compressé */}
                  <div className="flex items-center gap-2 shrink-0">
                    {f.delai_livraison_jours > 0 && (
                      <span className="text-xs text-muted-foreground hidden sm:block whitespace-nowrap">{f.delai_livraison_jours}j</span>
                    )}
                    <Link to={`/fournisseurs/${f.id}/edit`}>
                      <Button variant="outline" size="sm">Modifier</Button>
                    </Link>
                    <Link to={`/commandes-achat/new?fournisseur_id=${f.id}&fournisseur_nom=${encodeURIComponent(f.nom)}`}>
                      <Button size="sm" variant="ghost" className="hidden sm:flex">
                        <ShoppingBag className="h-4 w-4 sm:mr-1" />
                        <span className="hidden sm:inline">Commander</span>
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
