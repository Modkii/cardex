/**
 * A corrente de tinta da borda do nível (spec, 12.4): em vez da corrente do
 * portfólio, que desce pela página, as gotas caem em volta do meio da caixa.
 * Umas caem perto do centro e outras numa roda; a principal cai por último,
 * bem no meio, e empurra a tinta de todas para fora, em faixas em volta da
 * foto de perfil. O miolo limpo da principal fica atrás da foto. Os números
 * são em px do portfólio, como os da corrente de `chain.ts`; foram escolhidos
 * olhando a chapa desenhada, para o anel ficar cheio de tinta.
 */
import { HERO_SCALE, type InkChain } from './chain';

/** As gotas perto do centro: quantas, o tamanho e até onde se afastam dele. */
export const RING_CENTER = { count: 3, scale: 0.9, jitter: 12 } as const;
/** As gotas da roda: quantas, o tamanho e a distância do centro. */
export const RING_AROUND = { count: 6, scale: 0.9, radius: 330 } as const;
/** Intervalo entre uma gota e a próxima, em segundos (o da corrente do portfólio). */
const STEP = 0.25;

export function ringChain({ width, height }: { width: number; height: number }): InkChain | null {
  if (width <= 0 || height <= 0) return null;
  const cx = width / 2;
  const cy = height / 2;
  const settled: InkChain['settled'] = [];
  for (let i = 0; i < RING_CENTER.count; i++) {
    // Afastadas um pouco do centro, cada uma para um lado (passo de 2,4 rad, perto do ângulo de ouro).
    settled.push({ x: cx + Math.sin(i * 2.4) * RING_CENTER.jitter, y: cy + Math.cos(i * 2.4) * RING_CENTER.jitter, scale: RING_CENTER.scale, delay: 0 });
  }
  for (let i = 0; i < RING_AROUND.count; i++) {
    const angle = (i / RING_AROUND.count) * 2 * Math.PI;
    settled.push({ x: cx + Math.cos(angle) * RING_AROUND.radius, y: cy + Math.sin(angle) * RING_AROUND.radius, scale: RING_AROUND.scale, delay: 0 });
  }
  settled.forEach((drop, i) => {
    drop.delay = i * STEP;
  });
  return { settled, hero: { x: cx, y: cy, scale: HERO_SCALE, delay: 0 } };
}
