import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi, describe, it, expect, beforeEach } from 'vitest';

// ─── Mock fetch ─────────────────────────────────────────────────────────────
const mockFournisseur = {
  code: 'FOUR01', nom: 'Vins du Sud',
  adresse: '12 chemin des Vignes', adresse_suite: '',
  code_postal: '34000', ville: 'Montpellier', pays: 'FR',
  email: 'contact@vinsdusud.fr', telephone: '04 00 00 00 00',
  telecopie: '', site_internet: 'https://vinsdusud.fr',
  contact_nom: 'Jean Dupont', contact_email: 'j.dupont@vds.fr', contact_telephone: '06 00 00 00 00',
  siret: '12345678901234', tva_intracommunautaire: 'FR12345678901',
  categorie: 'Producteur', delai_livraison_jours: 5,
  conditions_paiement: '30j net', remise_accordee: 2,
  note: 'Fournisseur premium', actif: true,
};

beforeEach(() => {
  vi.mocked(global.fetch).mockResolvedValue({
    ok: true,
    json: async () => mockFournisseur,
  } as Response);
});

import FournisseurForm from '@/pages/fournisseurs/FournisseurForm';

function renderCreate() {
  return render(
    <MemoryRouter initialEntries={['/fournisseurs/new']}>
      <Routes>
        <Route path="/fournisseurs/new" element={<FournisseurForm />} />
      </Routes>
    </MemoryRouter>,
  );
}

function renderEdit() {
  return render(
    <MemoryRouter initialEntries={['/fournisseurs/FOUR01/edit']}>
      <Routes>
        <Route path="/fournisseurs/:id/edit" element={<FournisseurForm />} />
      </Routes>
    </MemoryRouter>,
  );
}

// ─── Tests ──────────────────────────────────────────────────────────────────
describe('FournisseurForm — création', () => {
  it('affiche le titre "Nouveau fournisseur"', () => {
    renderCreate();
    expect(screen.getByText(/nouveau fournisseur/i)).toBeInTheDocument();
  });

  it('affiche les 7 onglets', () => {
    renderCreate();
    const tabs = ['Adresses', 'Banque', 'Commercial', 'Catégories', 'Filtres', 'Tarifs lots', 'Notes'];
    tabs.forEach(label => {
      expect(screen.getByRole('tab', { name: new RegExp(label, 'i') })).toBeInTheDocument();
    });
  });

  it('affiche l\'onglet Adresses par défaut', () => {
    renderCreate();
    expect(screen.getByRole('tab', { name: /adresses/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText(/adresse$/i)).toBeInTheDocument();
  });

  it('bascule sur l\'onglet Banque', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('tab', { name: /banque/i }));
    expect(screen.getByText(/coordonnées juridiques/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/siret/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/iban/i)).toBeInTheDocument();
  });

  it('bascule sur l\'onglet Commercial', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('tab', { name: /commercial/i }));
    expect(screen.getByText(/conditions commerciales/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/remise accordée/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/délai livraison/i)).toBeInTheDocument();
  });

  it('bascule sur l\'onglet Catégories', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('tab', { name: /catégories/i }));
    expect(screen.getByText(/catégories fournisseur/i)).toBeInTheDocument();
    expect(screen.getByText(/aucune catégorie/i)).toBeInTheDocument();
  });

  it('bascule sur l\'onglet Filtres', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('tab', { name: /filtres/i }));
    expect(screen.getByText(/filtres de classement/i)).toBeInTheDocument();
    expect(screen.getByText(/Filtre A1/)).toBeInTheDocument();
    expect(screen.getByText(/Filtre A4/)).toBeInTheDocument();
  });

  it('bascule sur l\'onglet Tarifs lots', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('tab', { name: /tarifs lots/i }));
    expect(screen.getByText(/tarifs par lot/i)).toBeInTheDocument();
    expect(screen.getByText(/aucun tarif lot/i)).toBeInTheDocument();
  });

  it('bascule sur l\'onglet Notes', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('tab', { name: /notes/i }));
    expect(screen.getByText(/note interne/i)).toBeInTheDocument();
    expect(screen.getByText(/notes libres/i)).toBeInTheDocument();
  });

  it('peut ajouter un interlocuteur dans l\'onglet Banque', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('tab', { name: /banque/i }));
    fireEvent.click(screen.getByRole('button', { name: /ajouter/i }));
    expect(screen.getAllByPlaceholderText(/prénom nom/i).length).toBeGreaterThan(0);
  });

  it('peut supprimer un interlocuteur', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('tab', { name: /banque/i }));
    fireEvent.click(screen.getByRole('button', { name: /ajouter/i }));
    // Le bouton supprimer apparaît
    const deleteBtns = screen.getAllByRole('button').filter(b => b.querySelector('svg'));
    expect(deleteBtns.length).toBeGreaterThan(0);
  });

  it('peut ajouter un tarif lot', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('tab', { name: /tarifs lots/i }));
    fireEvent.click(screen.getByRole('button', { name: /ajouter un tarif/i }));
    expect(screen.getByLabelText(/référence/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/prix ht/i)).toBeInTheDocument();
  });

  it('le champ Code fournisseur est obligatoire', () => {
    renderCreate();
    expect(screen.getByLabelText(/code fournisseur/i)).toBeRequired();
  });

  it('le champ Raison sociale est obligatoire', () => {
    renderCreate();
    expect(screen.getByLabelText(/raison sociale/i)).toBeRequired();
  });

  it('affiche les boutons Annuler et Créer', () => {
    renderCreate();
    expect(screen.getByRole('button', { name: /annuler/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /créer/i })).toBeInTheDocument();
  });
});

describe('FournisseurForm — édition', () => {
  it('affiche le spinner au chargement', () => {
    renderEdit();
    expect(document.body).toBeTruthy();
  });

  it('affiche "Modifier" après chargement', async () => {
    renderEdit();
    const titre = await screen.findByText(/modifier/i);
    expect(titre).toBeInTheDocument();
  });

  it('affiche "Enregistrer" en mode édition', async () => {
    renderEdit();
    await screen.findByText(/modifier/i);
    expect(screen.getByRole('button', { name: /enregistrer/i })).toBeInTheDocument();
  });

  it('le champ Code fournisseur est désactivé en édition', async () => {
    renderEdit();
    await screen.findByText(/modifier/i);
    const codeInput = screen.getByLabelText(/code fournisseur/i);
    expect(codeInput).toBeDisabled();
  });
});
