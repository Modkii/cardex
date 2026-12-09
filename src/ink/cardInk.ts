/**
 * As regras da tinta em volta dos cards: qual chapa cada card usa, como ela
 * fica virada e quanto balança. A tinta em si é a do portfólio, já
 * marmorizada, uma composição por raridade (`scripts/ink/plateSpecs.ts`).
 */
import type { Rarity } from '../domain/types';

/**
 * Lado, em pontos de tela, das duas caixas para as quais as chapas dos cards
 * são feitas: o quadro da grade e o card aberto, num celular de 390 pontos.
 */
export const CARD_BOX = { quadro: 173, card: 358 } as const;
export type CardPlateKind = keyof typeof CARD_BOX;

/** O nome da chapa de uma raridade num dos dois tamanhos (ex.: `quadroComum`, `cardMitico`). */
export function cardPlateId(kind: CardPlateKind, rarity: Rarity): string {
  return `${kind}${rarity.charAt(0).toUpperCase()}${rarity.slice(1)}`;
}

/** Qual das duas chapas serve a uma caixa: a que precisa esticar ou encolher menos. */
export function cardPlateKind(size: number): CardPlateKind {
  return size * size < CARD_BOX.quadro * CARD_BOX.card ? 'quadro' : 'card';
}

/**
 * O balanço da tinta de um card, em pontos de tela: a amplitude é uma fração
 * da meia diagonal dele, maior nas raridades altas. O ruído varia a cada 120
 * pontos no quadro da grade e cresce junto com o card, para o card aberto
 * balançar como o quadro ampliado, sem esticar os pontos. É mais vivo que o
 * da página do portfólio, porque o card é pequeno.
 */
export function cardSway(intensity: number, width: number, height: number): { amplitude: number; scale: number } {
  const radius = Math.hypot(width, height) / 2;
  return { amplitude: (0.015 + 0.02 * intensity) * radius, scale: 1 / Math.max(120, radius) };
}

/** Quanto o tempo do balanço avança por segundo: 0,2 (Comum) a 1 (Mítico). */
export function inkSpeed(intensity: number): number {
  return 0.2 + intensity * 0.8;
}

export interface InkOrientation {
  /** Giros de 90° no sentido horário: 0 a 3. */
  quarters: number;
  mirrored: boolean;
}

/**
 * Como a chapa da raridade fica virada num card. A composição é uma só por
 * raridade; virada de oito jeitos, dois cards vizinhos quase nunca mostram o
 * mesmo desenho. Fora de uma caixa quadrada o giro de 90° não cabe.
 */
export function inkOrientation(seed: number, square: boolean): InkOrientation {
  const n = Math.abs(Math.trunc(seed));
  return { quarters: square ? n % 4 : (n % 2) * 2, mirrored: Math.floor(n / 4) % 2 === 1 };
}

/** Em que momento do balanço cada card começa, para os da mesma raridade não se mexerem juntos. */
export function inkPhase(seed: number): number {
  return (Math.abs(Math.trunc(seed)) % 500) * 0.21;
}
