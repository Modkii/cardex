/**
 * Nível e XP (spec, seção 12). Cada versão capturada dá XP pela raridade, uma
 * vez só; o XP dá o nível; o nível e os carros de cada raridade dão a borda de
 * tinta em volta da foto de perfil. Tudo sai das capturas: nada fica guardado.
 */
import { getGenerationRef } from '../catalog/catalog';
import type { Catalog, Rarity } from '../domain/types';

export type RarityCounts = Record<Rarity, number>;

/** Cada raridade vale o dobro da anterior. */
export const XP_BY_RARITY: Record<Rarity, number> = {
  comum: 10,
  raro: 20,
  epico: 40,
  lendario: 80,
  exotico: 160,
  mitico: 320,
};

export interface BorderRule {
  rarity: Rarity;
  /** Primeiro nível da faixa da borda. */
  minLevel: number;
  /** Versões diferentes daquela raridade (só a raridade exata conta). */
  cars: number;
}

/** Da Comum à Mítica. A Comum não pede carro: quem acabou de criar a conta já tem borda. */
export const BORDERS: readonly BorderRule[] = [
  { rarity: 'comum', minLevel: 0, cars: 0 },
  { rarity: 'raro', minLevel: 11, cars: 5 },
  { rarity: 'epico', minLevel: 21, cars: 4 },
  { rarity: 'lendario', minLevel: 31, cars: 3 },
  { rarity: 'exotico', minLevel: 41, cars: 2 },
  { rarity: 'mitico', minLevel: 51, cars: 1 },
];

/**
 * XP acumulado para chegar ao nível: 2 × nível² + 20 × nível. O termo de 20
 * deixa o começo mais lento (o Gabriel pediu a subida mais difícil, spec 12.2,
 * item 7) e pesa pouco no fim: uns 373 carros de rua até o 51.
 */
export function xpForLevel(level: number): number {
  return 2 * level * level + 20 * level;
}

/** O maior nível cujo XP acumulado cabe em `xp`. Começa em 0 e não tem máximo. */
export function levelForXp(xp: number): number {
  if (xp <= 0) return 0;
  // A raiz em ponto flutuante pode errar por um nos limites: confere com a conta exata.
  // 2n² + 20n = xp ⇒ n = (√(400 + 8·xp) − 20) / 4.
  let level = Math.max(0, Math.floor((Math.sqrt(400 + 8 * xp) - 20) / 4));
  while (xpForLevel(level + 1) <= xp) level += 1;
  while (level > 0 && xpForLevel(level) > xp) level -= 1;
  return level;
}

function emptyCounts(): RarityCounts {
  return { comum: 0, raro: 0, epico: 0, lendario: 0, exotico: 0, mitico: 0 };
}

/** Quantas versões capturadas há de cada raridade. ID que não é versão do catálogo não entra. */
export function rarityCounts(catalog: Catalog, captured: ReadonlySet<string>): RarityCounts {
  const counts = emptyCounts();
  for (const id of captured) {
    const ref = getGenerationRef(catalog, id);
    if (ref) counts[ref.generation.rarity] += 1;
  }
  return counts;
}

export function totalXp(counts: RarityCounts): number {
  let xp = 0;
  for (const rarity of Object.keys(counts) as Rarity[]) xp += counts[rarity] * XP_BY_RARITY[rarity];
  return xp;
}

function meets(rule: BorderRule, level: number, counts: RarityCounts): boolean {
  return level >= rule.minLevel && counts[rule.rarity] >= rule.cars;
}

/** A borda mais alta com as duas condições: a faixa do nível e os carros daquela raridade. */
export function borderFor(level: number, counts: RarityCounts): Rarity {
  for (let i = BORDERS.length - 1; i > 0; i--) {
    const rule = BORDERS[i]!;
    if (meets(rule, level, counts)) return rule.rarity;
  }
  return 'comum';
}

export interface BorderGoal {
  rarity: Rarity;
  minLevel: number;
  levelReached: boolean;
  have: number;
  need: number;
}

/**
 * O que falta para as bordas acima da atual: cada uma cuja faixa o nível já
 * alcançou (faltam carros) e a próxima pela faixa. Na Mítica, nada.
 */
export function borderGoals(level: number, counts: RarityCounts): BorderGoal[] {
  const current = BORDERS.findIndex((rule) => rule.rarity === borderFor(level, counts));
  const goals: BorderGoal[] = [];
  for (const rule of BORDERS.slice(current + 1)) {
    const levelReached = level >= rule.minLevel;
    goals.push({ rarity: rule.rarity, minLevel: rule.minLevel, levelReached, have: counts[rule.rarity], need: rule.cars });
    if (!levelReached) break;
  }
  return goals;
}

export interface LevelSummary {
  xp: number;
  level: number;
  /** XP acumulado no começo do nível atual. */
  levelStartXp: number;
  /** XP acumulado para o próximo nível. */
  nextLevelXp: number;
  border: Rarity;
  goals: BorderGoal[];
}

function summarize(counts: RarityCounts): LevelSummary {
  const xp = totalXp(counts);
  const level = levelForXp(xp);
  return {
    xp,
    level,
    levelStartXp: xpForLevel(level),
    nextLevelXp: xpForLevel(level + 1),
    border: borderFor(level, counts),
    goals: borderGoals(level, counts),
  };
}

/** Nível, XP e borda das versões capturadas (os IDs de hoje, cada versão uma vez). */
export function levelSummary(catalog: Catalog, captured: ReadonlySet<string>): LevelSummary {
  return summarize(rarityCounts(catalog, captured));
}

export interface CaptureGain {
  /** A versão já estava na Cardex: não dá XP. */
  alreadyCaptured: boolean;
  xp: number;
  levelBefore: number;
  levelAfter: number;
  borderBefore: Rarity;
  borderAfter: Rarity;
}

/** O que uma captura nova da versão muda. `null` se o ID não é versão do catálogo. */
export function captureGain(catalog: Catalog, captured: ReadonlySet<string>, generationId: string): CaptureGain | null {
  const ref = getGenerationRef(catalog, generationId);
  if (!ref) return null;
  const before = rarityCounts(catalog, captured);
  const alreadyCaptured = captured.has(ref.generation.id);
  const after = { ...before };
  if (!alreadyCaptured) after[ref.generation.rarity] += 1;
  const a = summarize(before);
  const b = summarize(after);
  return {
    alreadyCaptured,
    xp: b.xp - a.xp,
    levelBefore: a.level,
    levelAfter: b.level,
    borderBefore: a.border,
    borderAfter: b.border,
  };
}
