import { analyzeImage } from './analyze';
import type { RgbaImage } from './png';

type Rgba = [number, number, number, number];

function canvas(width: number, height: number, fill: Rgba): RgbaImage {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set(fill, i * 4);
  return { width, height, data };
}

function rect(image: RgbaImage, x0: number, y0: number, x1: number, y1: number, color: Rgba): void {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) image.data.set(color, (y * image.width + x) * 4);
}

const CLEAR: Rgba = [0, 0, 0, 0];
const WHITE: Rgba = [255, 255, 255, 255];
const BLACK: Rgba = [0, 0, 0, 255];
const DARK: Rgba = [40, 40, 40, 255];

describe('analyzeImage', () => {
  test('recorte pela transparência', () => {
    const image = canvas(20, 12, CLEAR);
    rect(image, 4, 3, 15, 8, DARK);
    const an = analyzeImage(image);
    expect(an.hasAlpha).toBe(true);
    expect(an.box).toEqual({ x0: 4, y0: 3, x1: 15, y1: 8 });
    expect(an.mask[5 * 20 + 10]).toBe(1);
    expect(an.mask[1 * 20 + 1]).toBe(0);
    expect(an.mask[5 * 20 + 16]).toBe(0);
  });

  test('recorte pelo fundo branco: o branco de dentro do carro continua sendo carro', () => {
    const image = canvas(20, 12, WHITE);
    rect(image, 4, 3, 15, 8, DARK);
    rect(image, 8, 5, 10, 6, WHITE);
    const an = analyzeImage(image);
    expect(an.hasAlpha).toBe(false);
    expect(an.box).toEqual({ x0: 4, y0: 3, x1: 15, y1: 8 });
    expect(an.mask[5 * 20 + 9]).toBe(1);
    expect(an.mask[0]).toBe(0);
    expect(an.mask[10 * 20 + 18]).toBe(0);
  });

  test('borda no degrau de luminância, e nada no meio de cada metade', () => {
    const image = canvas(40, 20, CLEAR);
    rect(image, 4, 2, 19, 17, BLACK);
    rect(image, 20, 2, 35, 17, WHITE);
    const an = analyzeImage(image);
    const row = 10 * 40;
    expect(Math.max(an.edge[row + 19], an.edge[row + 20])).toBeGreaterThan(0.5);
    expect(an.edge[row + 11]).toBeLessThan(0.05);
    expect(an.edge[row + 28]).toBeLessThan(0.05);
    // Fora do carro não há borda interna.
    expect(an.edge[row + 1]).toBe(0);
  });

  test('contorno forte na borda do recorte e zero longe dela', () => {
    const image = canvas(40, 20, CLEAR);
    rect(image, 10, 5, 29, 14, DARK);
    const an = analyzeImage(image);
    expect(an.rim[10 * 40 + 10]).toBeGreaterThan(0.5);
    expect(an.rim[10 * 40 + 20]).toBe(0);
    expect(an.rim[1 * 40 + 1]).toBe(0);
  });

  test('níveis de preto e branco pelos percentis do carro', () => {
    const image = canvas(40, 20, CLEAR);
    rect(image, 4, 2, 19, 17, BLACK);
    rect(image, 20, 2, 35, 17, WHITE);
    const an = analyzeImage(image);
    expect(an.black).toBeLessThan(0.1);
    expect(an.white).toBeGreaterThan(0.9);
    expect(an.lum[10 * 40 + 10]).toBeCloseTo(0);
    expect(an.lum[10 * 40 + 30]).toBeCloseTo(1);
  });

  test('imagem sem carro', () => {
    expect(() => analyzeImage(canvas(10, 10, CLEAR))).toThrow(/não encontrei o carro/);
    expect(() => analyzeImage(canvas(10, 10, WHITE))).toThrow(/não encontrei o carro/);
  });
});
