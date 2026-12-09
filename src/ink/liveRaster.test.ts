import { DOT_TEXELS, createLiveRaster, rasterize } from './liveRaster';

function sum(pixels: Uint8ClampedArray): number {
  return pixels.reduce((total, value) => total + value, 0);
}

describe('createLiveRaster', () => {
  test('cada ponto de tinta tem dois texels de lado, e a imagem cobre a tela mais a margem', () => {
    const raster = createLiveRaster(390, 844, 10, 1.3);
    expect(DOT_TEXELS).toBe(2);
    expect(raster.texels).toBeCloseTo(2 / 1.3, 10);
    expect(raster.width).toBe(Math.ceil(410 * (2 / 1.3)));
    expect(raster.height).toBe(Math.ceil(864 * (2 / 1.3)));
    expect(raster.pixels.length).toBe(raster.width * raster.height);
  });

  test('uma tela vazia ou um ponto sem tamanho não quebram nada', () => {
    const raster = createLiveRaster(0, -5, 0, 0);
    expect(raster.width).toBe(1);
    expect(raster.height).toBe(1);
    expect(raster.texels).toBe(2);
  });
});

describe('rasterize', () => {
  // Pontos de 1 pt viram 2 texels por ponto de tela; sem margem, o ponto em (1, 1) cobre os texels 1 e 2.
  const raster = () => createLiveRaster(10, 10, 0, 1);

  test('um ponto alinhado aos texels é um quadradinho cheio de 2 × 2', () => {
    const r = raster();
    rasterize(r, [1], [1], 1);
    expect(sum(r.pixels)).toBe(4 * 255);
    for (const [x, y] of [[1, 1], [2, 1], [1, 2], [2, 2]]) expect(r.pixels[y! * r.width + x!]).toBe(255);
  });

  test('fora do alinhamento a mesma tinta se reparte entre os texels vizinhos', () => {
    const r = raster();
    rasterize(r, [1.25], [1.25], 1);
    // Meio texel para cada lado: 3 × 3 texels, com 1/2, 1 e 1/2 em cada direção.
    expect(Math.abs(sum(r.pixels) - 4 * 255)).toBeLessThanOrEqual(9);
    expect(r.pixels[2 * r.width + 2]).toBe(255);
    expect(r.pixels[1 * r.width + 1]).toBe(64);
    expect(r.pixels[1 * r.width + 2]).toBe(128);
  });

  test('tinta sobre tinta satura em 255', () => {
    const r = raster();
    rasterize(r, [1, 1, 1], [1, 1, 1], 3);
    expect(r.pixels[1 * r.width + 1]).toBe(255);
    expect(sum(r.pixels)).toBe(4 * 255);
  });

  test('só os primeiros `count` pontos entram, e cada desenho começa de uma imagem limpa', () => {
    const r = raster();
    rasterize(r, [1, 4], [1, 4], 2);
    rasterize(r, [4, 1], [4, 1], 1);
    expect(sum(r.pixels)).toBe(4 * 255);
    expect(r.pixels[8 * r.width + 8]).toBe(255);
  });

  test('pontos fora da imagem ou que não são números ficam de fora', () => {
    const r = raster();
    rasterize(r, [-3, 40, Number.NaN, 5, 1], [5, 5, 5, Number.POSITIVE_INFINITY, -40], 5);
    expect(sum(r.pixels)).toBe(0);
  });
});
