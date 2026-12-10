/**
 * A logo do Cardex: a frente do Koenigsegg desenhado pelo Gabriel, em pontos,
 * como os carros do mostruário. Só entra o que ele contornou de vermelho no
 * desenho; os pontos são densos na frente e rareiam para trás até sumir.
 */
import fs from 'node:fs';
import path from 'node:path';

import { LOGO_BOX, LOGO_DOT_SIZE, type LogoData } from '../../src/opening/openingConfig';
import { COORD_SCALE, DOT_COUNT, SIZE_SCALE } from '../../src/scene/sceneConfig';

import { orderForMorph } from '../scene/buildVehicle';
import { decodePng, encodePng, type RgbaImage } from '../scene/png';
import { stipple, type DensityMap } from '../scene/stipple';

export const LOGO = {
  /** Lado do PNG gerado. */
  size: 1024,
  /** Margem mínima entre o desenho e a borda, em fração do lado. */
  margin: 0.09,
  /** Os mesmos 5.000 da cena: a abertura leva os pontos da logo, um a um, até o primeiro carro. */
  count: DOT_COUNT,
  seed: 11,
  /** Raio do ponto, em fração da largura do carro desenhado (o mesmo em qualquer tamanho de imagem). */
  dotRadius: 0.00256,
  /** Pixels do mapa de densidade por pixel do desenho. */
  up: 2,
  /** Densidade do papel e do traço mais escuro, e a curva entre eles. */
  toneMin: 0.035,
  toneMax: 0.3,
  gamma: 2.2,
  edgeLow: 0.06,
  edgeHigh: 0.32,
  rimGain: 0,
  /** Frente e traseira do carro, em fração da caixa do recorte (x, y). */
  front: [0.0, 0.85] as const,
  back: [1.0, 0.1] as const,
  /** Até onde (0–1 entre frente e traseira) os pontos ficam cheios, e a curva da queda depois. */
  fadeStart: 0.28,
  fadePower: 1.7,
} as const;

/** 1 onde o pixel é o traço vermelho. */
export function redMask(image: RgbaImage): Uint8Array {
  const out = new Uint8Array(image.width * image.height);
  for (let i = 0; i < out.length; i++) {
    const r = image.data[i * 4];
    const g = image.data[i * 4 + 1];
    const b = image.data[i * 4 + 2];
    if (r > 120 && r - Math.max(g, b) > 55) out[i] = 1;
  }
  return out;
}

function dilate(mask: Uint8Array, width: number, height: number, radius: number): Uint8Array {
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!mask[y * width + x]) continue;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < width && yy < height) out[yy * width + xx] = 1;
        }
      }
    }
  }
  return out;
}

/**
 * 1 dentro do contorno vermelho (o traço incluído). O lado de fora é tudo o que
 * se alcança da borda da imagem sem atravessar o traço, engrossado para fechar
 * falhas pequenas.
 */
export function insideOutline(red: Uint8Array, width: number, height: number): Uint8Array {
  const wall = dilate(red, width, height, 2);
  const outside = new Uint8Array(red.length);
  const stack: number[] = [];
  const push = (x: number, y: number) => {
    const i = y * width + x;
    if (!outside[i] && !wall[i]) {
      outside[i] = 1;
      stack.push(i);
    }
  };
  for (let x = 0; x < width; x++) {
    push(x, 0);
    push(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    push(0, y);
    push(width - 1, y);
  }
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % width;
    const y = (i - x) / width;
    if (x > 0) push(x - 1, y);
    if (x < width - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < height - 1) push(x, y + 1);
  }
  // Só o maior pedaço fechado: um pingo vermelho solto no papel não entra.
  const inside = new Uint8Array(red.length);
  const seen = new Uint8Array(red.length);
  let best: number[] = [];
  for (let start = 0; start < red.length; start++) {
    if (outside[start] || seen[start]) continue;
    const piece: number[] = [];
    seen[start] = 1;
    stack.push(start);
    while (stack.length) {
      const i = stack.pop()!;
      piece.push(i);
      const x = i % width;
      const y = (i - x) / width;
      for (const j of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, y > 0 ? i - width : -1, y < height - 1 ? i + width : -1]) {
        if (j >= 0 && !outside[j] && !seen[j]) {
          seen[j] = 1;
          stack.push(j);
        }
      }
    }
    if (piece.length > best.length) best = piece;
  }
  for (const i of best) inside[i] = 1;
  return inside;
}

function blur3(src: Float32Array, width: number, height: number): Float32Array {
  const out = new Float32Array(src.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= width || yy >= height) continue;
          sum += src[yy * width + xx];
          n++;
        }
      }
      out[y * width + x] = sum / n;
    }
  }
  return out;
}

function sobel(src: Float32Array, width: number, height: number, x: number, y: number): number {
  const at = (xx: number, yy: number) => src[Math.min(height - 1, Math.max(0, yy)) * width + Math.min(width - 1, Math.max(0, xx))];
  const gx = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1);
  const gy = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1);
  return Math.hypot(gx, gy) / 4;
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Quanto resta dos pontos em cada posição entre a frente (0) e a traseira (1). */
export function fadeAt(t: number): number {
  if (t <= LOGO.fadeStart) return 1;
  if (t >= 1) return 0;
  return Math.pow(1 - (t - LOGO.fadeStart) / (1 - LOGO.fadeStart), LOGO.fadePower);
}

export interface LogoDensity extends DensityMap {
  box: { x0: number; y0: number; x1: number; y1: number };
  /** Posição 0–1 entre a frente e a traseira, por pixel do desenho. */
  along: (x: number, y: number) => number;
}

export function logoDensity(image: RgbaImage): LogoDensity {
  const { width, height } = image;
  const red = redMask(image);
  const inside = insideOutline(red, width, height);

  // A luminância do desenho, com o traço vermelho tratado como papel.
  const lum = new Float32Array(width * height);
  const levels: number[] = [];
  const box = { x0: width, y0: height, x1: -1, y1: -1 };
  for (let i = 0; i < lum.length; i++) {
    const r = image.data[i * 4];
    const g = image.data[i * 4 + 1];
    const b = image.data[i * 4 + 2];
    lum[i] = red[i] ? 1 : (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    if (inside[i]) {
      if (!red[i]) levels.push(lum[i]);
      const x = i % width;
      const y = (i - x) / width;
      if (x < box.x0) box.x0 = x;
      if (x > box.x1) box.x1 = x;
      if (y < box.y0) box.y0 = y;
      if (y > box.y1) box.y1 = y;
    }
  }
  if (!levels.length) throw new Error('não achei o contorno vermelho no desenho');
  levels.sort((a, b) => a - b);
  const black = levels[Math.floor(levels.length * 0.04)];
  const white = levels[Math.floor(levels.length * 0.9)];
  const range = Math.max(white - black, 1e-3);
  // O traço vermelho vira o tom do papel, para não deixar uma linha de pontos no corte.
  for (let i = 0; i < lum.length; i++) if (red[i]) lum[i] = white;

  const soft = blur3(lum, width, height);
  const softMask = blur3(Float32Array.from(inside), width, height);

  const fx = box.x0 + LOGO.front[0] * (box.x1 - box.x0);
  const fy = box.y0 + LOGO.front[1] * (box.y1 - box.y0);
  const bx = box.x0 + LOGO.back[0] * (box.x1 - box.x0);
  const by = box.y0 + LOGO.back[1] * (box.y1 - box.y0);
  const len2 = (bx - fx) ** 2 + (by - fy) ** 2;
  const along = (x: number, y: number) => Math.min(1, Math.max(0, ((x - fx) * (bx - fx) + (y - fy) * (by - fy)) / len2));

  const scale = LOGO.up;
  const mw = width * scale;
  const mh = height * scale;
  const data = new Float32Array(mw * mh);
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      const ix = Math.min(width - 1, Math.floor(x / scale));
      const iy = Math.min(height - 1, Math.floor(y / scale));
      const i = iy * width + ix;
      const rim = Math.min(1, sobel(softMask, width, height, ix, iy) * LOGO.rimGain);
      if (!inside[i] && rim < 0.3) continue;
      const level = Math.min(1, Math.max(0, (lum[i] - black) / range));
      const dark = Math.pow(1 - level, LOGO.gamma);
      const tone = inside[i] ? LOGO.toneMin + (LOGO.toneMax - LOGO.toneMin) * dark : 0;
      const edge = inside[i] ? smoothstep(LOGO.edgeLow, LOGO.edgeHigh, sobel(soft, width, height, ix, iy)) : 0;
      const fade = fadeAt(along(ix, iy));
      data[y * mw + x] = Math.max(tone, edge, rim) * fade;
    }
  }
  return { width: mw, height: mh, scale, data, box, along };
}

/** Pontos brancos sobre preto, numa imagem de `width` × `height` pixels, com o carro centrado. */
export function renderLogo(density: LogoDensity, points: Float32Array, width: number = LOGO.size, height: number = width): RgbaImage {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) data[i * 4 + 3] = 255;
  const boxW = density.box.x1 - density.box.x0 + 1;
  const boxH = density.box.y1 - density.box.y0 + 1;
  const scale = Math.min((width * (1 - 2 * LOGO.margin)) / boxW, (height * (1 - 2 * LOGO.margin)) / boxH);
  const originX = (width - boxW * scale) / 2 - density.box.x0 * scale;
  const originY = (height - boxH * scale) / 2 - density.box.y0 * scale;
  const radius = boxW * scale * LOGO.dotRadius;

  for (let i = 0; i < points.length / 2; i++) {
    const ix = points[i * 2] / density.scale;
    const iy = points[i * 2 + 1] / density.scale;
    const cx = originX + ix * scale;
    const cy = originY + iy * scale;
    // Para trás, o ponto também encolhe um pouco antes de sumir.
    const fade = fadeAt(density.along(ix, iy));
    const r = radius * (0.75 + 0.25 * fade);
    for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++) {
      for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        const cover = Math.min(1, Math.max(0, r + 0.5 - d));
        if (cover <= 0) continue;
        const o = (y * width + x) * 4;
        const v = Math.max(data[o], Math.round(255 * cover));
        data[o] = data[o + 1] = data[o + 2] = v;
      }
    }
  }
  return { width, height, data };
}

/**
 * Os pontos da logo para o app: o carro com `LOGO_BOX.carWidth` de largura,
 * centrado numa caixa de `LOGO_BOX.width`, com o alto em y = 0, na ordem da troca.
 */
export function buildLogoData(density: LogoDensity, points: Float32Array): LogoData {
  const boxW = density.box.x1 - density.box.x0 + 1;
  const boxH = density.box.y1 - density.box.y0 + 1;
  const scale = LOGO_BOX.carWidth / boxW;
  const originX = (LOGO_BOX.width - LOGO_BOX.carWidth) / 2 - density.box.x0 * scale;
  const originY = -density.box.y0 * scale;
  const count = points.length / 2;
  const dots: number[] = [];
  for (let i = 0; i < count; i++) {
    const ix = points[i * 2] / density.scale;
    const iy = points[i * 2 + 1] / density.scale;
    // Como em `renderLogo`: para trás, o ponto encolhe um pouco antes de sumir.
    const size = LOGO_DOT_SIZE * (0.75 + 0.25 * fadeAt(density.along(ix, iy)));
    dots.push(Math.round((originX + ix * scale) * COORD_SCALE), Math.round((originY + iy * scale) * COORD_SCALE), Math.round(size * SIZE_SCALE));
  }
  return { count, height: Math.round(boxH * scale * 100) / 100, dots: orderForMorph(dots) };
}

/** A densidade e os pontos do desenho, sempre os mesmos para o mesmo desenho. */
function stippleSketch(source: string): { density: LogoDensity; points: Float32Array } {
  const density = logoDensity(decodePng(fs.readFileSync(source)));
  return { density, points: stipple(density, LOGO.count, LOGO.seed) };
}

function writeFile(target: string, contents: string | Buffer): void {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, contents);
}

export function buildLogo(source: string, target: string, width: number = LOGO.size, height: number = width): void {
  const { density, points } = stippleSketch(source);
  writeFile(target, encodePng(renderLogo(density, points, width, height), 2));
}

/**
 * Sem argumentos: a logo quadrada de 1024, a de 1600 × 1000 e os pontos da abertura
 * (`src/opening/data/logo.json`). Outros: <desenho.png> <saida.png> [largura] [altura], só a imagem.
 */
export function runLogoBuildCli(argv: string[]): number {
  try {
    if (argv[1] !== undefined) {
      const width = Number(argv[2] ?? LOGO.size);
      const height = Number(argv[3] ?? argv[2] ?? LOGO.size);
      if (!(width > 0 && height > 0)) throw new Error(`tamanho inválido: ${width} × ${height}`);
      buildLogo(argv[0], argv[1], width, height);
      console.log(`Logo gravada em ${argv[1]} (${width} × ${height}, ${LOGO.count} pontos).`);
      return 0;
    }
    const source = argv[0] ?? path.join('logo', 'jesko-desenho.png');
    const { density, points } = stippleSketch(source);
    for (const [target, width, height] of [
      [path.join('logo', 'logo-1024.png'), LOGO.size, LOGO.size],
      [path.join('logo', 'logo-1600x1000.png'), 1600, 1000],
    ] as const) {
      writeFile(target, encodePng(renderLogo(density, points, width, height), 2));
      console.log(`Logo gravada em ${target} (${width} × ${height}, ${LOGO.count} pontos).`);
    }
    const data = path.join('src', 'opening', 'data', 'logo.json');
    writeFile(data, `${JSON.stringify(buildLogoData(density, points))}
`);
    console.log(`Pontos da abertura gravados em ${data}.`);
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}
