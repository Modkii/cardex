/**
 * Pontilhado: transforma a análise de uma imagem num número fixo de pontos.
 *
 * Primeiro um mapa de densidade (quanto ponto cada lugar pede), depois o
 * relaxamento de Lloyd ponderado (Secord, "Weighted Voronoi Stippling"): os
 * pontos são sorteados conforme a densidade e, a cada passada, cada um vai para
 * o centro de peso da região que está mais perto dele do que de qualquer outro.
 * O resultado é regular na vizinhança e mais cerrado onde a densidade é maior.
 */
import { mulberry32 } from '../../src/ink/inkDots';

import type { ImageAnalysis } from './analyze';

export interface DensityMap {
  width: number;
  height: number;
  /** Pixels do mapa por pixel da imagem. */
  scale: number;
  data: Float32Array;
}

export const STIPPLE = {
  /** O mapa tem o dobro da resolução da imagem, para o Lloyd ter onde apoiar os pontos. */
  up: 2,
  /** Densidade no preto e no branco da imagem. */
  toneMin: 0.03,
  toneMax: 0.42,
  gamma: 1.5,
  /** Faixa do Sobel em que uma borda interna passa de nada a cheia. */
  edgeLow: 0.1,
  edgeHigh: 0.45,
  rimGain: 0.8,
  /** Acentua o contraste entre bordas e áreas chapadas. */
  power: 1.4,
  iterations: 14,
} as const;

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function densityMap(an: ImageAnalysis): DensityMap {
  const scale = STIPPLE.up;
  const width = an.width * scale;
  const height = an.height * scale;
  const data = new Float32Array(width * height);
  const maskF = Float32Array.from(an.mask);
  const range = Math.max(an.white - an.black, 1e-3);

  // Amostragem bilinear de um campo da imagem.
  let x0 = 0;
  let y0 = 0;
  let fx = 0;
  let fy = 0;
  const locate = (px: number, py: number) => {
    const x = Math.min(an.width - 1, Math.max(0, px));
    const y = Math.min(an.height - 1, Math.max(0, py));
    x0 = Math.min(an.width - 2, Math.floor(x));
    y0 = Math.min(an.height - 2, Math.floor(y));
    fx = x - x0;
    fy = y - y0;
  };
  const sample = (field: Float32Array) => {
    const i = y0 * an.width + x0;
    return (field[i] * (1 - fx) + field[i + 1] * fx) * (1 - fy) + (field[i + an.width] * (1 - fx) + field[i + an.width + 1] * fx) * fy;
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      locate((x + 0.5) / scale - 0.5, (y + 0.5) / scale - 0.5);
      const inside = sample(maskF) >= 0.5;
      const rim = Math.min(1, sample(an.rim) * STIPPLE.rimGain);
      if (!inside && rim < 0.3) continue;
      const level = Math.min(1, Math.max(0, (sample(an.lum) - an.black) / range));
      const tone = inside ? STIPPLE.toneMin + (STIPPLE.toneMax - STIPPLE.toneMin) * Math.pow(level, STIPPLE.gamma) : 0;
      const edge = smoothstep(STIPPLE.edgeLow, STIPPLE.edgeHigh, sample(an.edge));
      data[y * width + x] = Math.pow(Math.max(tone, edge, rim), STIPPLE.power);
    }
  }
  return { width, height, scale, data };
}

/** Densidade no pixel do mapa que contém (x, y). */
export function densityAt(density: DensityMap, x: number, y: number): number {
  const xi = Math.min(density.width - 1, Math.max(0, Math.floor(x)));
  const yi = Math.min(density.height - 1, Math.max(0, Math.floor(y)));
  return density.data[yi * density.width + xi];
}

/** `count` pontos (pares x, y em pixels do mapa), sempre os mesmos para a mesma semente. */
export function stipple(density: DensityMap, count: number, seed: number, iterations: number = STIPPLE.iterations): Float32Array {
  const { width, height, data } = density;
  let max = 0;
  let area = 0;
  for (let i = 0; i < data.length; i++) {
    if (data[i] > 0) area++;
    if (data[i] > max) max = data[i];
  }
  if (area === 0) throw new Error('sem área para pontilhar: a densidade é zero na imagem toda');

  const rand = mulberry32(seed);
  const px = new Float32Array(count);
  const py = new Float32Array(count);
  for (let i = 0; i < count; ) {
    const x = rand() * width;
    const y = rand() * height;
    if (rand() * max < data[Math.floor(y) * width + Math.floor(x)]) {
      px[i] = x;
      py[i] = y;
      i++;
    }
  }

  // Baldes com lado de ~1,6 vez o espaçamento médio: o vizinho mais próximo está quase sempre a um balde de distância.
  const bucket = Math.max(4, Math.round(Math.sqrt(area / count) * 1.6));
  const bw = Math.ceil(width / bucket);
  const bh = Math.ceil(height / bucket);
  const sumX = new Float64Array(count);
  const sumY = new Float64Array(count);
  const sumW = new Float64Array(count);
  for (let pass = 0; pass < iterations; pass++) {
    const buckets: number[][] = Array.from({ length: bw * bh }, () => []);
    for (let i = 0; i < count; i++) {
      const bx = Math.min(bw - 1, Math.floor(px[i] / bucket));
      const by = Math.min(bh - 1, Math.floor(py[i] / bucket));
      buckets[by * bw + bx].push(i);
    }
    sumX.fill(0);
    sumY.fill(0);
    sumW.fill(0);
    for (let y = 0; y < height; y++) {
      const by = Math.floor(y / bucket);
      for (let x = 0; x < width; x++) {
        const weight = data[y * width + x];
        if (weight <= 0) continue;
        const bx = Math.floor(x / bucket);
        let best = -1;
        let bestD = Infinity;
        for (let reach = 1; reach <= 4 && best < 0; reach++) {
          for (let yy = Math.max(0, by - reach); yy <= Math.min(bh - 1, by + reach); yy++) {
            for (let xx = Math.max(0, bx - reach); xx <= Math.min(bw - 1, bx + reach); xx++) {
              for (const i of buckets[yy * bw + xx]) {
                const d = (px[i] - x - 0.5) ** 2 + (py[i] - y - 0.5) ** 2;
                if (d < bestD) {
                  bestD = d;
                  best = i;
                }
              }
            }
          }
        }
        if (best < 0) continue;
        sumX[best] += (x + 0.5) * weight;
        sumY[best] += (y + 0.5) * weight;
        sumW[best] += weight;
      }
    }
    for (let i = 0; i < count; i++) {
      if (sumW[i] > 0) {
        px[i] = sumX[i] / sumW[i];
        py[i] = sumY[i] / sumW[i];
      }
    }
  }

  const points = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    points[i * 2] = px[i];
    points[i * 2 + 1] = py[i];
  }
  return points;
}
