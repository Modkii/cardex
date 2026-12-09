/** @jest-environment node */
import fs from 'node:fs';
import path from 'node:path';

import { GROUND, GROUND_SKSL, groundUniforms, inkRgb, type GroundUniforms } from './groundShader';
import { SCENE_HEIGHT, SCENE_WIDTH } from './sceneConfig';

describe('groundUniforms', () => {
  test('o relógio das gotas soma o tempo da cena e as gotas que as trocas adiantaram', () => {
    const uniforms = groundUniforms(10.4, 1, 0.25, 0.33, [0.5, 0.6, 0.7]);
    // 10,4 s a uma gota a cada 5,2 s são 2 gotas; mais 1 adiantada por uma troca.
    expect(uniforms.uClock).toBeCloseTo(3, 9);
    expect(uniforms.uTime).toBe(10.4);
    expect(uniforms.uPulse).toBe(0.25);
    expect(uniforms.uPixel).toBe(0.33);
    expect(uniforms.uInk).toEqual([0.5, 0.6, 0.7]);
  });

  test('o chão fica embaixo do carro, achatado pela perspectiva', () => {
    const uniforms = groundUniforms(0, 0, 1, 1, [1, 1, 1]);
    expect(uniforms.uCenter).toEqual([195, 206]);
    expect(uniforms.uRadius).toBe(310);
    expect(uniforms.uSquash).toBe(0.24);
  });
});

describe('inkRgb', () => {
  test('cor do tema em hexadecimal vira r, g, b de 0 a 1', () => {
    expect(inkRgb('#FFFFFF')).toEqual([1, 1, 1]);
    expect(inkRgb('#000000')).toEqual([0, 0, 0]);
    const gray = inkRgb('#8E8E93');
    expect(gray[0]).toBeCloseTo(142 / 255);
    expect(gray[1]).toBeCloseTo(142 / 255);
    expect(gray[2]).toBeCloseTo(147 / 255);
  });

  test('aceita minúsculas e a forma curta', () => {
    expect(inkRgb('#fff')).toEqual([1, 1, 1]);
    expect(inkRgb('#1c1c1e')).toEqual(inkRgb('#1C1C1E'));
  });

  test('cor que não é hexadecimal vira branco, para os pontos não sumirem', () => {
    expect(inkRgb('rgba(0,0,0,0.5)')).toEqual([1, 1, 1]);
    expect(inkRgb('')).toEqual([1, 1, 1]);
  });
});

// O CanvasKit é o Skia em WebAssembly (dependência do próprio react-native-skia): o mesmo
// compilador de SkSL do aparelho. Aqui o shader é desenhado de verdade e os testes olham os pixels.
interface CkEffect {
  getUniformCount(): number;
  getUniformFloatCount(): number;
  getUniformName(index: number): string;
  getUniform(index: number): { slot: number };
  makeShader(uniforms: number[]): unknown;
}
interface CkCanvas {
  scale(x: number, y: number): void;
  drawPaint(paint: unknown): void;
  readPixels(x: number, y: number, info: object): Uint8Array | null;
}
interface CanvasKitLike {
  RuntimeEffect: { Make(sksl: string, onError: (message: string) => void): CkEffect | null };
  MakeSurface(width: number, height: number): { getCanvas(): CkCanvas; flush(): void; delete(): void } | null;
  Paint: new () => { setShader(shader: unknown): void; delete(): void };
  ColorType: { RGBA_8888: unknown };
  AlphaType: { Premul: unknown };
  ColorSpace: { SRGB: unknown };
}

/** Pixels do aparelho por unidade da cena no desenho dos testes. */
const SCALE = 2;
const W = SCENE_WIDTH * SCALE;
const H = SCENE_HEIGHT * SCALE;
const INK = [0.5, 0.6, 0.7];

let canvasKit: CanvasKitLike;
let effect: CkEffect;

beforeAll(async () => {
  const entry = require.resolve('canvaskit-wasm/bin/full/canvaskit.js');
  const init = require(entry) as (options: { wasmBinary: Buffer }) => Promise<CanvasKitLike>;
  canvasKit = await init({ wasmBinary: fs.readFileSync(path.join(path.dirname(entry), 'canvaskit.wasm')) });
  let message = '';
  const made = canvasKit.RuntimeEffect.Make(GROUND_SKSL, (m) => {
    message = m;
  });
  if (made === null) throw new Error(`O shader do chão não compila no Skia: ${message}`);
  effect = made;
}, 30000);

/** Os uniforms na ordem em que o shader os declara; um que falte no objeto derruba o teste. */
function flatten(uniforms: GroundUniforms): number[] {
  const flat = new Array<number>(effect.getUniformFloatCount()).fill(0);
  const names: string[] = [];
  for (let i = 0; i < effect.getUniformCount(); i++) {
    const name = effect.getUniformName(i);
    names.push(name);
    const value = (uniforms as Record<string, number | number[]>)[name];
    if (value === undefined) throw new Error(`O app não envia o uniform ${name}.`);
    const { slot } = effect.getUniform(i);
    (Array.isArray(value) ? value : [value]).forEach((v, k) => {
      flat[slot + k] = v;
    });
  }
  const extra = Object.keys(uniforms).filter((name) => !names.includes(name));
  if (extra.length > 0) throw new Error(`O shader não declara: ${extra.join(', ')}.`);
  return flat;
}

const frames = new Map<string, Uint8Array>();

/** Um quadro da cena (390 × 330, a 2 pixels por unidade): RGBA com a cor já multiplicada pela opacidade. */
function draw(uniforms: GroundUniforms): Uint8Array {
  const key = JSON.stringify(uniforms);
  const cached = frames.get(key);
  if (cached !== undefined) return cached;
  const surface = canvasKit.MakeSurface(W, H);
  if (surface === null) throw new Error('O CanvasKit não deu a superfície.');
  const canvas = surface.getCanvas();
  canvas.scale(SCALE, SCALE);
  const paint = new canvasKit.Paint();
  paint.setShader(effect.makeShader(flatten(uniforms)));
  canvas.drawPaint(paint);
  surface.flush();
  const pixels = canvas.readPixels(0, 0, {
    width: W,
    height: H,
    colorType: canvasKit.ColorType.RGBA_8888,
    alphaType: canvasKit.AlphaType.Premul,
    colorSpace: canvasKit.ColorSpace.SRGB,
  });
  paint.delete();
  surface.delete();
  if (pixels === null) throw new Error('O CanvasKit não devolveu os pixels.');
  const copy = Uint8Array.from(pixels);
  frames.set(key, copy);
  return copy;
}

/** Um quadro em repouso: `clock` gotas já caídas, sem troca em curso. */
function frame(clock: number, pulse: number): Uint8Array {
  // O tempo do balanço e o das estrelas ficam fixos; só mudam o relógio das gotas e o pulso.
  return draw({ ...groundUniforms(7, 0, pulse, 1 / SCALE, INK), uClock: clock });
}

const alphaAt = (pixels: Uint8Array, x: number, y: number) => pixels[(y * W + x) * 4 + 3];
const hasInk = (pixels: Uint8Array, x: number, y: number) => alphaAt(pixels, x, y) > 127;

/** Fração dos pixels com ponto entre as linhas y0 e y1 da cena (em unidades da cena). */
function inkFraction(pixels: Uint8Array, y0: number, y1: number): number {
  let ink = 0;
  let total = 0;
  for (let y = y0 * SCALE; y < y1 * SCALE; y++) {
    for (let x = 0; x < W; x++) {
      total += 1;
      if (hasInk(pixels, x, y)) ink += 1;
    }
  }
  return ink / total;
}

// Faixas da cena, em unidades: o céu acima do chão, o chão embaixo do carro e o pé da cena (o rótulo).
const SKY = [0, 125] as const;
const FLOOR = [170, 270] as const;
const FOOT = [290, SCENE_HEIGHT] as const;

describe('o desenho do chão e do céu', () => {
  test('pontos soltos no céu, ondas de pontos mais cheias no chão e nada no pé da cena, onde fica o rótulo', () => {
    const pixels = frame(2.25, 1);
    const sky = inkFraction(pixels, ...SKY);
    const floor = inkFraction(pixels, ...FLOOR);
    expect(sky).toBeGreaterThan(0.0005);
    expect(sky).toBeLessThan(0.02);
    expect(floor).toBeGreaterThan(sky * 3);
    expect(inkFraction(pixels, ...FOOT)).toBe(0);
  });

  test('o fundo é transparente e os pontos saem na cor do tema', () => {
    const pixels = frame(2.25, 1);
    let clear = 0;
    let solid = 0;
    let offColor = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const a = pixels[i + 3];
      if (a === 0) clear += 1;
      if (a === 255) solid += 1;
      // A cor vem multiplicada pela opacidade: (0,5; 0,6; 0,7) vezes o alfa.
      const off = Math.max(
        Math.abs(pixels[i] - INK[0] * a),
        Math.abs(pixels[i + 1] - INK[1] * a),
        Math.abs(pixels[i + 2] - INK[2] * a),
      );
      if (off > 2) offColor += 1;
    }
    expect(offColor).toBe(0);
    expect(solid).toBeGreaterThan(500);
    expect(clear / (pixels.length / 4)).toBeGreaterThan(0.8);
  });

  test('os anéis andam para fora com o relógio: onde havia água passa a haver tinta', () => {
    // A área do chão até o centro, em gotas: cada gota ocupa 1/6 do chão, e o começo dela é água.
    // Com o relógio em 2,25, a água da segunda gota está entre 1,25 e 1,61; meia gota depois, ali é tinta.
    const density = (pixels: Uint8Array) => {
      let ink = 0;
      let total = 0;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const gx = (x / SCALE - GROUND.cx) / GROUND.radius;
          const gy = (y / SCALE - GROUND.cy) / (GROUND.radius * GROUND.squash);
          const drops = (gx * gx + gy * gy) * GROUND.rings;
          if (drops < 1.35 || drops > 1.51) continue;
          total += 1;
          if (hasInk(pixels, x, y)) ink += 1;
        }
      }
      return ink / total;
    };
    const water = density(frame(2.25, 1));
    const ring = density(frame(2.75, 1));
    expect(ring).toBeGreaterThan(0.01);
    expect(ring).toBeGreaterThan(water * 2);
  });
});

/** Pixels do céu que mudaram entre dois quadros, e a distância média deles até o centro do chão (o carro). */
function skyChange(a: Uint8Array, b: Uint8Array): { count: number; distance: number } {
  let count = 0;
  let sum = 0;
  for (let y = SKY[0] * SCALE; y < SKY[1] * SCALE; y++) {
    for (let x = 0; x < W; x++) {
      if (hasInk(a, x, y) === hasInk(b, x, y)) continue;
      count += 1;
      sum += Math.hypot(x / SCALE - GROUND.cx, y / SCALE - GROUND.cy);
    }
  }
  return { count, distance: count > 0 ? sum / count : 0 };
}

describe('a troca de carro', () => {
  test('os pontos do céu reagem: crescem quando a onda passa por eles', () => {
    const rest = frame(2.25, 1);
    const during = frame(2.25, 0.5);
    expect(skyChange(rest, during).count).toBeGreaterThan(100);
    expect(inkFraction(during, ...SKY)).toBeGreaterThan(inkFraction(rest, ...SKY) * 1.1);
  });

  test('a onda sai do carro: mexe primeiro nos pontos de perto e depois nos de longe', () => {
    const rest = frame(2.25, 1);
    const early = skyChange(rest, frame(2.25, 0.3));
    const late = skyChange(rest, frame(2.25, 0.7));
    expect(early.count).toBeGreaterThan(0);
    expect(late.count).toBeGreaterThan(0);
    expect(late.distance).toBeGreaterThan(early.distance + 40);
  });

  test('no começo e no fim da troca o céu está em repouso, e o pulso do céu não mexe nos anéis', () => {
    const rest = frame(2.25, 1);
    expect(skyChange(rest, frame(2.25, 0)).count).toBe(0);
    const during = frame(2.25, 0.5);
    for (let y = FLOOR[0] * SCALE; y < FLOOR[1] * SCALE; y++) {
      for (let x = 0; x < W; x++) {
        if (alphaAt(rest, x, y) !== alphaAt(during, x, y)) throw new Error(`O chão mudou com o pulso em (${x}, ${y}).`);
      }
    }
  });
});
