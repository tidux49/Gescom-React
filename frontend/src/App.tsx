import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { Sidebar, MobileNav } from '@/components/Sidebar';

import Dashboard from '@/pages/dashboard/Dashboard';
import ClientList from '@/pages/clients/ClientList';
import ClientForm from '@/pages/clients/ClientForm';
import ClientDetail from '@/pages/clients/ClientDetail';
import CommandeList from '@/pages/commandes/CommandeList';
import CommandeForm from '@/pages/commandes/CommandeForm';
import CommandeDetail from '@/pages/commandes/CommandeDetail';
import FactureList from '@/pages/factures/FactureList';
import FactureDetail from '@/pages/factures/FactureDetail';
import AvoirList from '@/pages/avoirs/AvoirList';

// Phase 4
import ArticleList from '@/pages/articles/ArticleList';
import ArticleForm from '@/pages/articles/ArticleForm';
import FournisseurList from '@/pages/fournisseurs/FournisseurList';
import FournisseurForm from '@/pages/fournisseurs/FournisseurForm';
import CommandeAchatList from '@/pages/commandes_achat/CommandeAchatList';
import CommandeAchatForm from '@/pages/commandes_achat/CommandeAchatForm';
import CommandeAchatDetail from '@/pages/commandes_achat/CommandeAchatDetail';
import RelanceList from '@/pages/relances/RelanceList';
import NiveauxConfig from '@/pages/relances/NiveauxConfig';

// Phase 5
import Statistiques from '@/pages/statistiques/Statistiques';

// Phase 8
import LotList from '@/pages/lots/LotList';

// Phase 10
import RepresentantList from '@/pages/representants/RepresentantList';
import RepresentantForm from '@/pages/representants/RepresentantForm';
import TableCommissionList from '@/pages/commissions/TableCommissionList';
import CalculCommissions from '@/pages/commissions/CalculCommissions';

// Phase 11
import GrandLivre from '@/pages/grand_livre/GrandLivre';
import RemiseBanqueList from '@/pages/remises_banque/RemiseBanqueList';
import RemiseBanqueForm from '@/pages/remises_banque/RemiseBanqueForm';
import RemiseBanqueDetail from '@/pages/remises_banque/RemiseBanqueDetail';

// Phase 12
import ExportComptaPage from '@/pages/export_compta/ExportComptaPage';
import ExportComptaArchives from '@/pages/export_compta/ExportComptaArchives';
import ExportComptaDetail from '@/pages/export_compta/ExportComptaDetail';

// Phase 13
import ImportClientsPage   from '@/pages/imports/ImportClientsPage';
import ImportArticlesPage  from '@/pages/imports/ImportArticlesPage';
import ImportCommandesPage from '@/pages/imports/ImportCommandesPage';
import DocumentsPdfPage    from '@/pages/documents/DocumentsPdfPage';

// Phase 14
import PlanningPage                              from '@/pages/planning/PlanningPage';
import { TourneeList, TourneeForm, TourneeDetail } from '@/pages/planning/TourneesPage';
import ChauffeursPage                            from '@/pages/planning/ChauffeursPage';

// Phase 16 — Documents légaux agri
import DRMPage        from '@/pages/documents_legaux/DRMPage';
import DAEDSAPage     from '@/pages/documents_legaux/DAEDSAPage';
import CertificatsPage from '@/pages/documents_legaux/CertificatsPage';

// Phase 15 — GRC & Fidélité
import GRCPage           from '@/pages/grc/GRCPage';
import CampagnesPage     from '@/pages/grc/CampagnesPage';
import FidelitePage      from '@/pages/grc/FidelitePage';
import CartesCadeauxPage from '@/pages/grc/CartesCadeauxPage';
import AlertesPage       from '@/pages/grc/AlertesPage';
import ParametresGRCPage from '@/pages/grc/ParametresGRCPage';

// Phase 9
import FamilleArticleList from '@/pages/familles/FamilleArticleList';
import FamilleClientList from '@/pages/familles/FamilleClientList';
import TypeTarifList from '@/pages/tarifs/TypeTarifList';
import MajTarifs from '@/pages/tarifs/MajTarifs';
import LotForm from '@/pages/lots/LotForm';
import LotVentes from '@/pages/lots/LotVentes';

// Phase 6
import BLList from '@/pages/bons_livraison/BLList';
import BLDetail from '@/pages/bons_livraison/BLDetail';
import BLForm from '@/pages/bons_livraison/BLForm';
import StockList from '@/pages/stocks/StockList';
import MouvementsArticle from '@/pages/stocks/MouvementsArticle';
import EncaissementList from '@/pages/encaissements/EncaissementList';
import EncaissementForm from '@/pages/encaissements/EncaissementForm';
import BalanceClients from '@/pages/encaissements/BalanceClients';
import DevisList from '@/pages/devis/DevisList';
import DevisForm from '@/pages/devis/DevisForm';
import DevisDetail from '@/pages/devis/DevisDetail';
import ParametresHub from '@/pages/parametres/ParametresHub';
import TauxTVA from '@/pages/parametres/TauxTVA';
import ModesReglement from '@/pages/parametres/ModesReglement';
import Transporteurs from '@/pages/parametres/Transporteurs';
import Societe from '@/pages/parametres/Societe';

/** Layout avec sidebar — utilisé par toutes les pages SAUF le dashboard */
function Layout() {
  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar desktop — sticky, hauteur écran */}
      <Sidebar />

      {/* Colonne principale */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Barre top sur mobile uniquement */}
        <MobileNav />

        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />

        {/* Dashboard — propre layout full-page (navbar Gescom'fly, pas de sidebar) */}
        <Route path="/dashboard" element={<Dashboard />} />

        {/* Toutes les autres pages — layout sidebar */}
        <Route element={<Layout />}>
          {/* (ancrage vide pour catch-all sous Layout) */}

          {/* Clients */}
          <Route path="/clients" element={<ClientList />} />
          <Route path="/clients/new" element={<ClientForm />} />
          <Route path="/clients/:id" element={<ClientDetail />} />
          <Route path="/clients/:id/edit" element={<ClientForm />} />

          {/* Commandes vente */}
          <Route path="/commandes" element={<CommandeList />} />
          <Route path="/commandes/new" element={<CommandeForm />} />
          <Route path="/commandes/:id" element={<CommandeDetail />} />

          {/* Factures */}
          <Route path="/factures" element={<FactureList />} />
          <Route path="/factures/:id" element={<FactureDetail />} />

          {/* Avoirs — Phase 7 */}
          <Route path="/avoirs" element={<AvoirList />} />

          {/* Relances */}
          <Route path="/relances" element={<RelanceList />} />
          <Route path="/relances/niveaux" element={<NiveauxConfig />} />

          {/* Articles */}
          <Route path="/articles" element={<ArticleList />} />
          <Route path="/articles/new" element={<ArticleForm />} />
          <Route path="/articles/:id/edit" element={<ArticleForm />} />

          {/* Fournisseurs */}
          <Route path="/fournisseurs" element={<FournisseurList />} />
          <Route path="/fournisseurs/new" element={<FournisseurForm />} />
          <Route path="/fournisseurs/:id/edit" element={<FournisseurForm />} />

          {/* Commandes achat */}
          <Route path="/commandes-achat" element={<CommandeAchatList />} />
          <Route path="/commandes-achat/new" element={<CommandeAchatForm />} />
          <Route path="/commandes-achat/:id" element={<CommandeAchatDetail />} />

          {/* Statistiques — Phase 5C */}
          <Route path="/statistiques" element={<Statistiques />} />

          {/* Encaissements — Phase 5D */}
          <Route path="/encaissements"         element={<EncaissementList />} />
          <Route path="/encaissements/new"     element={<EncaissementForm />} />
          <Route path="/encaissements/balance" element={<BalanceClients />} />

          {/* Devis — Phase 5B */}
          <Route path="/devis" element={<DevisList />} />
          <Route path="/devis/new" element={<DevisForm />} />
          <Route path="/devis/:id" element={<DevisDetail />} />
          <Route path="/devis/:id/edit" element={<DevisForm />} />

          {/* Paramètres — Phase 5A */}
          <Route path="/parametres" element={<ParametresHub />} />
          <Route path="/parametres/societe" element={<Societe />} />
          <Route path="/parametres/tva" element={<TauxTVA />} />
          <Route path="/parametres/modes-reglement" element={<ModesReglement />} />
          <Route path="/parametres/transporteurs" element={<Transporteurs />} />

          {/* Bons de Livraison — Phase 6 */}
          <Route path="/bons-livraison" element={<BLList />} />
          <Route path="/bons-livraison/new" element={<BLForm />} />
          <Route path="/bons-livraison/:id" element={<BLDetail />} />

          {/* Stocks — Phase 6 */}
          <Route path="/stocks" element={<StockList />} />
          <Route path="/stocks/:id/mouvements" element={<MouvementsArticle />} />

          {/* Familles & Tarifs — Phase 9 */}
          <Route path="/familles-articles" element={<FamilleArticleList />} />
          <Route path="/familles-clients" element={<FamilleClientList />} />
          <Route path="/tarifs" element={<TypeTarifList />} />
          <Route path="/tarifs/maj" element={<MajTarifs />} />

          {/* Représentants & Commissions — Phase 10 */}
          <Route path="/representants" element={<RepresentantList />} />
          <Route path="/representants/new" element={<RepresentantForm />} />
          <Route path="/representants/:code/edit" element={<RepresentantForm />} />
          <Route path="/commissions" element={<CalculCommissions />} />
          <Route path="/commissions/tables" element={<TableCommissionList />} />

          {/* Grand Livre & Remises en banque — Phase 11 */}
          <Route path="/grand-livre" element={<GrandLivre />} />
          <Route path="/remises-banque" element={<RemiseBanqueList />} />
          <Route path="/remises-banque/new" element={<RemiseBanqueForm />} />
          <Route path="/remises-banque/:id" element={<RemiseBanqueDetail />} />

          {/* Export Comptable — Phase 12 */}
          <Route path="/export-compta" element={<ExportComptaPage />} />
          <Route path="/export-compta/archives" element={<ExportComptaArchives />} />
          <Route path="/export-compta/archives/:id" element={<ExportComptaDetail />} />

          {/* Import/Export & Documents PDF — Phase 13 */}
          <Route path="/import/clients"   element={<ImportClientsPage />} />
          <Route path="/import/articles"  element={<ImportArticlesPage />} />
          <Route path="/import/commandes" element={<ImportCommandesPage />} />
          <Route path="/documents/pdf"    element={<DocumentsPdfPage />} />

          {/* Planning & Tournées de livraison — Phase 14 */}
          <Route path="/planning"                    element={<PlanningPage />} />
          <Route path="/planning/tournees"           element={<TourneeList />} />
          <Route path="/planning/tournees/new"       element={<TourneeForm />} />
          <Route path="/planning/tournees/:id"       element={<TourneeDetail />} />
          <Route path="/planning/chauffeurs"         element={<ChauffeursPage />} />

          {/* Documents légaux agri — Phase 16 */}
          <Route path="/drm"         element={<DRMPage />} />
          <Route path="/dae-dsa"     element={<DAEDSAPage />} />
          <Route path="/certificats" element={<CertificatsPage />} />

          {/* GRC & Fidélité — Phase 15 */}
          <Route path="/grc"                element={<GRCPage />} />
          <Route path="/grc/alertes"        element={<AlertesPage />} />
          <Route path="/grc/campagnes"      element={<CampagnesPage />} />
          <Route path="/grc/fidelite"       element={<FidelitePage />} />
          <Route path="/grc/cartes-cadeaux" element={<CartesCadeauxPage />} />
          <Route path="/grc/parametres"     element={<ParametresGRCPage />} />

          {/* Lots & Traçabilité — Phase 8 */}
          <Route path="/lots" element={<LotList />} />
          <Route path="/lots/reception" element={<LotForm reception />} />
          <Route path="/lots/new" element={<LotForm />} />
          <Route path="/lots/:code_lot/edit" element={<LotForm />} />
          <Route path="/lots/:code_lot/ventes" element={<LotVentes />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
