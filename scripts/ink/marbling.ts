/**
 * A simulação de tinta do portfólio (`src/ink/engine.ts` e `shaders.ts` de
 * lá), sem a parte de GPU: cada ponto é uma partícula, cada gota empurra as
 * que já estavam (quem está a d do centro vai para raiz(d² + r²)) e um fluxo
 * sem divergência, feito do rotacional de simplex noise, marmoriza os anéis
 * em faixas e filamentos. Como lá, o fluxo só existe logo depois de um gesto
 * e assenta em segundos, então a forma fica.
 *
 * No portfólio isto roda no navegador, ao vivo, com transform feedback do
 * WebGL2. O Skia do Expo Go não tem isso, então aqui a mesma conta roda no
 * Node, uma vez, para gerar as chapas que o app desenha (`npm run ink:build`).
 * Os números são os do portfólio.
 */
import { INK_FRACTION, easeOut, mulberry32 } from '../../src/ink/inkDots';

import { snoise3 } from './noise';

// Guardadas no módulo: no Jest, buscar `Math` no global a cada chamada deixa a simulação muito mais lenta.
const { sqrt, max, min, floor, round, exp, cos, sin, PI } = Math;

/** Raio, em px, que um anel teria como gota isolada (`DEFAULT_PARAMS.bandWidth`). */
export const BAND_WIDTH = 140;
/** Segundos que uma gota leva para abrir (1 + 0,45 por anel, com 1 anel). */
export const DROP_SECONDS = 1.45;
/** O fluxo que marmoriza decai com esta constante (s) depois de cada gesto. */
export const SETTLE_TAU = 6;
/** O tempo do ruído avança isto por segundo. */
const NOISE_SPEED = 0.05;
/** Fluxo: uma escala grande e alongada na horizontal (faixas) e uma pequena (ondulação). */
const FLOW_LARGE = 18;
const LARGE_SCALE = 1 / 760;
const LARGE_STRETCH = 0.45;
const FLOW_SMALL = 2.5;
const SMALL_SCALE = 1 / 240;
/** Abaixo disto o fluxo não move ninguém de forma visível, e a conta é pulada. */
const STILL = 0.003;
/** Halo: 8% da tinta do anel cai logo fora da borda. */
const HALO_FRACTION = 0.08;
/** Subdivisões do disco novo de cada passo, para o perfil do anel ficar liso. */
const SPAWN_SUBSTEPS = 4;
const CDF_SAMPLES = 1024;

/** Raio total de uma gota de escala `scale`: cobre a faixa de tinta e a água do centro. */
export function dropRadius(scale: number): number {
  return (BAND_WIDTH * scale) / sqrt(INK_FRACTION);
}

/**
 * Fração acumulada da tinta de uma gota até o raio final x (0 a 1), em
 * `CDF_SAMPLES + 1` amostras. Em área (a = x²), a água fica no começo (o
 * centro abre limpo) e a faixa tem miolo cheio e borda curta: 1 − (2t − 1)^6.
 */
export function ringCdf(): Float64Array {
  const table = new Float64Array(CDF_SAMPLES + 1);
  const water = 1 - INK_FRACTION;
  let acc = 0;
  for (let i = 1; i <= CDF_SAMPLES; i++) {
    const x = i / CDF_SAMPLES;
    // Só um anel por gota, como no portfólio: a área inteira é um par água/tinta.
    const u = min(x * x, 1);
    const t = u < water ? 0 : (u - water) / INK_FRACTION;
    const rho = t > 0 ? 1 - (2 * t - 1) ** 6 : 0;
    acc += rho * x;
    table[i] = acc;
  }
  for (let i = 1; i <= CDF_SAMPLES; i++) table[i] = (table[i] ?? 0) / acc;
  return table;
}

function lookup(table: Float64Array, x: number): number {
  const f = min(1, max(0, x)) * CDF_SAMPLES;
  const i = min(floor(f), CDF_SAMPLES - 1);
  const a = table[i] ?? 0;
  return a + ((table[i + 1] ?? a) - a) * (f - i);
}

const RING_CDF = ringCdf();

/**
 * Velocidade da água em (x, y), em px/s, para `amount` de fluxo (0 a 1):
 * rotacional de um campo de ruído, em duas escalas. Por não ter divergência,
 * a densidade dos pontos não muda com o movimento: as faixas só esticam.
 */
export function flowVelocity(x: number, y: number, noiseTime: number, amount: number, out: { x: number; y: number }): void {
  if (amount === 0) {
    out.x = 0;
    out.y = 0;
    return;
  }
  // Escala grande, com o domínio mais curto em x: as estruturas alongam na horizontal.
  const e1 = 0.002;
  const sx = LARGE_SCALE * LARGE_STRETCH;
  const sy = LARGE_SCALE;
  let qx = x * sx;
  let qy = y * sy;
  let nx = snoise3(qx + e1, qy, noiseTime) - snoise3(qx - e1, qy, noiseTime);
  let ny = snoise3(qx, qy + e1, noiseTime) - snoise3(qx, qy - e1, noiseTime);
  const large = (FLOW_LARGE * amount) / (2 * e1 * sy);
  let vx = large * ny * sy;
  let vy = -large * nx * sx;

  const e2 = 0.004;
  const t2 = noiseTime * 1.7 + 5;
  qx = (x + 1300) * SMALL_SCALE;
  qy = (y + 1300) * SMALL_SCALE;
  nx = snoise3(qx + e2, qy, t2) - snoise3(qx - e2, qy, t2);
  ny = snoise3(qx, qy + e2, t2) - snoise3(qx, qy - e2, t2);
  const small = (FLOW_SMALL * amount) / (2 * e2);
  vx += small * ny;
  vy -= small * nx;

  out.x = vx;
  out.y = vy;
}

interface Drop {
  cx: number;
  cy: number;
  /** Raio total, em px. */
  radius: number;
  /** Partículas do anel. */
  ink: number;
  /** Qual gota é, na ordem em que foram pedidas. */
  group: number;
  start: number;
  r2Prev: number;
  remainder: number;
  done: boolean;
}

export interface MarblingOptions {
  /** Pontos por 10 × 10 px no miolo da faixa (36 no portfólio). */
  density: number;
  seed: number;
  /** 1 é o portfólio; 0 desliga o fluxo (as gotas ainda abrem e empurram). */
  speed?: number;
}

export class Marbling {
  /** Posições das partículas, em px. Só as primeiras `count` valem. */
  x = new Float64Array(4096);
  y = new Float64Array(4096);
  /** De qual gota cada partícula veio (0 é a primeira pedida). No Mítico, cada gota tem uma cor. */
  group = new Uint8Array(4096);
  count = 0;
  time = 0;

  private noiseTime = 0;
  private lastDisturb = 0;
  private drops: Drop[] = [];
  private sequences = 0;
  private readonly perPx: number;
  private readonly speed: number;
  private readonly rand: () => number;
  private readonly velocity = { x: 0, y: 0 };

  constructor({ density, seed, speed = 1 }: MarblingOptions) {
    this.perPx = density / 100;
    this.speed = speed;
    this.rand = mulberry32(seed);
  }

  /** Quanto do fluxo do portfólio está agindo agora (1 logo depois de um gesto, 0 com a água parada). */
  get flow(): number {
    return this.speed * exp(-max(0, this.time - this.lastDisturb) / SETTLE_TAU);
  }

  /** Uma gota de tinta em (x, y): um anel que abre do centro, em `DROP_SECONDS`, depois de `delay`. */
  sequence(x: number, y: number, scale = 1, delay = 0): void {
    const band = BAND_WIDTH * scale;
    // A média do perfil 1 − (2t − 1)^6 sobre a faixa é 6/7: assim o miolo fica com a densidade pedida.
    const ink = round(PI * band * band * this.perPx * (6 / 7));
    this.lastDisturb = max(this.lastDisturb, this.time + delay);
    const group = this.sequences++;
    this.drops.push({ cx: x, cy: y, radius: dropRadius(scale), ink, group, start: this.time + delay, r2Prev: 0, remainder: 0, done: false });
  }

  /** Um gesto na água (no portfólio: um sopro forte, uma rolagem): acorda o fluxo, que assenta de novo. */
  wake(): void {
    this.lastDisturb = this.time;
  }

  run(seconds: number, dt = 1 / 30): void {
    const steps = round(seconds / dt);
    for (let i = 0; i < steps; i++) this.step(dt);
  }

  step(dt: number): void {
    this.time += dt;
    this.noiseTime += dt * NOISE_SPEED * this.speed;
    // Quem nasce neste passo não é empurrado nem levado pelo fluxo: só a partir do próximo.
    const alive = this.count;
    const pushes = this.advanceDrops();
    const amount = this.flow;
    const flowing = amount > STILL;
    const v = this.velocity;
    const { x, y, noiseTime } = this;

    for (let i = 0; i < alive; i++) {
      let px = x[i] ?? 0;
      let py = y[i] ?? 0;
      for (let k = 0; k < pushes.length; k += 3) {
        const cx = pushes[k] ?? 0;
        const cy = pushes[k + 1] ?? 0;
        const qx = px - cx;
        const qy = py - cy;
        const d2 = max(qx * qx + qy * qy, 1e-4);
        const f = sqrt(1 + (pushes[k + 2] ?? 0) / d2);
        px = cx + qx * f;
        py = cy + qy * f;
      }
      if (flowing) {
        flowVelocity(px, py, noiseTime, amount, v);
        px += v.x * dt;
        py += v.y * dt;
      }
      x[i] = px;
      y[i] = py;
    }
  }

  /** Abre mais um pouco cada gota ativa: devolve os empurrões (cx, cy, aumento de r²) e deposita a tinta nova. */
  private advanceDrops(): number[] {
    const pushes: number[] = [];
    for (const drop of this.drops) {
      if (this.time < drop.start) continue;
      const tau = min((this.time - drop.start) / DROP_SECONDS, 1);
      const r = drop.radius * easeOut(tau);
      const r2 = r * r;
      const dr2 = r2 - drop.r2Prev;
      const R2 = drop.radius * drop.radius;
      if (dr2 > 1e-6) {
        pushes.push(drop.cx, drop.cy, dr2);
        // Quem nasce a ρ do centro neste passo termina no raio final x·R, com x²R² = ρ² + R² − r².
        // Quem nasce primeiro termina na borda de fora; quem nasce por último, no centro.
        const lo = sqrt(max(R2 - r2, 0)) / drop.radius;
        const hi = sqrt(max(R2 - drop.r2Prev, 0)) / drop.radius;
        const toRho = (x: number) => sqrt(max(x * x * R2 - R2 + r2, 0));
        for (let s = 0; s < SPAWN_SUBSTEPS; s++) {
          const x0 = lo + ((hi - lo) * s) / SPAWN_SUBSTEPS;
          const x1 = lo + ((hi - lo) * (s + 1)) / SPAWN_SUBSTEPS;
          const want = drop.ink * (lookup(RING_CDF, x1) - lookup(RING_CDF, x0)) + drop.remainder;
          const count = floor(want);
          drop.remainder = want - count;
          this.spawn(count, drop.cx, drop.cy, toRho(x0), toRho(x1), 1, drop.group);
        }
        if (drop.r2Prev === 0) {
          this.spawn(round(drop.ink * HALO_FRACTION), drop.cx, drop.cy, sqrt(dr2), sqrt(dr2 + 0.32 * R2), 3, drop.group);
        }
        drop.r2Prev = r2;
      }
      if (tau >= 1 && drop.r2Prev >= R2 - 1e-3) {
        drop.done = true;
        this.splatter(drop);
      }
    }
    if (this.drops.some((d) => d.done)) this.drops = this.drops.filter((d) => !d.done);
    return pushes;
  }

  /** Respingos soltos ao redor de uma gota que acabou de abrir. */
  private splatter(drop: Drop): void {
    const blobs = 3 + floor(this.rand() * 4);
    for (let i = 0; i < blobs; i++) {
      const angle = this.rand() * PI * 2;
      const dist = drop.radius * (1.2 + this.rand() * 1.1);
      const r = this.rand();
      const size = 1 + 7 * r * r;
      const count = max(2, round(PI * size * size * this.perPx * 1.4));
      this.spawn(count, drop.cx + cos(angle) * dist, drop.cy + sin(angle) * dist, 0, size, 1, drop.group);
    }
  }

  /** `n` partículas entre os raios `rIn` e `rOut`; `shape` 1 espalha por igual na área, 3 concentra perto de `rIn`. */
  private spawn(n: number, cx: number, cy: number, rIn: number, rOut: number, shape: number, group: number): void {
    if (n <= 0) return;
    this.reserve(this.count + n);
    for (let i = 0; i < n; i++) {
      const u = this.rand() ** shape;
      const r = sqrt(rIn * rIn + (rOut * rOut - rIn * rIn) * u);
      const angle = this.rand() * PI * 2;
      this.x[this.count] = cx + cos(angle) * r;
      this.y[this.count] = cy + sin(angle) * r;
      this.group[this.count] = group;
      this.count++;
    }
  }

  private reserve(size: number): void {
    if (size <= this.x.length) return;
    let capacity = this.x.length;
    while (capacity < size) capacity *= 2;
    const x = new Float64Array(capacity);
    const y = new Float64Array(capacity);
    const group = new Uint8Array(capacity);
    x.set(this.x);
    y.set(this.y);
    group.set(this.group);
    this.x = x;
    this.y = y;
    this.group = group;
  }
}
