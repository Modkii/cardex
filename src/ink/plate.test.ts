import { plateFactor, plateRaster, type InkPlate } from './plate';

/** Quatro pontos, em quartos de ponto de tela: canto, meio, fora por baixo e um pouco fora por cima. */
const plate: InkPlate = {
  id: 'teste',
  width: 390,
  height: 900,
  scale: 0.5,
  dot: 1.3,
  unit: 4,
  count: 4,
  dots: [0, 0, 780, 1800, 1560, 3600, -40, -40],
};

describe('plateFactor', () => {
  test('a chapa acompanha a largura da tela', () => {
    expect(plateFactor(plate, 390)).toBe(1);
    expect(plateFactor(plate, 430)).toBeCloseTo(430 / 390);
    expect(plateFactor(plate, 375)).toBeCloseTo(375 / 390);
  });

  test('em telas muito largas ou muito estreitas ela para de esticar, para o ponto não virar borrão nem sumir', () => {
    expect(plateFactor(plate, 1200)).toBe(1.5);
    expect(plateFactor(plate, 100)).toBe(0.75);
  });
});

describe('plateRaster', () => {
  test('a imagem cobre a caixa mais uma margem para o balanço, na resolução pedida', () => {
    const raster = plateRaster(plate, { width: 390, height: 844 }, 1.5);
    // Margem: os 18 px de balanço do portfólio, encolhidos com a tinta, mais um ponto.
    expect(raster.margin).toBe(11);
    expect(raster.width).toBe(Math.ceil((390 + 22) * 1.5));
    expect(raster.height).toBe(Math.ceil((844 + 22) * 1.5));
    expect(raster.dot).toBeCloseTo(1.3 * 1.5);
  });

  test('os pontos vão para a imagem em texels; o que fica fora da caixa e da margem é cortado', () => {
    const raster = plateRaster(plate, { width: 390, height: 844 }, 1.5);
    expect(raster.points).toHaveLength(3);
    expect(raster.points[0]).toEqual({ x: 16.5, y: 16.5 });
    expect(raster.points[1]).toEqual({ x: 16.5 + 195 * 1.5, y: 16.5 + 450 * 1.5 });
    // O ponto 10 pt acima e à esquerda da caixa ainda cabe na margem.
    expect(raster.points[2]).toEqual({ x: 1.5, y: 1.5 });
  });

  test('numa tela mais larga a chapa inteira cresce junto: posições, ponto e margem', () => {
    const k = 429 / 390;
    const raster = plateRaster(plate, { width: 429, height: 932 }, 1);
    expect(raster.dot).toBeCloseTo(1.3 * k);
    expect(raster.margin).toBe(Math.ceil((18 * 0.5 + 1.3) * k));
    expect(raster.points[1]?.x).toBeCloseTo(raster.margin + 195 * k);
    expect(raster.points[1]?.y).toBeCloseTo(raster.margin + 450 * k);
  });

  test('numa tela larga demais para a chapa esticar, ela fica no meio em vez de encostada à esquerda', () => {
    // A 1.200 pt a chapa para em 1,5×: 585 pt de largura, com 307,5 pt de cada lado.
    const raster = plateRaster(plate, { width: 1200, height: 800 }, 1);
    const side = (1200 - 390 * 1.5) / 2;
    expect(raster.points[0]?.x).toBeCloseTo(raster.margin + side);
    expect(raster.points[0]?.y).toBeCloseTo(raster.margin);
    expect(raster.points[1]?.x).toBeCloseTo(raster.margin + side + 195 * 1.5);
  });
});
