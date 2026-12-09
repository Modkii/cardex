/**
 * Da imagem de um carro aos dados que o app carrega: pontos na cena, na ordem
 * da troca, e a silhueta que esconde a tinta atrás do carro.
 */
import {
  COORD_SCALE,
  DOT_COUNT,
  PLACEMENT,
  SCENE_WIDTH,
  SIZE_SCALE,
  type SceneVehicleData,
} from '../../src/scene/sceneConfig';

import { analyzeImage } from './analyze';
import { encodePng, type RgbaImage } from './png';
import { densityAt, densityMap, stipple } from './stipple';

/**
 * Ordena os pontos (trios x, y, tamanho) em faixas verticais: por x, e dentro
 * de cada faixa por y. Com todos os veículos na mesma ordem, o ponto i de um
 * vai para o ponto i do outro sem atravessar a cena.
 */
export function orderForMorph(dots: number[], strips = 50): number[] {
  const count = dots.length / 3;
  const index = Array.from({ length: count }, (_, i) => i).sort((a, b) => dots[a * 3] - dots[b * 3] || a - b);
  const perStrip = Math.ceil(count / strips);
  const out: number[] = [];
  for (let start = 0; start < count; start += perStrip) {
    const strip = index.slice(start, start + perStrip).sort((a, b) => dots[a * 3 + 1] - dots[b * 3 + 1] || a - b);
    for (const i of strip) out.push(dots[i * 3], dots[i * 3 + 1], dots[i * 3 + 2]);
  }
  return out;
}

export function buildVehicleData(id: string, image: RgbaImage, count: number = DOT_COUNT, seed = 5): SceneVehicleData {
  const an = analyzeImage(image);
  const density = densityMap(an);
  const points = stipple(density, count, seed);

  // A caixa do carro cabe na área reservada, centrada, com a base no chão.
  const boxWidth = an.box.x1 - an.box.x0 + 1;
  const boxHeight = an.box.y1 - an.box.y0 + 1;
  const scale = Math.min(PLACEMENT.maxWidth / boxWidth, PLACEMENT.maxHeight / boxHeight);
  const originX = (SCENE_WIDTH - boxWidth * scale) / 2 - an.box.x0 * scale;
  const originY = PLACEMENT.baseY - (an.box.y1 + 1) * scale;

  const dots: number[] = [];
  for (let i = 0; i < count; i++) {
    const mx = points[i * 2];
    const my = points[i * 2 + 1];
    dots.push(
      originX + (mx / density.scale) * scale,
      originY + (my / density.scale) * scale,
      0.72 + 0.4 * Math.min(1, densityAt(density, mx, my)),
    );
  }
  const ordered = orderForMorph(dots);
  const quantized = ordered.map((v, i) => Math.round(v * (i % 3 === 2 ? SIZE_SCALE : COORD_SCALE)));

  // Silhueta: o recorte da caixa, em preto, com o alfa da imagem.
  const cut = new Uint8Array(boxWidth * boxHeight * 4);
  for (let y = 0; y < boxHeight; y++) {
    for (let x = 0; x < boxWidth; x++) {
      const src = (y + an.box.y0) * an.width + x + an.box.x0;
      cut[(y * boxWidth + x) * 4 + 3] = an.hasAlpha ? image.data[src * 4 + 3] : an.mask[src] * 255;
    }
  }
  const round = (v: number) => Math.round(v * 100) / 100;
  return {
    id,
    count,
    dots: quantized,
    silhouette: {
      png: encodePng({ width: boxWidth, height: boxHeight, data: cut }, 2).toString('base64'),
      x: round(originX + an.box.x0 * scale),
      y: round(originY + an.box.y0 * scale),
      width: round(boxWidth * scale),
      height: round(boxHeight * scale),
    },
  };
}
