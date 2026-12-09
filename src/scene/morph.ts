/**
 * A troca entre dois veículos: cada ponto vai do lugar onde está até o lugar
 * dele na forma nova.
 *
 * Os dois veículos têm os mesmos pontos na mesma ordem (ver `orderForMorph` no
 * gerador), então o ponto i vai para o ponto i. O caminho é uma curva (Bézier
 * quadrática com um desvio suave, parecido entre pontos vizinhos, para o
 * conjunto escorrer como tinta em vez de andar em linha reta) e cada ponto sai
 * com um atraso proporcional à distância do toque.
 *
 * Tudo aqui roda na thread de UI, a cada quadro, para 5.000 pontos: as funções
 * escrevem em arrays já alocados e não criam objetos no laço.
 */

/** Pontos da cena em trios (ou pares), num array comum ou num Float32Array, como a cena guarda. */
export type DotArray = number[] | Float32Array;

/** Duração da troca, em segundos. */
export const MORPH_SECONDS = 1.6;

/** Fração da troca que cada ponto leva viajando; o resto é o atraso da saída. */
export const MORPH_SPAN = 0.66;

export function easeInOutCubic(t: number): number {
  'worklet';
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Prepara uma troca: para cada ponto, o ponto de controle da curva (`ctrl`,
 * pares x, y) e o atraso da saída (`delay`, de 0 a 1 − MORPH_SPAN).
 *
 * `from` e `to` são trios x, y, tamanho. `phases` são quatro ângulos sorteados
 * por toque, para o desvio não ser sempre o mesmo.
 */
export function planMorph(
  from: DotArray,
  to: DotArray,
  count: number,
  tapX: number,
  tapY: number,
  phases: readonly number[],
  ctrl: DotArray,
  delay: DotArray,
): void {
  'worklet';
  let far = 0;
  for (let i = 0; i < count; i++) {
    const d = Math.hypot(from[i * 3] - tapX, from[i * 3 + 1] - tapY);
    if (d > far) far = d;
  }
  const wait = 1 - MORPH_SPAN;
  for (let i = 0; i < count; i++) {
    const ax = from[i * 3];
    const ay = from[i * 3 + 1];
    const bx = to[i * 3];
    const by = to[i * 3 + 1];
    const fx = Math.sin(ay / 37 + phases[0]) + Math.sin((ax + ay) / 53 + phases[1]);
    const fy = Math.cos(ax / 41 + phases[2]) + Math.sin((ax - ay) / 47 + phases[3]);
    const amplitude = 10 + 0.35 * Math.hypot(bx - ax, by - ay);
    ctrl[i * 2] = (ax + bx) / 2 + fx * amplitude;
    ctrl[i * 2 + 1] = (ay + by) / 2 + fy * amplitude;
    delay[i] = far > 0 ? (Math.hypot(ax - tapX, ay - tapY) / far) * wait : 0;
  }
}

/** Posição e tamanho de cada ponto com a troca em `progress` (0 a 1), escritos em `out` (trios). */
export function morphStep(
  progress: number,
  from: DotArray,
  to: DotArray,
  ctrl: DotArray,
  delay: DotArray,
  count: number,
  out: DotArray,
): void {
  'worklet';
  for (let i = 0; i < count; i++) {
    let t = (progress - delay[i]) / MORPH_SPAN;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    // easeInOutCubic, escrito aqui para não chamar função 5.000 vezes por quadro.
    const k = 2 - 2 * t;
    const e = t < 0.5 ? 4 * t * t * t : 1 - (k * k * k) / 2;
    const u = 1 - e;
    const x = i * 3;
    const c = i * 2;
    out[x] = u * u * from[x] + 2 * u * e * ctrl[c] + e * e * to[x];
    out[x + 1] = u * u * from[x + 1] + 2 * u * e * ctrl[c + 1] + e * e * to[x + 1];
    out[x + 2] = from[x + 2] + (to[x + 2] - from[x + 2]) * e;
  }
}

function smoothstep(a: number, b: number, x: number): number {
  'worklet';
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Opacidade das silhuetas (a do veículo que sai e a do que chega) ao longo da
 * troca: a antiga some cedo e a nova só fecha quando os pontos já chegaram,
 * para a tinta do chão aparecer por trás enquanto o carro está desfeito.
 */
export function silhouetteOpacity(progress: number): { previous: number; current: number } {
  'worklet';
  return { previous: 1 - smoothstep(0.1, 0.55, progress), current: smoothstep(0.45, 0.9, progress) };
}
