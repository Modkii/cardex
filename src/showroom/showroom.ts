import type { GenerationRef } from '../domain/types';

/**
 * A showroom da tela Cardex: 15 espaços onde o usuário expõe os cards que quiser
 * (spec, seção 11.2, item 18). Cada espaço guarda o ID de uma versão, ou null.
 * Um card fica em um espaço só.
 */
export const SHOWROOM_SIZE = 15;

export type ShowroomSlots = readonly (string | null)[];

export function emptyShowroom(): (string | null)[] {
  return Array.from({ length: SHOWROOM_SIZE }, () => null);
}

/** O que veio guardado (no aparelho ou no Supabase) vira 15 espaços; o que não serve vira espaço vazio. */
export function parseShowroom(raw: unknown): (string | null)[] {
  const slots = emptyShowroom();
  if (!Array.isArray(raw)) return slots;
  const seen = new Set<string>();
  raw.slice(0, SHOWROOM_SIZE).forEach((value: unknown, index) => {
    if (typeof value !== 'string' || value === '' || seen.has(value)) return;
    seen.add(value);
    slots[index] = value;
  });
  return slots;
}

/** Os espaços como aparecem: um card que o usuário não tem mais (ou que saiu do catálogo) deixa o espaço vazio. */
export function visibleShowroom(slots: ShowroomSlots, captured: ReadonlySet<string>): (string | null)[] {
  return slots.map((id) => (id !== null && captured.has(id) ? id : null));
}

function checkIndex(index: number): void {
  if (!Number.isInteger(index) || index < 0 || index >= SHOWROOM_SIZE) {
    throw new RangeError(`a showroom não tem o espaço ${index}`);
  }
}

/** Põe o card no espaço (trocando o que estava lá). Se ele já estava em outro espaço, muda de lugar. */
export function placeCard(slots: ShowroomSlots, index: number, generationId: string): (string | null)[] {
  checkIndex(index);
  const next = slots.map((id) => (id === generationId ? null : id));
  next[index] = generationId;
  return next;
}

export function removeCard(slots: ShowroomSlots, index: number): (string | null)[] {
  checkIndex(index);
  const next = [...slots];
  next[index] = null;
  return next;
}

/** Os cards que dá para pôr na showroom: os do usuário que ainda não estão nela, na ordem recebida. */
export function pickableCards(owned: readonly string[], slots: ShowroomSlots): string[] {
  const shown = new Set(slots.filter((id): id is string => id !== null));
  return owned.filter((id) => !shown.has(id));
}

/** Nome do card na showroom: marca, modelo e versão, sem repetir o modelo (nada de "Ferrari F40 F40"). */
export function cardName({ brand, model, generation }: GenerationRef): string {
  const modelName = model.name.trim();
  const version = generation.name.trim();
  const lower = version.toLowerCase();
  const repeats = lower === modelName.toLowerCase() || lower.startsWith(`${modelName.toLowerCase()} `);
  return repeats ? `${brand.name} ${version}` : `${brand.name} ${modelName} ${version}`;
}
