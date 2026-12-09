import { COORD_SCALE, PLACEMENT } from '../../src/scene/sceneConfig';

import { buildVehicleData, orderForMorph } from './buildVehicle';
import { decodePng, type RgbaImage } from './png';

/** 180 × 100 transparente com um retângulo opaco de 140 × 60 em (20, 20). */
function boxImage(): RgbaImage {
  const width = 180;
  const height = 100;
  const data = new Uint8Array(width * height * 4);
  for (let y = 20; y < 80; y++) {
    for (let x = 20; x < 160; x++) {
      const v = x < 90 ? 30 : 220;
      data.set([v, v, v, 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

describe('orderForMorph', () => {
  test('mantém os mesmos pontos', () => {
    const dots = [5, 1, 1, 3, 9, 2, 8, 4, 3, 1, 7, 4, 6, 2, 5, 2, 8, 6, 7, 3, 7, 4, 6, 8];
    const ordered = orderForMorph(dots, 2);
    const triples = (a: number[]) =>
      Array.from({ length: a.length / 3 }, (_, i) => a.slice(i * 3, i * 3 + 3).join(',')).sort();
    expect(ordered).toHaveLength(dots.length);
    expect(triples(ordered)).toEqual(triples(dots));
  });

  test('faixas por x, e dentro da faixa por y', () => {
    // 8 pontos, 2 faixas: os 4 de menor x primeiro, cada faixa em y crescente.
    const dots = [5, 1, 1, 3, 9, 2, 8, 4, 3, 1, 7, 4, 6, 2, 5, 2, 8, 6, 7, 3, 7, 4, 6, 8];
    const ordered = orderForMorph(dots, 2);
    const xs = Array.from({ length: 8 }, (_, i) => ordered[i * 3]);
    const ys = Array.from({ length: 8 }, (_, i) => ordered[i * 3 + 1]);
    expect([...xs.slice(0, 4)].sort()).toEqual([1, 2, 3, 4]);
    expect([...xs.slice(4)].sort()).toEqual([5, 6, 7, 8]);
    expect(ys.slice(0, 4)).toEqual([...ys.slice(0, 4)].sort((a, b) => a - b));
    expect(ys.slice(4)).toEqual([...ys.slice(4)].sort((a, b) => a - b));
  });
});

describe('buildVehicleData', () => {
  const data = buildVehicleData('teste', boxImage(), 400);

  test('contagem exata e inteiros', () => {
    expect(data.id).toBe('teste');
    expect(data.count).toBe(400);
    expect(data.dots).toHaveLength(1200);
    expect(data.dots.every((v) => Number.isInteger(v))).toBe(true);
  });

  test('o carro fica centrado, com a largura máxima e a base no chão', () => {
    let minX = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < data.count; i++) {
      minX = Math.min(minX, data.dots[i * 3] / COORD_SCALE);
      maxX = Math.max(maxX, data.dots[i * 3] / COORD_SCALE);
      maxY = Math.max(maxY, data.dots[i * 3 + 1] / COORD_SCALE);
    }
    expect(minX).toBeGreaterThan(20 - 3);
    expect(maxX).toBeLessThan(370 + 3);
    expect(maxX - minX).toBeGreaterThan(PLACEMENT.maxWidth - 6);
    // O contorno pode passar até ~1 pixel da imagem para fora do recorte; aqui 1 pixel = 2,5 na cena.
    expect(maxY).toBeLessThanOrEqual(PLACEMENT.baseY + 3);
    expect(maxY).toBeGreaterThan(PLACEMENT.baseY - 4);
  });

  test('tamanho dos pontos dentro da faixa', () => {
    for (let i = 0; i < data.count; i++) {
      expect(data.dots[i * 3 + 2]).toBeGreaterThanOrEqual(72);
      expect(data.dots[i * 3 + 2]).toBeLessThanOrEqual(112);
    }
  });

  test('silhueta: o recorte em preto, na mesma posição do carro', () => {
    const { silhouette } = data;
    expect(silhouette.x).toBeCloseTo(20, 1);
    expect(silhouette.width).toBeCloseTo(350, 1);
    expect(silhouette.y + silhouette.height).toBeCloseTo(PLACEMENT.baseY, 1);
    const png = decodePng(Buffer.from(silhouette.png, 'base64'));
    expect(png.width).toBe(140);
    expect(png.height).toBe(60);
    const center = (30 * 140 + 70) * 4;
    expect(Array.from(png.data.slice(center, center + 4))).toEqual([0, 0, 0, 255]);
  });

  test('é determinístico', () => {
    expect(JSON.stringify(buildVehicleData('teste', boxImage(), 400))).toBe(JSON.stringify(data));
  });
});
