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

export interface Generation {
  id: string;
  name: string;
  years: string;
  rarity: Rarity;
  tags: string[];
  specs: Specs;
  fact?: string;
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

export interface GenerationRef {
  generation: Generation;
  model: CarModel;
  brand: Brand;
}

export interface User {
  id: string;
  email: string;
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
