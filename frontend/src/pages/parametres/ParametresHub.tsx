import { Link } from 'react-router-dom';
import { Building2, Percent, CreditCard, Truck, ChevronRight } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

const MODULES = [
  {
    to: '/parametres/societe',
    icon: Building2,
    title: 'Société',
    description: 'Raison sociale, SIRET, adresse, coordonnées bancaires',
    color: 'bg-blue-100 text-blue-700',
  },
  {
    to: '/parametres/tva',
    icon: Percent,
    title: 'Taux de TVA',
    description: 'Gérer les taux applicables (0%, 5.5%, 10%, 20%…)',
    color: 'bg-green-100 text-green-700',
  },
  {
    to: '/parametres/modes-reglement',
    icon: CreditCard,
    title: 'Modes de règlement',
    description: 'Virement, chèque, CB — avec échéanciers paramétrables',
    color: 'bg-purple-100 text-purple-700',
  },
  {
    to: '/parametres/transporteurs',
    icon: Truck,
    title: 'Transporteurs',
    description: 'Coordonnées et tarifs des transporteurs',
    color: 'bg-orange-100 text-orange-700',
  },
];

export default function ParametresHub() {
  return (
    <div className="container mx-auto max-w-3xl px-6 py-8 space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold">Paramètres</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Configuration générale de l'application</p>
      </div>

      <div className="space-y-3">
        {MODULES.map(({ to, icon: Icon, title, description, color }) => (
          <Link key={to} to={to}>
            <Card className="cursor-pointer hover:shadow-md hover:border-primary/30 transition-all">
              <CardContent className="flex items-center gap-4 py-4">
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium">{title}</p>
                  <p className="text-sm text-muted-foreground truncate">{description}</p>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
