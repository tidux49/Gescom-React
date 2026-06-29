// Helpers centralisés pour appeler l'API backend

export type AdresseLivraison = {
  adresse: string;
  adresse_suite: string;
  code_postal: string;
  ville: string;
  pays: string;
  contact: string;
  email: string;
  portable: string;
};

export type Client = {
  id: string;
  nom: string;
  civilite: string;
  adresse: string;
  adresse_suite: string;
  code_postal: string;
  ville: string;
  pays: string;
  email: string | null;
  portable: string;
  telecopie: string;
  site_internet: string;
  siret: string;
  tva_intracommunautaire: string;
  iban: string;
  registre_commerce: string;
  code_famille: string;
  code_tarif: string;
  representant: string;
  remise_accordee: number;
  encours_autorise: number;
  solde: number;
  relance: boolean;
  releve_facture: boolean;
  remise_sur_ligne: boolean;
  un_bl_par_commande: boolean;
  une_facture_par_bl: boolean;
  adresse_livraison_differente: boolean;
  adresse_livraison: AdresseLivraison | null;
  note: string;
  observation: string;
  alerte: string;
  created_at: string;
  updated_at: string;
};

export type ClientListResponse = {
  total: number;
  skip: number;
  limit: number;
  items: Client[];
};

export type ClientCreate = Omit<Client, 'id' | 'solde' | 'created_at' | 'updated_at'>;
export type ClientUpdate = Partial<ClientCreate>;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    ...init,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail ?? 'Erreur serveur');
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  clients: {
    list: (q = '', skip = 0, limit = 50) =>
      request<ClientListResponse>(
        `/api/clients?q=${encodeURIComponent(q)}&skip=${skip}&limit=${limit}`,
      ),
    get: (id: string) => request<Client>(`/api/clients/${id}`),
    create: (body: Partial<ClientCreate>) =>
      request<Client>('/api/clients', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string, body: ClientUpdate) =>
      request<Client>(`/api/clients/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    delete: (id: string) =>
      request<void>(`/api/clients/${id}`, { method: 'DELETE' }),
  },
};
