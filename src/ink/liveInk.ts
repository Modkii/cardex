/**
 * A tinta do portfólio rodando ao vivo no app: a mesma simulação que gera as
 * chapas (`scripts/ink/marbling.ts`), agora quadro a quadro. Uma gota abre do
 * centro em 1,45 s, empurra a tinta que já estava (quem está a d do centro vai
 * para raiz(d² + r²)) e acorda o fluxo, que marmoriza tudo e assenta em cerca
 * de meio minuto. Rolar a página também mexe na água, de leve, como lá.
 * Assentada, a água fica parada, só com o balanço do shader.
 *
 * No portfólio isso roda na GPU, com transform feedback do WebGL2, que o Skia
 * do Expo Go não tem. Aqui roda em JavaScript, com duas economias que não
 * mudam o desenho:
 * - o fluxo é calculado numa grade e interpolado para cada ponto de tinta (ele
 *   varia em centenas de pontos de tela). A grade é refeita aos poucos, uma
 *   para cada meio segundo, e o fluxo de cada quadro sai da mistura das duas
 *   mais próximas no tempo;
 * - a água guarda um número fixo de pontos. Quando enche, sai primeiro a tinta
 *   que as gotas empurraram para fora da tela (ela não volta mais) e depois a
 *   mais antiga, como no pool de partículas de lá.
 *
 * As posições ficam em pontos de tela; `scale` diz quantos pontos de tela vale
 * cada px do portfólio, como nas chapas.
 */
import { easeOut, mulberry32 } from './inkDots';
import {
  BAND_WIDTH,
  DROP_SECONDS,
  HALO_FRACTION,
  NOISE_SPEED,
  RING_CDF,
  SETTLE_TAU,
  SPAWN_SUBSTEPS,
  STILL,
  dropRadius,
  flowVelocity,
  lookup,
} from './water';

const { sqrt, max, min, floor, round, ceil, exp, abs, cos, sin, PI } = Math;

/** Do portfólio: a gota principal cai isto depois de a página aparecer. */
export const HERO_DELAY = 0.4;
/** A água guarda pelo menos isto: cabe a maior gota numa tela larga sem ela apagar a si mesma. */
export const MIN_POOL = 12_000;
/** Do portfólio: 36 pontos de tinta por 10 × 10 px no miolo da faixa. */
export const PORTFOLIO_DENSITY = 36;
/** Lado de cada célula da grade do fluxo, em pontos de tela. */
export const GRID = 16;
/** A grade passa isto da tela, em pontos; a tinta além dela foi empurrada para fora e não volta. */
export const GRID_PAD = 48;
/** Cada grade vale para um instante; a seguinte, para um segundo depois. */
const GRID_SPAN = 1;
/** Do portfólio: a rolagem acorda a água até 35% do fluxo, a 2.200 px/s, com a velocidade suavizada em 0,12 s. */
const GUST_MAX = 0.35;
const GUST_SPEED = 2200;
const GUST_TAU = 0.12;
/** Sem notícia da rolagem por este tempo, a página parou. */
const SCROLL_QUIET = 0.15;
/** Com o fluxo inteiro, 90% da tinta anda mais devagar que isto, em px do portfólio por segundo (medido em `flowVelocity`). */
export const FLOW_SPEED_P90 = 47;
/** Entre um quadro e o seguinte a tinta anda no máximo isto, em pontos de tela: meio ponto de tinta. */
const MAX_SHIFT = 0.7;
/** Quadros por segundo: o máximo (gota abrindo, fluxo forte) e o mínimo (água quase parada). */
const FASTEST = 1 / 30;
const SLOWEST = 1 / 4;

export interface LiveInkOptions {
  /** A tinta que já está na água (x0, y0, x1, y1…), em pontos de tela. */
  points: ArrayLike<number>;
  /** Pontos de tela por px do portfólio. */
  scale: number;
  /** A tela, em pontos. */
  width: number;
  height: number;
  seed: number;
  /** Pontos de tinta por 10 × 10 pontos de tela no miolo da faixa. */
  density?: number;
  /** Quantos pontos a água guarda. Padrão: os que vieram em `points`, e nunca menos que `MIN_POOL`. */
  capacity?: number;
  /** 1 é o portfólio; 0 desliga o fluxo (as gotas ainda abrem e empurram). */
  speed?: number;
  /** Em que trecho da água do portfólio a tela fica, em px de lá: cada trecho tem a sua corrente. */
  water?: { x: number; y: number };
}

interface Drop {
  cx: number;
  cy: number;
  /** Raio total, em pontos de tela. */
  radius: number;
  /** Pontos de tinta do anel. */
  ink: number;
  start: number;
  /** r² até o passo anterior e neste passo. */
  r2Prev: number;
  r2: number;
  remainder: number;
  done: boolean;
}

/** A velocidade do fluxo em cada nó da grade, com o fluxo inteiro, num tempo do ruído. */
interface FlowGrid {
  u: Float32Array;
  v: Float32Array;
  noise: number;
}

export class LiveInk {
  /** Posições, em pontos de tela, da mais antiga para a mais nova. Só as primeiras `count` valem. */
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly capacity: number;
  count = 0;
  time = 0;

  private noiseTime = 0;
  /** Bem no passado: a água começa parada. */
  private lastDisturb = -1e9;
  private drops: Drop[] = [];
  private readonly k: number;
  private readonly perPoint: number;
  private readonly speed: number;
  private readonly rand: () => number;
  private readonly water: { x: number; y: number };
  private readonly width: number;
  private readonly height: number;

  private scrollTarget = 0;
  private scrollVel = 0;
  private scrollAt = -1e9;

  private readonly cols: number;
  private readonly rows: number;
  /** As duas grades em uso e a que está sendo feita; `u`/`v` é a mistura delas para o passo. */
  private gridA: FlowGrid;
  private gridB: FlowGrid;
  private gridC: FlowGrid;
  private readonly u: Float32Array;
  private readonly v: Float32Array;
  private gridReady = false;
  private gridRow = 0;
  private readonly velocity = { x: 0, y: 0 };
  /** cx, cy e aumento de r² de cada gota que abriu neste passo. */
  private readonly pushes: number[] = [];
  private spawned = false;

  constructor(options: LiveInkOptions) {
    const { points, scale, seed } = options;
    const given = floor(points.length / 2);
    this.capacity = max(1, floor(options.capacity ?? max(given, MIN_POOL)));
    this.x = new Float32Array(this.capacity);
    this.y = new Float32Array(this.capacity);
    // Se vier mais tinta do que cabe, ficam os últimos pontos.
    const skip = max(0, given - this.capacity);
    for (let i = skip; i < given; i++) {
      this.x[i - skip] = points[i * 2] ?? 0;
      this.y[i - skip] = points[i * 2 + 1] ?? 0;
    }
    this.count = given - skip;

    this.k = scale;
    this.perPoint = (options.density ?? PORTFOLIO_DENSITY) / 100;
    this.speed = options.speed ?? 1;
    this.rand = mulberry32(seed);
    this.water = options.water ?? { x: 0, y: 0 };
    this.width = max(0, options.width);
    this.height = max(0, options.height);

    this.cols = ceil((this.width + GRID_PAD * 2) / GRID) + 1;
    this.rows = ceil((this.height + GRID_PAD * 2) / GRID) + 1;
    const nodes = this.cols * this.rows;
    const grid = (): FlowGrid => ({ u: new Float32Array(nodes), v: new Float32Array(nodes), noise: 0 });
    this.gridA = grid();
    this.gridB = grid();
    this.gridC = grid();
    this.u = new Float32Array(nodes);
    this.v = new Float32Array(nodes);
  }

  /** Quanto do fluxo do portfólio está agindo agora (1 logo depois de um gesto, 0 com a água parada). */
  get flow(): number {
    const settling = exp(-max(0, this.time - this.lastDisturb) / SETTLE_TAU);
    const gust = min(1, abs(this.scrollVel) / GUST_SPEED) * GUST_MAX;
    return this.speed * max(settling, gust);
  }

  /** Nada mais vai mudar de lugar: nenhuma gota abrindo ou por abrir, o fluxo assentado e a página parada. */
  get settled(): boolean {
    const scrolling = this.time - this.scrollAt < SCROLL_QUIET && this.scrollTarget !== 0;
    return this.drops.length === 0 && this.flow <= STILL && !scrolling;
  }

  /**
   * Quanto esperar até o próximo passo, em segundos: 30 quadros por segundo com uma gota abrindo; depois, o
   * bastante para a tinta andar meio ponto de tinta, o que fica mais espaçado à medida que a água assenta.
   * Infinito com a água parada: aí só uma gota, um gesto ou a rolagem trazem um passo novo.
   */
  get frameDelay(): number {
    if (this.settled) return Number.POSITIVE_INFINITY;
    if (this.drops.some((drop) => this.time >= drop.start - FASTEST)) return FASTEST;
    // A rolagem que acabou de chegar conta já: a velocidade suavizada só sobe depois do primeiro passo.
    const scrolling = this.time - this.scrollAt < SCROLL_QUIET;
    const gust = scrolling ? min(1, abs(this.scrollTarget) / GUST_SPEED) * GUST_MAX * this.speed : 0;
    const speed = FLOW_SPEED_P90 * this.k * max(this.flow, gust);
    return min(SLOWEST, max(FASTEST, MAX_SHIFT / max(speed, 1e-6)));
  }

  /** Uma gota de tinta em (x, y), em pontos de tela: um anel que abre do centro, depois de `delay` segundos. */
  drop(x: number, y: number, scale = 1, delay = 0): void {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(scale) || scale <= 0) return;
    const wait = delay > 0 && Number.isFinite(delay) ? delay : 0;
    const band = BAND_WIDTH * scale * this.k;
    // A média do perfil 1 − (2t − 1)^6 sobre a faixa é 6/7: assim o miolo fica com a densidade pedida.
    const ink = round(PI * band * band * this.perPoint * (6 / 7));
    this.lastDisturb = max(this.lastDisturb, this.time + wait);
    this.drops.push({
      cx: x,
      cy: y,
      radius: dropRadius(scale) * this.k,
      ink,
      start: this.time + wait,
      r2Prev: 0,
      r2: 0,
      remainder: 0,
      done: false,
    });
  }

  /** Um gesto na água (no portfólio: um sopro forte): acorda o fluxo, que assenta de novo. */
  wake(): void {
    this.lastDisturb = this.time;
  }

  /** A página rolando a `velocity` pontos por segundo (0 quando para). */
  scroll(velocity: number): void {
    if (!Number.isFinite(velocity)) return;
    this.scrollTarget = velocity;
    this.scrollAt = this.time;
  }

  /** Avança `dt` segundos. Devolve true se alguma tinta mudou de lugar ou caiu na água. */
  step(dt: number): boolean {
    if (!(dt > 0) || !Number.isFinite(dt)) return false;
    this.time += dt;
    const target = this.time - this.scrollAt < SCROLL_QUIET ? this.scrollTarget : 0;
    this.scrollVel += (target - this.scrollVel) * (1 - exp(-dt / GUST_TAU));

    this.openDrops();
    const amount = this.flow;
    const flowing = amount > STILL;
    // O tempo do ruído só anda com a água andando: parada, ela não tem fluxo para mudar, e as grades
    // continuam valendo para quando ela acordar.
    if (flowing) {
      this.noiseTime += dt * NOISE_SPEED * this.speed;
      this.prepareGrid(dt);
    }
    const pushing = this.pushes.length > 0;
    if (flowing || pushing) this.move(flowing ? amount * dt : 0);
    // Quem nasce neste passo não é empurrado nem levado pelo fluxo: só a partir do próximo.
    this.spawned = false;
    this.spawnDrops();
    return flowing || pushing || this.spawned;
  }

  /** Abre mais um pouco cada gota que já começou e anota o empurrão de cada uma. */
  private openDrops(): void {
    const pushes = this.pushes;
    pushes.length = 0;
    for (const drop of this.drops) {
      if (this.time < drop.start) continue;
      const tau = min((this.time - drop.start) / DROP_SECONDS, 1);
      const r = drop.radius * easeOut(tau);
      drop.r2 = r * r;
      const dr2 = drop.r2 - drop.r2Prev;
      if (dr2 > 1e-6) pushes.push(drop.cx, drop.cy, dr2);
    }
  }

  /** Empurra e leva pelo fluxo toda a tinta que já estava na água. `flowStep` é o fluxo vezes o tempo do passo. */
  private move(flowStep: number): void {
    const { x, y, u, v, cols, pushes } = this;
    const count = this.count;
    const pushed = pushes.length;
    const inv = 1 / GRID;
    const lastCol = cols - 1;
    const lastRow = this.rows - 1;
    // Os índices abaixo ficam todos dentro dos arrays: os `!` só calam o TypeScript.
    for (let i = 0; i < count; i++) {
      let px = x[i]!;
      let py = y[i]!;
      for (let p = 0; p < pushed; p += 3) {
        const cx = pushes[p]!;
        const cy = pushes[p + 1]!;
        const qx = px - cx;
        const qy = py - cy;
        const d2 = max(qx * qx + qy * qy, 1e-4);
        const f = sqrt(1 + pushes[p + 2]! / d2);
        px = cx + qx * f;
        py = cy + qy * f;
      }
      if (flowStep !== 0) {
        const gx = (px + GRID_PAD) * inv;
        const gy = (py + GRID_PAD) * inv;
        if (gx >= 0 && gy >= 0 && gx < lastCol && gy < lastRow) {
          // Com gx e gy positivos, `| 0` é o piso, e bem mais barato que Math.floor no interpretador do iPhone.
          const ix = gx | 0;
          const iy = gy | 0;
          const fx = gx - ix;
          const fy = gy - iy;
          const a = iy * cols + ix;
          const b = a + cols;
          const ua = u[a]!;
          const va = v[a]!;
          const ub = u[b]!;
          const vb = v[b]!;
          const u0 = ua + (u[a + 1]! - ua) * fx;
          const u1 = ub + (u[b + 1]! - ub) * fx;
          const v0 = va + (v[a + 1]! - va) * fx;
          const v1 = vb + (v[b + 1]! - vb) * fx;
          px += (u0 + (u1 - u0) * fy) * flowStep;
          py += (v0 + (v1 - v0) * fy) * flowStep;
        }
      }
      x[i] = px;
      y[i] = py;
    }
  }

  /** Deposita a tinta nova de cada gota que abriu neste passo e tira da lista as que terminaram. */
  private spawnDrops(): void {
    let finished = false;
    for (const drop of this.drops) {
      if (this.time < drop.start) continue;
      const tau = min((this.time - drop.start) / DROP_SECONDS, 1);
      const r2 = drop.r2;
      const dr2 = r2 - drop.r2Prev;
      const R2 = drop.radius * drop.radius;
      if (dr2 > 1e-6) {
        // Quem nasce a ρ do centro neste passo termina no raio final x·R, com x²R² = ρ² + R² − r².
        // Quem nasce primeiro termina na borda de fora; quem nasce por último, no centro.
        const lo = sqrt(max(R2 - r2, 0)) / drop.radius;
        const hi = sqrt(max(R2 - drop.r2Prev, 0)) / drop.radius;
        for (let s = 0; s < SPAWN_SUBSTEPS; s++) {
          const x0 = lo + ((hi - lo) * s) / SPAWN_SUBSTEPS;
          const x1 = lo + ((hi - lo) * (s + 1)) / SPAWN_SUBSTEPS;
          const want = drop.ink * (lookup(RING_CDF, x1) - lookup(RING_CDF, x0)) + drop.remainder;
          const n = floor(want);
          drop.remainder = want - n;
          const rIn = sqrt(max(x0 * x0 * R2 - R2 + r2, 0));
          const rOut = sqrt(max(x1 * x1 * R2 - R2 + r2, 0));
          this.spawn(n, drop.cx, drop.cy, rIn, rOut, 1);
        }
        if (drop.r2Prev === 0) {
          this.spawn(round(drop.ink * HALO_FRACTION), drop.cx, drop.cy, sqrt(dr2), sqrt(dr2 + 0.32 * R2), 3);
        }
        drop.r2Prev = r2;
      }
      if (tau >= 1 && drop.r2Prev >= R2 - 1e-3) {
        drop.done = true;
        finished = true;
        this.splatter(drop);
      }
    }
    if (finished) this.drops = this.drops.filter((drop) => !drop.done);
  }

  /** Respingos soltos ao redor de uma gota que acabou de abrir. */
  private splatter(drop: Drop): void {
    const blobs = 3 + floor(this.rand() * 4);
    for (let i = 0; i < blobs; i++) {
      const angle = this.rand() * PI * 2;
      const dist = drop.radius * (1.2 + this.rand() * 1.1);
      const r = this.rand();
      // No portfólio o respingo tem de 1 a 8 px.
      const size = (1 + 7 * r * r) * this.k;
      const n = max(2, round(PI * size * size * this.perPoint * 1.4));
      this.spawn(n, drop.cx + cos(angle) * dist, drop.cy + sin(angle) * dist, 0, size, 1);
    }
  }

  /** `n` pontos entre os raios `rIn` e `rOut`; `shape` 1 espalha por igual na área, 3 concentra perto de `rIn`. */
  private spawn(n: number, cx: number, cy: number, rIn: number, rOut: number, shape: number): void {
    if (n <= 0) return;
    this.makeRoom(n);
    const { x, y } = this;
    for (let i = 0; i < n; i++) {
      // Os números aleatórios saem sempre, para a sequência não depender de quanto coube.
      const t = this.rand() ** shape;
      const r = sqrt(rIn * rIn + (rOut * rOut - rIn * rIn) * t);
      const angle = this.rand() * PI * 2;
      if (this.count >= this.capacity) continue;
      x[this.count] = cx + cos(angle) * r;
      y[this.count] = cy + sin(angle) * r;
      this.count++;
    }
    this.spawned = true;
  }

  /** Abre lugar para `n` pontos: tira a tinta que saiu da tela e, se ainda faltar, a mais antiga. */
  private makeRoom(n: number): void {
    if (this.count + n <= this.capacity) return;
    const { x, y } = this;
    const left = -GRID_PAD;
    const top = -GRID_PAD;
    const right = this.width + GRID_PAD;
    const bottom = this.height + GRID_PAD;
    let kept = 0;
    for (let i = 0; i < this.count; i++) {
      const px = x[i]!;
      const py = y[i]!;
      if (px < left || py < top || px > right || py > bottom) continue;
      x[kept] = px;
      y[kept] = py;
      kept++;
    }
    this.count = kept;
    if (kept + n <= this.capacity) return;
    // Sai um pouco mais que o necessário, para as próximas levas não repetirem a conta.
    const out = min(kept, max(kept + n - this.capacity, this.capacity >> 4));
    x.copyWithin(0, out, kept);
    y.copyWithin(0, out, kept);
    this.count = kept - out;
  }

  /** Deixa pronta a velocidade do fluxo deste passo, na grade. */
  private prepareGrid(dt: number): void {
    const span = GRID_SPAN * NOISE_SPEED * this.speed;
    if (!this.gridReady) {
      // A primeira vez custa duas grades inteiras; depois, com o ruído parado junto com a água, elas
      // continuam valendo e a água acorda sem refazer nada.
      this.fillGrid(this.gridA, this.noiseTime);
      this.fillGrid(this.gridB, this.noiseTime + span);
      this.gridC.noise = this.gridB.noise + span;
      this.gridRow = 0;
      this.gridReady = true;
    }
    while (this.noiseTime >= this.gridB.noise) {
      while (this.gridRow < this.rows) this.fillRow(this.gridC, this.gridRow++);
      const old = this.gridA;
      this.gridA = this.gridB;
      this.gridB = this.gridC;
      this.gridC = old;
      this.gridC.noise = this.gridB.noise + span;
      this.gridRow = 0;
    }
    // A próxima grade fica pronta antes de ser preciso: um pedaço por passo.
    const rows = min(this.rows - this.gridRow, ceil((this.rows * dt) / GRID_SPAN) + 1);
    for (let i = 0; i < rows; i++) this.fillRow(this.gridC, this.gridRow++);

    const { gridA: a, gridB: b, u, v } = this;
    const w = min(1, max(0, (this.noiseTime - a.noise) / (b.noise - a.noise)));
    for (let i = 0; i < u.length; i++) {
      u[i] = a.u[i]! + (b.u[i]! - a.u[i]!) * w;
      v[i] = a.v[i]! + (b.v[i]! - a.v[i]!) * w;
    }
  }

  private fillGrid(grid: FlowGrid, noise: number): void {
    grid.noise = noise;
    for (let row = 0; row < this.rows; row++) this.fillRow(grid, row);
  }

  private fillRow(grid: FlowGrid, row: number): void {
    const { k, cols, velocity, water } = this;
    const wy = water.y + (row * GRID - GRID_PAD) / k;
    for (let col = 0; col < cols; col++) {
      flowVelocity(water.x + (col * GRID - GRID_PAD) / k, wy, grid.noise, 1, velocity);
      // De px do portfólio por segundo para pontos de tela por segundo.
      grid.u[row * cols + col] = velocity.x * k;
      grid.v[row * cols + col] = velocity.y * k;
    }
  }
}
