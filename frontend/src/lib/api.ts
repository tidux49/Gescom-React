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

// ─── Types Lots ───────────────────────────────────────────────────────────────

export type CalibreLot = {
  calibre: string;
  conteneur: string;
  pmg: number;
  poids_depart: number;
  reste_pre_nettoye: number;
};

export type Lot = {
  id?: string;
  code_lot: string;
  type_lot: 'brut' | 'calibre';
  statut: string;
  origine: string;
  code_variete: string;
  lib_espece: string;
  lib_variete: string;
  code_fournisseur: string;
  lib_producteur: string;
  annee_recolte: number;
  ordre_arrivee: number;
  label: string;
  rubrique: string;
  date_livraison: string | null;
  date_prelevement_echantillon: string | null;
  poids_livre_brut: number;
  poids_livre_net: number;
  poids_restant_brut: number;
  poids_vrac: number;
  poids_depart: number;
  poids_destruction: number;
  date_don_destruction: string | null;
  reste_a_nettoyer: number;
  pmg: number;
  lieu_stockage_vrac: string;
  lieu_stockage_pre_nettoyage: string;
  calibres: CalibreLot[];
  germination_taux: number;
  germination_date_test: string | null;
  germination_date_a_prevoir: string | null;
  germination_a_prevoir: boolean;
  dernier_taux_germi: number;
  conditionnement_date_a_prevoir: string | null;
  conditionnement_a_prevoir: boolean;
  a_retrier: boolean;
  a_detruire: boolean;
  conditions_culture: string;
  date_semis: string | null;
  date_plantation: string | null;
  date_recolte: string | null;
  nb_porte_graines: number;
  surface: number;
  etat_culture: string;
  estimation_rendement: number;
  purete_varietale: number;
  selection: string;
  souche_utilisee: string;
  ligne_complement_sachet: string;
  imprimer_taux_germination: boolean;
  imprimer_calibre: boolean;
  created_at: string;
  updated_at: string;
};

export type LotListResponse = { total: number; skip: number; limit: number; items: Lot[] };

// ─── Types Familles Clients ──────────────────────────────────────────────────
export type FamilleClient = {
  id: string;
  code: string;
  libelle: string;
  civilite: string;
  mode_envoi_catalogue: string;
  support_bl: string;
  support_commande: string;
  support_devis: string;
  support_facture: string;
  relance: boolean;
  releve_facture: boolean;
  une_facture_par_bl: boolean;
  une_fact_par_livre: boolean;
  observation: string;
  mode_reglement_defaut: string;
  pays_defaut: string;
  transporteur_defaut: string;
};

// ─── Types Tarifs ─────────────────────────────────────────────────────────────
export type BorneTarif = { borne: number; tarif: number };
export type TypeTarif = {
  id: string;
  code: string;
  libelle: string;
  type_tarification: string;
  tarif_reference: boolean;
  grille: BorneTarif[];
};

export type VenteLot = {
  type_piece: string;
  num_piece: string;
  date: string;
  client: string;
  designation: string;
  quantite: number;
  origine_id: string;
};

// ─── Types Phase 10 — Représentants & Commissions ─────────────────────────

export type Representant = {
  id?: string;
  code: string;
  nom: string;
  telephone: string;
  email: string;
  adresse: string;
  table_calcul_code: string;
  actif: boolean;
  created_at?: string;
  updated_at?: string;
};

export type LigneCommission = {
  type: 'article' | 'global';
  article_code: string;
  article_designation: string;
  de: number;
  a: number;
  pourcentage: number;
  fixe: number;
  ligne: number;
};

export type TableCommission = {
  id?: string;
  code: string;
  designation: string;
  inclure_transport: boolean;
  lignes: LigneCommission[];
  created_at?: string;
  updated_at?: string;
};

export type CommissionDetail = {
  article_code: string;
  designation: string;
  montant_ht: number;
  montant_commission: number;
};

export type CommissionCalculee = {
  facture_id: string;
  numero: string;
  date_emission: string;
  client_nom: string;
  code_representant: string;
  nom_representant: string;
  table_commission_code: string;
  table_commission_lib?: string;
  total_ht: number;
  montant_commission: number;
  details: CommissionDetail[];
};

export type PaiementCommission = {
  id: string;
  code_representant: string;
  nom_representant: string;
  date_paiement: string;
  designation: string;
  montant_total: number;
  facture_ids: string[];
  nb_factures: number;
  created_at?: string;
};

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
  famillesArticles: {
    list: () => request<{id:string;code:string;libelle:string;taux_tva_defaut:number}[]>('/api/familles-articles'),
    create: (body:{code:string;libelle:string;taux_tva_defaut:number}) => request<any>('/api/familles-articles',{method:'POST',body:JSON.stringify(body)}),
    update: (id:string,body:{libelle?:string;taux_tva_defaut?:number}) => request<any>(`/api/familles-articles/${id}`,{method:'PUT',body:JSON.stringify(body)}),
    delete: (id:string) => request<void>(`/api/familles-articles/${id}`,{method:'DELETE'}),
  },
  famillesClients: {
    list: () => request<FamilleClient[]>('/api/familles-clients'),
    get: (id:string) => request<FamilleClient>(`/api/familles-clients/${id}`),
    create: (body:Partial<FamilleClient>) => request<FamilleClient>('/api/familles-clients',{method:'POST',body:JSON.stringify(body)}),
    update: (id:string,body:Partial<FamilleClient>) => request<FamilleClient>(`/api/familles-clients/${id}`,{method:'PUT',body:JSON.stringify(body)}),
    delete: (id:string) => request<void>(`/api/familles-clients/${id}`,{method:'DELETE'}),
  },
  typesTarif: {
    list: () => request<TypeTarif[]>('/api/types-tarif'),
    get: (code:string) => request<TypeTarif>(`/api/types-tarif/${encodeURIComponent(code)}`),
    create: (body:Partial<TypeTarif>) => request<TypeTarif>('/api/types-tarif',{method:'POST',body:JSON.stringify(body)}),
    update: (code:string,body:Partial<TypeTarif>) => request<TypeTarif>(`/api/types-tarif/${encodeURIComponent(code)}`,{method:'PUT',body:JSON.stringify(body)}),
    delete: (code:string) => request<void>(`/api/types-tarif/${encodeURIComponent(code)}`,{method:'DELETE'}),
    copier: (code:string,dest:string) => request<{nb_bornes_copiees:number}>(`/api/types-tarif/${encodeURIComponent(code)}/copier`,{method:'POST',body:JSON.stringify({code_destination:dest})}),
    maj: (body:{code_tarif:string;code_article?:string;mode:string;taux?:number;valeur?:number;nouveau_montant?:number}) => request<{nb_articles_maj:number}>('/api/types-tarif/maj',{method:'POST',body:JSON.stringify(body)}),
  },
  lots: {
    list: (params: {
      type_lot?: string;
      statut?: string;
      code_variete?: string;
      code_fournisseur?: string;
      annee_recolte?: number;
      exclure_epuises?: boolean;
      q?: string;
      skip?: number;
      limit?: number;
    } = {}) => {
      const qs = new URLSearchParams();
      if (params.type_lot) qs.set('type_lot', params.type_lot);
      if (params.statut) qs.set('statut', params.statut);
      if (params.code_variete) qs.set('code_variete', params.code_variete);
      if (params.code_fournisseur) qs.set('code_fournisseur', params.code_fournisseur);
      if (params.annee_recolte !== undefined) qs.set('annee_recolte', String(params.annee_recolte));
      if (params.exclure_epuises) qs.set('exclure_epuises', 'true');
      if (params.q) qs.set('q', params.q);
      if (params.skip !== undefined) qs.set('skip', String(params.skip));
      if (params.limit !== undefined) qs.set('limit', String(params.limit));
      return request<LotListResponse>(`/api/lots?${qs}`);
    },
    stats: () => request<Record<string, unknown>>('/api/lots/stats'),
    get: (code_lot: string) => request<Lot>(`/api/lots/${encodeURIComponent(code_lot)}`),
    create: (body: Partial<Lot>) =>
      request<Lot>('/api/lots', { method: 'POST', body: JSON.stringify(body) }),
    update: (code_lot: string, body: Partial<Lot>) =>
      request<Lot>(`/api/lots/${encodeURIComponent(code_lot)}`, { method: 'PATCH', body: JSON.stringify(body) }),
    delete: (code_lot: string) =>
      request<void>(`/api/lots/${encodeURIComponent(code_lot)}`, { method: 'DELETE' }),
    ventes: (code_lot: string) =>
      request<VenteLot[]>(`/api/lots/${encodeURIComponent(code_lot)}/ventes`),
  },

  // ─── Représentants — Phase 10 ────────────────────────────────────────────
  representants: {
    list: (q = '') => request<Representant[]>(`/api/representants${q ? `?q=${encodeURIComponent(q)}` : ''}`),
    get: (code: string) => request<Representant>(`/api/representants/${encodeURIComponent(code)}`),
    create: (body: Partial<Representant>) =>
      request<Representant>('/api/representants', { method: 'POST', body: JSON.stringify(body) }),
    update: (code: string, body: Partial<Representant>) =>
      request<Representant>(`/api/representants/${encodeURIComponent(code)}`, { method: 'PUT', body: JSON.stringify(body) }),
    delete: (code: string) =>
      request<void>(`/api/representants/${encodeURIComponent(code)}`, { method: 'DELETE' }),
  },

  // ─── Tables de commission — Phase 10 ─────────────────────────────────────
  tablesCommission: {
    list: (q = '') => request<TableCommission[]>(`/api/tables-commission${q ? `?q=${encodeURIComponent(q)}` : ''}`),
    get: (code: string) => request<TableCommission>(`/api/tables-commission/${encodeURIComponent(code)}`),
    create: (body: Partial<TableCommission>) =>
      request<TableCommission>('/api/tables-commission', { method: 'POST', body: JSON.stringify(body) }),
    update: (code: string, body: Partial<TableCommission>) =>
      request<TableCommission>(`/api/tables-commission/${encodeURIComponent(code)}`, { method: 'PUT', body: JSON.stringify(body) }),
    delete: (code: string) =>
      request<void>(`/api/tables-commission/${encodeURIComponent(code)}`, { method: 'DELETE' }),
  },

  // ─── Grand Livre — Phase 11 ───────────────────────────────────────────────
  grandLivre: {
    get: (params: { client_id?: string; date_debut?: string; date_fin?: string }) => {
      const qs = new URLSearchParams();
      if (params.client_id)  qs.set('client_id',  params.client_id);
      if (params.date_debut) qs.set('date_debut', params.date_debut);
      if (params.date_fin)   qs.set('date_fin',   params.date_fin);
      return request<Record<string, unknown>>(`/api/grand-livre?${qs}`);
    },
  },

  // ─── Remises en banque — Phase 11 ────────────────────────────────────────
  remisesBanque: {
    list: (params: { mode_paiement?: string; date_debut?: string; date_fin?: string } = {}) => {
      const qs = new URLSearchParams();
      if (params.mode_paiement) qs.set('mode_paiement', params.mode_paiement);
      if (params.date_debut)    qs.set('date_debut',    params.date_debut);
      if (params.date_fin)      qs.set('date_fin',      params.date_fin);
      return request<{ total: number; items: Record<string, unknown>[] }>(`/api/remises-banque?${qs}`);
    },
    disponibles: (params: { mode_paiement?: string; date_debut?: string; date_fin?: string } = {}) => {
      const qs = new URLSearchParams();
      if (params.mode_paiement) qs.set('mode_paiement', params.mode_paiement);
      if (params.date_debut)    qs.set('date_debut',    params.date_debut);
      if (params.date_fin)      qs.set('date_fin',      params.date_fin);
      return request<Record<string, unknown>[]>(`/api/remises-banque/disponibles?${qs}`);
    },
    get: (id: string) => request<Record<string, unknown>>(`/api/remises-banque/${id}`),
    create: (body: {
      banque: string; mode_paiement: string; date_remise: string;
      libelle?: string; encaissement_ids: string[];
    }) => request<Record<string, unknown>>('/api/remises-banque', { method: 'POST', body: JSON.stringify(body) }),
    delete: (id: string) => request<void>(`/api/remises-banque/${id}`, { method: 'DELETE' }),
  },

  // ─── Export Comptable — Phase 12 ─────────────────────────────────────────
  exportCompta: {
    preview: (params: {
      type_export?: string;
      date_debut?: string;
      date_fin?: string;
      deja_transfere?: boolean;
    }) => {
      const qs = new URLSearchParams();
      if (params.type_export)    qs.set('type_export',    params.type_export);
      if (params.date_debut)     qs.set('date_debut',     params.date_debut);
      if (params.date_fin)       qs.set('date_fin',       params.date_fin);
      if (params.deja_transfere) qs.set('deja_transfere', 'true');
      return request<Record<string, unknown>>(`/api/export-compta/preview?${qs}`);
    },
    controleTva: (params: { date_debut?: string; date_fin?: string }) => {
      const qs = new URLSearchParams();
      if (params.date_debut) qs.set('date_debut', params.date_debut);
      if (params.date_fin)   qs.set('date_fin',   params.date_fin);
      return request<Record<string, unknown>>(`/api/export-compta/controle-tva?${qs}`);
    },
    transfert: (body: {
      date_debut: string;
      date_fin: string;
      type_export?: string;
      deja_transfere?: boolean;
    }) => request<Record<string, unknown>>('/api/export-compta/transfert', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
    list: (params: { skip?: number; limit?: number } = {}) => {
      const qs = new URLSearchParams();
      if (params.skip  !== undefined) qs.set('skip',  String(params.skip));
      if (params.limit !== undefined) qs.set('limit', String(params.limit));
      return request<Record<string, unknown>>(`/api/export-compta?${qs}`);
    },
    get: (id: string) => request<Record<string, unknown>>(`/api/export-compta/${id}`),
    downloadUrl: (id: string) => `/api/export-compta/${id}/download`,
  },

  // ─── Commissions — Phase 10 ───────────────────────────────────────────────
  commissions: {
    calculer: (params: { code_representant?: string; date_debut?: string; date_fin?: string }) => {
      const qs = new URLSearchParams();
      if (params.code_representant) qs.set('code_representant', params.code_representant);
      if (params.date_debut)        qs.set('date_debut', params.date_debut);
      if (params.date_fin)          qs.set('date_fin', params.date_fin);
      return request<CommissionCalculee[]>(`/api/commissions/calculer?${qs}`);
    },
    listPaiements: (code_representant = '') =>
      request<{ total: number; items: PaiementCommission[] }>(
        `/api/commissions${code_representant ? `?code_representant=${encodeURIComponent(code_representant)}` : ''}`
      ),
    creerPaiement: (body: {
      code_representant: string;
      nom_representant?: string;
      date_paiement: string;
      designation?: string;
      facture_ids: string[];
    }) => request<PaiementCommission>('/api/commissions', { method: 'POST', body: JSON.stringify(body) }),
    getPaiement: (id: string) => request<PaiementCommission>(`/api/commissions/${id}`),
    supprimerPaiement: (id: string) => request<void>(`/api/commissions/${id}`, { method: 'DELETE' }),
  },
};
