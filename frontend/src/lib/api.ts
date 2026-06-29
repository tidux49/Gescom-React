// Helpers centralisés pour appeler l'API backend

// ─── Types Clients ────────────────────────────────────────────────────────────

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

// ─── Types Commandes ──────────────────────────────────────────────────────────

export type LigneCommande = {
  reference: string;
  designation: string;
  quantite: number;
  prix_unitaire_ht: number;
  remise_pct: number;
  taux_tva: number;
  unite: string;
  montant_ht?: number;
  montant_tva?: number;
  montant_ttc?: number;
};

export type Commande = {
  id: string;
  reference: string;
  client_id: string;
  client_nom: string;
  date_commande: string;
  date_livraison_prevue: string | null;
  statut: 'brouillon' | 'confirmee' | 'bl' | 'facturee' | 'annulee';
  lignes: LigneCommande[];
  total_ht: number;
  total_tva: number;
  total_ttc: number;
  mode_reglement: string;
  transporteur: string;
  note: string;
  adresse_livraison_differente: boolean;
  adresse_livraison: Record<string, string> | null;
  created_at: string;
  updated_at: string;
};

export type CommandeListResponse = {
  total: number;
  skip: number;
  limit: number;
  items: Commande[];
};

export type CommandeCreate = Omit<Commande, 'id' | 'reference' | 'total_ht' | 'total_tva' | 'total_ttc' | 'created_at' | 'updated_at'>;
export type CommandeUpdate = Partial<Omit<CommandeCreate, 'client_id' | 'client_nom'>>;

export type CommandeStats = {
  par_statut: { _id: string; count: number; total_ht: number; total_ttc: number }[];
  top_clients: { _id: string; client_nom: string; nb_commandes: number; ca_ht: number }[];
  par_mois: { _id: string; nb: number; ca_ht: number }[];
};

// ─── Types Factures ───────────────────────────────────────────────────────────

export type LigneFacture = {
  reference: string;
  designation: string;
  quantite: number;
  prix_unitaire_ht: number;
  remise_pct: number;
  taux_tva: number;
  unite: string;
  montant_ht: number;
  montant_tva: number;
  montant_ttc: number;
};

export type Facture = {
  id: string;
  numero: string;
  commande_id: string;
  commande_reference: string;
  client_id: string;
  client_nom: string;
  client_adresse: string;
  client_adresse_suite: string;
  client_code_postal: string;
  client_ville: string;
  client_siret: string;
  client_tva: string;
  date_emission: string;
  date_echeance: string;
  delai_paiement_jours: number;
  statut: 'brouillon' | 'emise' | 'partiellement_payee' | 'payee' | 'annulee';
  lignes: LigneFacture[];
  total_ht: number;
  total_tva: number;
  total_ttc: number;
  montant_paye: number;
  date_paiement: string | null;
  mode_paiement: string;
  societe_nom: string;
  societe_adresse: string;
  societe_siret: string;
  societe_tva: string;
  note: string;
  created_at: string;
  updated_at: string;
};

export type FactureListResponse = {
  total: number;
  skip: number;
  limit: number;
  items: Facture[];
};

export type FactureCreate = {
  commande_id: string;
  date_emission?: string;
  delai_paiement_jours?: number;
  mode_paiement?: string;
  societe_nom?: string;
  societe_adresse?: string;
  societe_siret?: string;
  societe_tva?: string;
  note?: string;
};

export type FactureStats = {
  par_statut: { _id: string; count: number; total_ttc: number; total_ht: number; montant_paye: number }[];
  par_mois: { _id: string; ca_ht: number; ca_ttc: number; nb: number }[];
  nb_retard: number;
  nb_commandes_cours: number;
};

// ─── Types Avoirs ─────────────────────────────────────────────────────────────

export type Avoir = {
  id: string;
  numero: string;
  facture_id: string;
  facture_numero: string;
  client_id: string;
  client_nom: string;
  date_avoir: string;
  statut: 'emis' | 'partiellement_impute' | 'impute' | 'annule';
  motif: string;
  lignes: LigneFacture[];
  total_ht: number;
  total_tva: number;
  total_ttc: number;
  montant_impute: number;
  note: string;
  created_at: string;
  updated_at: string;
};

export type AvoirListResponse = { total: number; skip: number; limit: number; items: Avoir[] };

// ─── Fetch helper ─────────────────────────────────────────────────────────────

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

// ─── API surface ──────────────────────────────────────────────────────────────

export const api = {
  factures: {
    list: (params: { client_id?: string; statut?: string; q?: string; skip?: number; limit?: number } = {}) => {
      const qs = new URLSearchParams();
      if (params.client_id) qs.set('client_id', params.client_id);
      if (params.statut) qs.set('statut', params.statut);
      if (params.q) qs.set('q', params.q);
      if (params.skip !== undefined) qs.set('skip', String(params.skip));
      if (params.limit !== undefined) qs.set('limit', String(params.limit));
      return request<FactureListResponse>(`/api/factures?${qs}`);
    },
    stats: () => request<FactureStats>('/api/factures/stats'),
    get: (id: string) => request<Facture>(`/api/factures/${id}`),
    create: (body: FactureCreate) =>
      request<Facture>('/api/factures', { method: 'POST', body: JSON.stringify(body) }),
    enregistrerPaiement: (id: string, body: { montant_paye: number; date_paiement?: string; mode_paiement?: string }) =>
      request<Facture>(`/api/factures/${id}/paiement`, { method: 'PATCH', body: JSON.stringify(body) }),
    update: (id: string, body: Partial<{ statut: string; note: string; mode_paiement: string }>) =>
      request<Facture>(`/api/factures/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    delete: (id: string) => request<void>(`/api/factures/${id}`, { method: 'DELETE' }),
    pdfUrl: (id: string) => `/api/factures/${id}/pdf`,
  },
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
  avoirs: {
    list: (params: { client_id?: string; statut?: string; q?: string; skip?: number; limit?: number } = {}) => {
      const qs = new URLSearchParams();
      if (params.client_id) qs.set('client_id', params.client_id);
      if (params.statut) qs.set('statut', params.statut);
      if (params.q) qs.set('q', params.q);
      if (params.skip !== undefined) qs.set('skip', String(params.skip));
      if (params.limit !== undefined) qs.set('limit', String(params.limit));
      return request<AvoirListResponse>(`/api/avoirs?${qs}`);
    },
    get: (id: string) => request<Avoir>(`/api/avoirs/${id}`),
    createFromFacture: (factureId: string, body: { date_avoir?: string; motif?: string; lignes_indices?: number[]; note?: string }) =>
      request<Avoir>(`/api/factures/${factureId}/avoir`, { method: 'POST', body: JSON.stringify(body) }),
    imputer: (id: string, body: { facture_id: string; montant: number }) =>
      request<Avoir>(`/api/avoirs/${id}/imputer`, { method: 'PATCH', body: JSON.stringify(body) }),
    annuler: (id: string) => request<Avoir>(`/api/avoirs/${id}`, { method: 'DELETE' }),
  },
  commandes: {
    list: (params: { client_id?: string; statut?: string; q?: string; skip?: number; limit?: number } = {}) => {
      const qs = new URLSearchParams();
      if (params.client_id) qs.set('client_id', params.client_id);
      if (params.statut) qs.set('statut', params.statut);
      if (params.q) qs.set('q', params.q);
      if (params.skip !== undefined) qs.set('skip', String(params.skip));
      if (params.limit !== undefined) qs.set('limit', String(params.limit));
      return request<CommandeListResponse>(`/api/commandes?${qs}`);
    },
    stats: () => request<CommandeStats>('/api/commandes/stats'),
    get: (id: string) => request<Commande>(`/api/commandes/${id}`),
    create: (body: Partial<CommandeCreate>) =>
      request<Commande>('/api/commandes', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string, body: CommandeUpdate) =>
      request<Commande>(`/api/commandes/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    delete: (id: string) =>
      request<void>(`/api/commandes/${id}`, { method: 'DELETE' }),
  },
};
