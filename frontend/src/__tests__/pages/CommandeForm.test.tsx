import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi, describe, it, expect, beforeEach } from 'vitest';

// ─── Mocks ──────────────────────────────────────────────────────────────────
vi.mock('@/lib/api', () => ({
  api: {
    clients: {
      list: vi.fn().mockResolvedValue({
        items: [
          { id: 'cli-1', nom: 'Dupont SAS', ville: 'Paris' },
          { id: 'cli-2', nom: 'Martin Vins', ville: 'Lyon' },
        ],
        total: 2, skip: 0, limit: 8,
      }),
    },
    commandes: {
      create: vi.fn().mockResolvedValue({ id: 'cmd-new' }),
    },
  },
}));

import CommandeForm from '@/pages/commandes/CommandeForm';

function renderForm(search = '') {
  const url = '/commandes/new' + (search ? `?${search}` : '');
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/commandes/new" element={<CommandeForm />} />
        <Route path="/commandes/:id" element={<div>Détail commande</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

// ─── Tests ──────────────────────────────────────────────────────────────────
describe('CommandeForm', () => {
  it('affiche le titre "Nouvelle commande"', () => {
    renderForm();
    expect(screen.getByText(/nouvelle commande/i)).toBeInTheDocument();
  });

  it('affiche les 3 onglets du FICHE_PIECE', () => {
    renderForm();
    expect(screen.getByRole('tab', { name: /adresses/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /lignes/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /zones/i })).toBeInTheDocument();
  });

  it('affiche l\'onglet Adresses par défaut', () => {
    renderForm();
    expect(screen.getByRole('tab', { name: /adresses/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/adresse de livraison/i)).toBeInTheDocument();
  });

  it('bascule sur l\'onglet Lignes', () => {
    renderForm();
    fireEvent.click(screen.getByRole('tab', { name: /lignes/i }));
    expect(screen.getByRole('tab', { name: /lignes/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/lignes de commande/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ajouter une ligne/i })).toBeInTheDocument();
  });

  it('bascule sur l\'onglet Zones', () => {
    renderForm();
    fireEvent.click(screen.getByRole('tab', { name: /zones/i }));
    expect(screen.getByText(/zones de livraison/i)).toBeInTheDocument();
    for (let i = 1; i <= 10; i++) {
      expect(screen.getByText(new RegExp(`Zone ${i}`, 'i'))).toBeInTheDocument();
    }
  });

  it('affiche le sélecteur de client', () => {
    renderForm();
    expect(screen.getByPlaceholderText(/rechercher un client/i)).toBeInTheDocument();
  });

  it('affiche les résultats de recherche client', async () => {
    const { api } = await import('@/lib/api');
    renderForm();
    const searchInput = screen.getByPlaceholderText(/rechercher un client/i);
    fireEvent.change(searchInput, { target: { value: 'Du' } });
    await waitFor(() => {
      expect(api.clients.list).toHaveBeenCalled();
    });
  });

  it('affiche le client pré-rempli via query param', () => {
    renderForm('client_id=cli-1&client_nom=Dupont+SAS');
    expect(screen.getByText(/Dupont SAS/)).toBeInTheDocument();
  });

  it('affiche les champs de l\'en-tête commande', () => {
    renderForm();
    expect(screen.getByLabelText(/statut/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/date commande/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/date livraison prévue/i)).toBeInTheDocument();
  });

  it('affiche l\'adresse de livraison masquée par défaut (identique client)', () => {
    renderForm();
    const checkbox = screen.getByRole('checkbox', { name: /identique client/i });
    expect(checkbox).toBeChecked();
    expect(screen.getByText(/livraison à l'adresse du client/i)).toBeInTheDocument();
  });

  it('affiche les champs de livraison quand la case est décochée', () => {
    renderForm();
    const checkbox = screen.getByRole('checkbox', { name: /identique client/i });
    fireEvent.click(checkbox);
    expect(screen.getByLabelText(/nom destinataire/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^adresse$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/code postal/i)).toBeInTheDocument();
  });

  it('affiche les champs transport dans l\'onglet Adresses', () => {
    renderForm();
    expect(screen.getByText(/transport & commercial/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/transporteur/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/représentant/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/mode de règlement/i)).toBeInTheDocument();
  });

  it('peut ajouter une ligne depuis l\'onglet Lignes', () => {
    renderForm();
    fireEvent.click(screen.getByRole('tab', { name: /lignes/i }));
    const before = screen.getAllByPlaceholderText(/désignation/i).length;
    fireEvent.click(screen.getByRole('button', { name: /ajouter une ligne/i }));
    const after = screen.getAllByPlaceholderText(/désignation/i).length;
    expect(after).toBe(before + 1);
  });

  it('affiche le total TTC calculé dans l\'onglet Lignes', () => {
    renderForm();
    fireEvent.click(screen.getByRole('tab', { name: /lignes/i }));
    expect(screen.getByText(/total ttc/i)).toBeInTheDocument();
    expect(screen.getByText(/total ht/i)).toBeInTheDocument();
  });

  it('le badge de l\'onglet Lignes affiche le nombre de lignes remplies', () => {
    renderForm();
    fireEvent.click(screen.getByRole('tab', { name: /lignes/i }));
    // Remplir la première désignation
    const designationInputs = screen.getAllByPlaceholderText(/désignation/i);
    fireEvent.change(designationInputs[0], { target: { value: 'Bordeaux Rouge' } });
    // Retour sur l'onglet Adresses pour voir le badge
    fireEvent.click(screen.getByRole('tab', { name: /adresses/i }));
    // Le badge "1" doit apparaître dans le trigger Lignes
    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('peut cocher des zones dans l\'onglet Zones', () => {
    renderForm();
    fireEvent.click(screen.getByRole('tab', { name: /zones/i }));
    const zone1 = screen.getByRole('checkbox', { name: /zone 1/i });
    fireEvent.click(zone1);
    expect(zone1).toBeChecked();
  });

  it('affiche les boutons Annuler et Créer la commande', () => {
    renderForm();
    expect(screen.getByRole('button', { name: /annuler/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /créer la commande/i })).toBeInTheDocument();
  });

  it('le bouton Créer est désactivé pendant la sauvegarde', async () => {
    const { api } = await import('@/lib/api');
    vi.mocked(api.commandes.create).mockImplementation(
      () => new Promise(resolve => setTimeout(() => resolve({ id: 'x' }), 500)),
    );
    renderForm('client_id=cli-1&client_nom=Dupont');
    // Remplir une ligne
    fireEvent.click(screen.getByRole('tab', { name: /lignes/i }));
    fireEvent.change(screen.getAllByPlaceholderText(/désignation/i)[0], { target: { value: 'Article test' } });
    // Soumettre
    fireEvent.click(screen.getByRole('button', { name: /créer la commande/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /créer la commande/i })).toBeDisabled();
    });
  });
});
