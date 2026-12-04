import type { Specs } from './types';

export interface SpecLine {
  label: string;
  value: string;
}

const number = (n: number): string => n.toLocaleString('pt-BR');

/** Ficha técnica em pt-BR, só com os campos presentes. */
export function formatSpecs(specs: Specs): SpecLine[] {
  const lines: SpecLine[] = [];
  if (specs.hp !== undefined) lines.push({ label: 'Potência', value: `${number(specs.hp)} cv` });
  if (specs.zeroTo100 !== undefined) lines.push({ label: '0–100 km/h', value: `${number(specs.zeroTo100)} s` });
  if (specs.topSpeedKmh !== undefined) lines.push({ label: 'Velocidade máxima', value: `${number(specs.topSpeedKmh)} km/h` });
  if (specs.unitsProduced !== undefined) lines.push({ label: 'Unidades produzidas', value: number(specs.unitsProduced) });
  return lines;
}

/** ISO 8601 → dd/mm/aaaa no fuso do aparelho. */
export function formatDate(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

/** Seed estável (e diferente) por id, para a tinta de cada geração não ser idêntica. */
export function seedFromId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h >>> 0) % 100000;
}
