export type Rarity = 'comum' | 'raro' | 'epico' | 'lendario' | 'exotico' | 'mitico';

export interface Brand {
  id: string;
  name: string;
  country: string;
}

export interface Specs {
  hp?: number;
  zeroTo100?: number;
  topSpeedKmh?: number;
  unitsProduced?: number;
}

/** Uma entrada do catálogo. Desde a Fase 3, uma versão (ex.: 992 GT3). */
export interface Generation {
  id: string;
  name: string;
  years: string;
  rarity: Rarity;
  tags: string[];
  specs: Specs;
  fact?: string;
  /**
   * IDs de versões que foram juntadas nesta (ou que mudaram de marca para esta).
   * As capturas e a showroom com esses IDs passam a ser desta versão.
   */
  formerIds?: string[];
}

export interface CarModel {
  id: string;
  brandId: string;
  name: string;
  generations: Generation[];
}

export interface Collection {
  id: string;
  name: string;
  rule?: { tag: string };
  generationIds?: string[];
}

export interface Catalog {
  brands: Brand[];
  models: CarModel[];
  collections: Collection[];
}

/** Arquivo de uma marca em `src/catalog/data/brands/`. */
export interface BrandFile {
  brand: Brand;
  models: CarModel[];
}

/** Arquivo `src/catalog/data/collections.json`. */
export interface CollectionsFile {
  collections: Collection[];
}

export interface GenerationRef {
  generation: Generation;
  model: CarModel;
  brand: Brand;
}

export interface User {
  id: string;
  email: string;
  /** Como a pessoa quer ser chamada no app; sem nome, o app mostra o e-mail. */
  name?: string;
}

export interface Sighting {
  id: string;
  userId: string;
  /** Nulo quando o carro está fora do catálogo. */
  generationId: string | null;
  /** Nome digitado quando o carro está fora do catálogo. */
  customName: string | null;
  photoUri: string;
  takenAt: string;
  source: 'camera' | 'gallery';
  lat: number | null;
  lng: number | null;
  createdAt: string;
}

export type NewSighting = Omit<Sighting, 'id' | 'userId' | 'createdAt' | 'photoUri'> & {
  sourcePhotoUri: string;
};
