import type { RgbaImage } from '../scene/png';

import { FLOOR, fitWithin, keepFirstBlock, toMonochrome, trim } from './monochrome';

type Pixel = [number, number, number, number];

/** Imagem a partir de linhas de pixels RGBA. */
function image(rows: Pixel[][]): RgbaImage {
  const height = rows.length;
  const width = rows[0].length;
  const data = new Uint8Array(width * height * 4);
  rows.flat().forEach((pixel, i) => data.set(pixel, i * 4));
  return { width, height, data };
}

const alphaAt = (img: RgbaImage, x: number, y: number) => img.data[(y * img.width + x) * 4 + 3];
const alphas = (img: RgbaImage) => Array.from({ length: img.width * img.height }, (_, i) => img.data[i * 4 + 3]);

const BLACK: Pixel = [0, 0, 0, 255];
const WHITE: Pixel = [255, 255, 255, 255];
const RED: Pixel = [200, 20, 30, 255];
const CLEAR: Pixel = [0, 0, 0, 0];

describe('toMonochrome', () => {
  test('logotipo de uma cor só fica inteiro, em branco (a cor vem do app)', () => {
    const out = toMonochrome(image([[BLACK, CLEAR, [40, 40, 40, 128]]]));
    expect(alphas(out)).toEqual([255, 0, 128]);
    expect(Array.from(out.data.slice(0, 3))).toEqual([255, 255, 255]);
  });

  test('em logotipo de duas cores, o escuro fica cheio e o claro vazado, mas sem sumir', () => {
    // Como a Bugatti: oval vermelho com letras brancas.
    const out = toMonochrome(image([[RED, WHITE, RED, WHITE]]));
    expect(alphaAt(out, 0, 0)).toBe(255);
    expect(alphaAt(out, 1, 0)).toBe(Math.round(255 * FLOOR));
  });

  test('um tom do meio fica no meio', () => {
    const out = toMonochrome(image([[BLACK, [128, 128, 128, 255], WHITE]]));
    expect(alphaAt(out, 1, 0)).toBeGreaterThan(Math.round(255 * FLOOR));
    expect(alphaAt(out, 1, 0)).toBeLessThan(255);
  });

  test('a borda meio transparente continua meio transparente', () => {
    const out = toMonochrome(image([[BLACK, WHITE, [0, 0, 0, 100]]]));
    expect(alphaAt(out, 2, 0)).toBe(100);
  });

  test('imagem toda transparente continua transparente', () => {
    expect(alphas(toMonochrome(image([[CLEAR, CLEAR]])))).toEqual([0, 0]);
  });
});

describe('trim', () => {
  test('corta a sobra transparente em volta, deixando a margem pedida', () => {
    const out = trim(
      image([
        [CLEAR, CLEAR, CLEAR, CLEAR, CLEAR],
        [CLEAR, CLEAR, BLACK, CLEAR, CLEAR],
        [CLEAR, CLEAR, BLACK, BLACK, CLEAR],
        [CLEAR, CLEAR, CLEAR, CLEAR, CLEAR],
      ]),
      0,
    );
    expect([out.width, out.height]).toEqual([2, 2]);
    expect(alphas(out)).toEqual([255, 0, 255, 255]);
    const padded = trim(image([[CLEAR, CLEAR, BLACK, CLEAR, CLEAR]]), 1);
    expect([padded.width, padded.height]).toEqual([3, 1]);
  });

  test('pixel quase transparente (resto de antisserrilhado) não conta como desenho', () => {
    const out = trim(image([[[0, 0, 0, 3], BLACK, CLEAR]]), 0);
    expect(out.width).toBe(1);
  });
});

describe('keepFirstBlock', () => {
  test('fica só com o primeiro bloco de cima, até a primeira linha vazia', () => {
    // Como a Mercedes: a estrela em cima, um vão e o nome embaixo.
    const out = keepFirstBlock(
      image([
        [CLEAR, CLEAR],
        [BLACK, CLEAR],
        [BLACK, BLACK],
        [CLEAR, CLEAR],
        [BLACK, BLACK],
      ]),
    );
    expect(out.height).toBe(3);
    expect(alphas(out)).toEqual([0, 0, 255, 0, 255, 255]);
  });

  test('sem vão, a imagem fica como está', () => {
    const img = image([[BLACK], [BLACK]]);
    expect(keepFirstBlock(img).height).toBe(2);
  });
});

describe('fitWithin', () => {
  test('reduz mantendo a proporção, com a média da transparência', () => {
    const out = fitWithin(
      image([
        [BLACK, CLEAR, BLACK, BLACK],
        [BLACK, CLEAR, BLACK, BLACK],
      ]),
      2,
      2,
    );
    expect([out.width, out.height]).toEqual([2, 1]);
    expect(alphas(out)).toEqual([128, 255]);
  });

  test('não aumenta imagem menor que o limite', () => {
    const img = image([[BLACK, CLEAR]]);
    expect(fitWithin(img, 100, 100)).toBe(img);
  });
});
