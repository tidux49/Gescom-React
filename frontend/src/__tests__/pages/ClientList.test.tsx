import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi, describe, it, expect, beforeEach } from 'vitest';

vi.mock('@/lib/api', () => ({
  api: {
    clients: {
      list: vi.fn().mockResolvedValue({ total: 0, skip: 0, limit: 50, items: [] }),
    },
  },
}));

import ClientList from '@/pages/clients/ClientList';

describe('ClientList', () => {
  it('renders the page title', async () => {
    render(<MemoryRouter><ClientList /></MemoryRouter>);
    expect(screen.getByText(/clients/i)).toBeInTheDocument();
  });

  it('shows empty state when no clients', async () => {
    render(<MemoryRouter><ClientList /></MemoryRouter>);
    // After loading
    const emptyText = await screen.findByText(/aucun client/i);
    expect(emptyText).toBeInTheDocument();
  });
});
