import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('API helpers', () => {
  it('api module exports expected namespaces', async () => {
    const { api } = await import('@/lib/api');
    expect(api).toHaveProperty('clients');
    expect(api).toHaveProperty('commandes');
    expect(api).toHaveProperty('factures');
    expect(api).toHaveProperty('avoirs');
    expect(api).toHaveProperty('articles');
    expect(api).toHaveProperty('lots');
    expect(api).toHaveProperty('typesTarif');
    expect(api).toHaveProperty('famillesClients');
  });
});
