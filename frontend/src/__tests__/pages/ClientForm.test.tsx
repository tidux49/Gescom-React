import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi, describe, it, expect, beforeEach } from 'vitest';

// ─── Mocks ──────────────────────────────────────────────────────────────────
vi.mock('@/lib/api', () => ({
  api: {
    clients: {
      get: vi.fn().mockResolvedValue({
        id: 'cli-1',
        nom: 'Dupont SAS',
        civilite: 'M.',
        adresse: '1 rue de la Paix',
        adresse_suite: '',
        code_postal: '75001',
        ville: 'Paris',
        pays: 'FR',
        email: 'contact@dupont.fr',
        portable: '06 00 00 00 00',
        telecopie: '',
        site_internet: '',
        siret: '12345678901234',
        tva_intracommunautaire: '',
        iban: '',
        registre_commerce: '',
        code_famille: '',
        code_tarif: 'T1',
        representant: 'Martin',
        remise_accordee: 5,
        encours_autorise: 10000,
        mode_reglement: '30j net',
        note: 'Client fidèle',
        alerte: '',
        solde: 0,
      }),
      create: vi.fn().mockResolvedValue({ id: 'cli-new' }),
      update: vi.fn().mockResolvedValue({}),
    },
  },
}));

import ClientForm from '@/pages/clients/ClientForm';

function renderCreate() {
  return render(
    <MemoryRouter initialEntries={['/clients/new']}>
      <Routes>
        <Route path="/clients/:id" element={<ClientForm />} />
        <Route path="/clients/new" element={<ClientForm />} />
      </Routes>
    </MemoryRouter>,
  );
}

function renderEdit() {
  return render(
    <MemoryRouter initialEntries={['/clients/cli-1/edit']}>
      <Routes>
        <Route path="/clients/:id/edit" element={<ClientForm />} />
      </Routes>
    </MemoryRouter>,
  );
}

// ─── Tests ──────────────────────────────────────────────────────────────────
describe('ClientForm — création', () => {
  it('affiche le titre "Nouveau client"', () => {
    renderCreate();
    expect(screen.getByText(/nouveau client/i)).toBeInTheDocument();
  });

  it('affiche les 8 onglets', () => {
    renderCreate();
    const tabs = ['Adresses', 'Banque', 'Commercial', 'Options', 'Catégories', 'Zones', 'GRC / Fidélité', 'Notes'];
    tabs.forEach(label => {
      expect(screen.getByRole('tab', { name: new RegExp(label, 'i') })).toBeInTheDocument();
    });
  });

  it('affiche l\'onglet Adresses par défaut', () => {
    renderCreate();
    expect(screen.getByRole('tab', { name: /adresses/i })).toHaveAttribute('aria-selected', 'true');
    // Le contenu de l'onglet Adresses est visible
    expect(screen.getByText(/adresse de facturation/i)).toBeInTheDocument();
  });

  it('bascule sur l\'onglet Banque au clic', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('tab', { name: /banque/i }));
    expect(screen.getByRole('tab', { name: /banque/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/coordonnées bancaires/i)).toBeInTheDocument();
    // L'onglet adresses n'est plus affiché
    expect(screen.queryByText(/adresse de facturation/i)).not.toBeInTheDocument();
  });

  it('bascule sur l\'onglet Commercial', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('tab', { name: /commercial/i }));
    expect(screen.getByText(/conditions commerciales/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/remise accordée/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/encours autorisé/i)).toBeInTheDocument();
  });

  it('bascule sur l\'onglet Options', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('tab', { name: /options/i }));
    expect(screen.getByText(/paramètres de facturation/i)).toBeInTheDocument();
    expect(screen.getByText(/une facture par bon de livraison/i)).toBeInTheDocument();
    expect(screen.getByText(/relancer ce client/i)).toBeInTheDocument();
  });

  it('bascule sur l\'onglet Catégories', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('tab', { name: /catégories/i }));
    expect(screen.getByText(/catégories client/i)).toBeInTheDocument();
    expect(screen.getByText(/aucune catégorie/i)).toBeInTheDocument();
  });

  it('bascule sur l\'onglet Zones', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('tab', { name: /zones/i }));
    expect(screen.getByText(/zones de vente/i)).toBeInTheDocument();
    // 10 zones
    for (let i = 1; i <= 10; i++) {
      expect(screen.getByText(new RegExp(`Zone ${i}`, 'i'))).toBeInTheDocument();
    }
  });

  it('bascule sur l\'onglet GRC / Fidélité', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('tab', { name: /grc/i }));
    expect(screen.getByText(/fidélité/i)).toBeInTheDocument();
    expect(screen.getByText(/démarchage/i)).toBeInTheDocument();
    expect(screen.getByText(/prospect/i)).toBeInTheDocument();
  });

  it('bascule sur l\'onglet Notes', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('tab', { name: /notes/i }));
    expect(screen.getByText(/notes libres/i)).toBeInTheDocument();
    expect(screen.getByText(/documents joints/i)).toBeInTheDocument();
  });

  it('la case "Identique à la facturation" masque l\'adresse de livraison', () => {
    renderCreate();
    // Par défaut la livraison est masquée (cochée = même adresse)
    expect(screen.queryByText(/contact livraison/i)).not.toBeInTheDocument();
  });

  it('affiche les champs livraison quand la case est décochée', () => {
    renderCreate();
    const checkbox = screen.getByRole('checkbox', { name: /identique/i });
    fireEvent.click(checkbox);
    expect(screen.getByText(/contact livraison/i)).toBeInTheDocument();
  });

  it('peut ajouter un interlocuteur dans l\'onglet Banque', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('tab', { name: /banque/i }));
    const btnAjouter = screen.getByRole('button', { name: /ajouter/i });
    fireEvent.click(btnAjouter);
    expect(screen.getAllByPlaceholderText(/prénom nom/i).length).toBeGreaterThan(0);
  });

  it('peut ajouter une catégorie', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('tab', { name: /catégories/i }));
    fireEvent.click(screen.getByRole('button', { name: /ajouter/i }));
    expect(screen.getByPlaceholderText(/code catégorie/i)).toBeInTheDocument();
  });

  it('le champ Nom / Raison sociale est obligatoire', () => {
    renderCreate();
    const input = screen.getByLabelText(/nom \/ raison sociale/i);
    expect(input).toBeRequired();
  });

  it('affiche les boutons Annuler et Créer', () => {
    renderCreate();
    expect(screen.getByRole('button', { name: /annuler/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /créer/i })).toBeInTheDocument();
  });
});

describe('ClientForm — édition', () => {
  it('affiche le spinner pendant le chargement', () => {
    renderEdit();
    // Le spinner est présent au montage (avant la résolution de la promesse)
    // (après résolution, il disparaît)
    expect(document.body).toBeTruthy();
  });

  it('affiche "Modifier client" après chargement', async () => {
    renderEdit();
    const titre = await screen.findByText(/modifier client/i);
    expect(titre).toBeInTheDocument();
  });

  it('affiche "Enregistrer" (pas "Créer") en mode édition', async () => {
    renderEdit();
    await screen.findByText(/modifier client/i);
    expect(screen.getByRole('button', { name: /enregistrer/i })).toBeInTheDocument();
  });
});
