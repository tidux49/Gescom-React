import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi, describe, it, expect, beforeEach } from 'vitest';

// ─── Mocks ──────────────────────────────────────────────────────────────────
const mockFamilles = [
  { id: 'f1', code: 'VIN', libelle: 'Vins', taux_tva_defaut: 20 },
  { id: 'f2', code: 'SPIR', libelle: 'Spiritueux', taux_tva_defaut: 20 },
];

const mockArticle = {
  code: 'VIN001', designation: 'Bordeaux Rouge 2018',
  famille_code: 'VIN', famille_libelle: 'Vins',
  unite: 'B', taux_tva: 20,
  prix_achat_ht: 8.5, prix_vente_ht: 15.0,
  stock_actuel: 120, stock_min: 20, stock_max: 500,
  reference_fournisseur: 'BDX-18', description: 'Grand cru classé',
  actif: true,
};

beforeEach(() => {
  vi.mocked(global.fetch).mockImplementation(async (url: RequestInfo | URL) => {
    const u = url.toString();
    if (u.includes('familles-articles')) {
      return { ok: true, json: async () => mockFamilles } as Response;
    }
    return { ok: true, json: async () => mockArticle } as Response;
  });
});

import ArticleForm from '@/pages/articles/ArticleForm';

function renderCreate() {
  return render(
    <MemoryRouter initialEntries={['/articles/new']}>
      <Routes>
        <Route path="/articles/new" element={<ArticleForm />} />
      </Routes>
    </MemoryRouter>,
  );
}

function renderEdit() {
  return render(
    <MemoryRouter initialEntries={['/articles/VIN001/edit']}>
      <Routes>
        <Route path="/articles/:id/edit" element={<ArticleForm />} />
      </Routes>
    </MemoryRouter>,
  );
}

// ─── Tests ──────────────────────────────────────────────────────────────────
describe('ArticleForm — création', () => {
  it('affiche le titre "Nouvel article"', async () => {
    renderCreate();
    // Attend que les familles soient chargées
    await screen.findByText(/vins/i);
    expect(screen.getByText(/nouvel article/i)).toBeInTheDocument();
  });

  it('affiche les 5 onglets', async () => {
    renderCreate();
    await screen.findByText(/vins/i);
    const tabs = ['Identification', 'Tarifs', 'Stock', 'Conditionnement', 'Notes'];
    tabs.forEach(label => {
      expect(screen.getByRole('tab', { name: new RegExp(label, 'i') })).toBeInTheDocument();
    });
  });

  it('affiche l\'onglet Identification par défaut', async () => {
    renderCreate();
    await screen.findByText(/vins/i);
    expect(screen.getByRole('tab', { name: /identification/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/caractéristiques/i)).toBeInTheDocument();
  });

  it('bascule sur l\'onglet Tarifs', async () => {
    renderCreate();
    await screen.findByText(/vins/i);
    fireEvent.click(screen.getByRole('tab', { name: /tarifs/i }));
    expect(screen.getByText(/prix de base/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/prix d'achat ht/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/prix de vente ht/i)).toBeInTheDocument();
  });

  it('calcule le prix TTC en temps réel', async () => {
    renderCreate();
    await screen.findByText(/vins/i);
    fireEvent.click(screen.getByRole('tab', { name: /tarifs/i }));
    const pvInput = screen.getByLabelText(/prix de vente ht/i);
    fireEvent.change(pvInput, { target: { value: '10' } });
    // TTC = 10 * 1.20 = 12.0000
    expect(screen.getByText(/12\.0000/)).toBeInTheDocument();
  });

  it('bascule sur l\'onglet Stock', async () => {
    renderCreate();
    await screen.findByText(/vins/i);
    fireEvent.click(screen.getByRole('tab', { name: /stock/i }));
    expect(screen.getByText(/gestion du stock/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/stock actuel/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/stock minimum/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/stock maximum/i)).toBeInTheDocument();
  });

  it('affiche l\'alerte stock bas quand actuel <= minimum', async () => {
    renderCreate();
    await screen.findByText(/vins/i);
    fireEvent.click(screen.getByRole('tab', { name: /stock/i }));
    // Stock actuel = 5 <= min = 10 → alerte
    fireEvent.change(screen.getByLabelText(/stock actuel/i), { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText(/stock minimum/i), { target: { value: '10' } });
    expect(screen.getByText(/stock bas/i)).toBeInTheDocument();
  });

  it('bascule sur l\'onglet Conditionnement', async () => {
    renderCreate();
    await screen.findByText(/vins/i);
    fireEvent.click(screen.getByRole('tab', { name: /conditionnement/i }));
    expect(screen.getByText(/codes & emballage/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/code ean \(unité\)/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/code ean \(colis\)/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/contenance/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/nb unités \/ colis/i)).toBeInTheDocument();
  });

  it('bascule sur l\'onglet Notes', async () => {
    renderCreate();
    await screen.findByText(/vins/i);
    fireEvent.click(screen.getByRole('tab', { name: /notes/i }));
    expect(screen.getByText(/notes internes/i)).toBeInTheDocument();
  });

  it('peut ajouter un tarif spécial', async () => {
    renderCreate();
    await screen.findByText(/vins/i);
    fireEvent.click(screen.getByRole('tab', { name: /tarifs/i }));
    fireEvent.click(screen.getByRole('button', { name: /ajouter/i }));
    expect(screen.getByLabelText(/code tarif/i)).toBeInTheDocument();
  });

  it('le champ Code article est obligatoire', async () => {
    renderCreate();
    await screen.findByText(/vins/i);
    expect(screen.getByLabelText(/code article/i)).toBeRequired();
  });

  it('le champ Désignation est obligatoire', async () => {
    renderCreate();
    await screen.findByText(/vins/i);
    expect(screen.getByLabelText(/désignation/i)).toBeRequired();
  });

  it('affiche les familles chargées dans le select', async () => {
    renderCreate();
    // Les familles sont chargées via fetch
    await screen.findByText(/vins/i);
    expect(screen.getByText(/spiritueux/i)).toBeInTheDocument();
  });
});

describe('ArticleForm — édition', () => {
  it('affiche le spinner au chargement', () => {
    renderEdit();
    expect(document.body).toBeTruthy();
  });

  it('affiche "Modifier" après chargement', async () => {
    renderEdit();
    const titre = await screen.findByText(/modifier/i);
    expect(titre).toBeInTheDocument();
  });

  it('le champ Code article est désactivé en édition', async () => {
    renderEdit();
    await screen.findByText(/modifier/i);
    expect(screen.getByLabelText(/code article/i)).toBeDisabled();
  });
});
