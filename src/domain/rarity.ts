import type { Rarity } from './types';

/** Da mais comum para a mais rara. */
export const RARITY_ORDER: Rarity[] = ['comum', 'raro', 'epico', 'lendario', 'exotico', 'mitico'];

export interface RarityMeta {
  id: Rarity;
  label: string;
  /** Cores da tinta. Só o Mítico tem mais de uma. */
  colors: string[];
  /** 0–1: define densidade e velocidade da tinta. */
  intensity: number;
}

const META: Record<Rarity, RarityMeta> = {
  comum: { id: 'comum', label: 'Comum', colors: ['#8C8C8C'], intensity: 0.15 },
  raro: { id: 'raro', label: 'Raro', colors: ['#3D7BFF'], intensity: 0.3 },
  epico: { id: 'epico', label: 'Épico', colors: ['#9B5CFF'], intensity: 0.5 },
  lendario: { id: 'lendario', label: 'Lendário', colors: ['#E8B23A'], intensity: 0.7 },
  exotico: { id: 'exotico', label: 'Exótico', colors: ['#D7263D'], intensity: 0.85 },
  mitico: {
    id: 'mitico',
    label: 'Mítico',
    colors: ['#3D7BFF', '#9B5CFF', '#E8B23A', '#D7263D'],
    intensity: 1,
  },
};

export function rarityMeta(rarity: Rarity): RarityMeta {
  return META[rarity];
}

/** Negativo se `a` é mais comum que `b`, positivo se é mais rara, zero se iguais. */
export function compareRarity(a: Rarity, b: Rarity): number {
  return RARITY_ORDER.indexOf(a) - RARITY_ORDER.indexOf(b);
}
