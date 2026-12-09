import { analyzeImage } from './analyze';
import type { RgbaImage } from './png';
import { densityAt, densityMap, stipple, type DensityMap } from './stipple';

function map(width: number, height: number, value: (x: number, y: number) => number): DensityMap {
  const data = new Float32Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data[y * width + x] = value(x, y);
  return { width, height, scale: 1, data };
}

describe('stipple', () => {
  test('devolve exatamente a contagem pedida, só onde há densidade', () => {
    const density = map(60, 40, (x, y) => (x >= 10 && x < 50 && y >= 8 && y < 32 ? 1 : 0));
    const points = stipple(density, 300, 5);
    expect(points.length).toBe(600);
    for (let i = 0; i < 300; i++) {
      expect(points[i * 2]).toBeGreaterThanOrEqual(9);
      expect(points[i * 2]).toBeLessThanOrEqual(51);
      expect(points[i * 2 + 1]).toBeGreaterThanOrEqual(7);
      expect(points[i * 2 + 1]).toBeLessThanOrEqual(33);
    }
  });

  test('põe mais pontos onde a densidade é maior', () => {
    const density = map(60, 40, (x) => (x < 30 ? 1 : 0.25));
    const points = stipple(density, 400, 5);
    let left = 0;
    for (let i = 0; i < 400; i++) if (points[i * 2] < 30) left++;
    expect(left / 400).toBeGreaterThan(0.7);
    expect(left).toBeLessThan(400);
  });

  test('a mesma semente dá os mesmos pontos, e outra semente dá outros', () => {
    const density = map(40, 40, () => 1);
    const a = stipple(density, 100, 7);
    expect(Array.from(stipple(density, 100, 7))).toEqual(Array.from(a));
    expect(Array.from(stipple(density, 100, 8))).not.toEqual(Array.from(a));
  });

  test('os pontos se afastam uns dos outros', () => {
    const density = map(40, 40, () => 1);
    const points = stipple(density, 100, 5);
    let nearest = Infinity;
    for (let i = 0; i < 100; i++) {
      for (let j = i + 1; j < 100; j++) {
        nearest = Math.min(nearest, Math.hypot(points[i * 2] - points[j * 2], points[i * 2 + 1] - points[j * 2 + 1]));
      }
    }
    // Espalhados por igual ficariam a 4 de distância; sorteados ao acaso, alguns ficam colados.
    expect(nearest).toBeGreaterThan(2);
  });

  test('mapa sem densidade', () => {
    expect(() => stipple(map(10, 10, () => 0), 10, 1)).toThrow(/sem área para pontilhar/);
  });
});

describe('densityMap', () => {
  const image: RgbaImage = (() => {
    const width = 40;
    const height = 20;
    const data = new Uint8Array(width * height * 4);
    for (let y = 2; y <= 17; y++) {
      for (let x = 4; x <= 35; x++) data.set(x < 20 ? [20, 20, 20, 255] : [240, 240, 240, 255], (y * width + x) * 4);
    }
    return { width, height, data };
  })();

  test('mais densidade no lado claro, nenhuma longe do carro', () => {
    const density = densityMap(analyzeImage(image));
    expect(density.scale).toBe(2);
    expect(density.width).toBe(80);
    expect(density.height).toBe(40);
    const mean = (x0: number, x1: number) => {
      let sum = 0;
      let n = 0;
      for (let y = 6; y <= 13; y++) for (let x = x0; x <= x1; x++) (sum += densityAt(density, x * 2, y * 2)), n++;
      return sum / n;
    };
    expect(mean(24, 31)).toBeGreaterThan(mean(8, 15) * 3);
    expect(mean(8, 15)).toBeGreaterThan(0);
    expect(densityAt(density, 1, 1)).toBe(0);
    expect(densityAt(density, 78, 38)).toBe(0);
  });

  test('o contorno do recorte é denso', () => {
    const density = densityMap(analyzeImage(image));
    // Borda esquerda do carro (x = 4 na imagem), lado escuro.
    expect(densityAt(density, 4 * 2 + 1, 10 * 2)).toBeGreaterThan(densityAt(density, 12 * 2, 10 * 2) * 3);
  });
});
