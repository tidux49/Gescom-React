import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi, describe, it, expect } from 'vitest';

vi.mock('@/lib/api', () => ({
  api: {
    lots: {
      list: vi.fn().mockResolvedValue({ total: 0, skip: 0, limit: 100, items: [] }),
      stats: vi.fn().mockResolvedValue({ par_type: {}, par_statut: {}, alertes: {} }),
    },
  },
}));

import LotList from '@/pages/lots/LotList';

describe('LotList', () => {
  it('renders the lots page', async () => {
    render(<MemoryRouter><LotList /></MemoryRouter>);
    expect(screen.getByText(/lots/i)).toBeInTheDocument();
  });
});
