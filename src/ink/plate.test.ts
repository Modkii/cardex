import { snoise3 } from './noise';
import { SHOWCASE_SWAY, plateFactor, plateOnScreen, plateRaster, portfolioSway, showcaseSway, type InkPlate } from './plate';
import { NOISE_SPEED } from './water';

/**
 * O balanço como o shader faz (`plateShader.ts`), numa grade da caixa do mostruário (390 × 330) ao
 * longo de 30 s: a velocidade média da tinta, em pontos de tela por segundo, e o maior deslocamento.
 */
function swayMotion(sway: { amplitude: number; scale: number; speed?: number }): { speed: number; reach: number } {
  const speed = sway.speed ?? 1;
  const offset = (x: number, y: number, seconds: number): [number, number] => {
    const z = seconds * NOISE_SPEED * speed * 0.6;
    const qx = x * sway.scale;
    const qy = y * sway.scale;
    return [sway.amplitude * snoise3(qx, qy, z), sway.amplitude * snoise3(qx + 41, qy + 41, z + 3)];
  };
  let total = 0;
  let n = 0;
  let reach = 0;
  for (let x = 0; x <= 390; x += 30) {
    for (let y = 0; y <= 330; y += 30) {
      for (let t = 0; t < 30; t += 0.5) {
        const [ax, ay] = offset(x, y, t);
        const [bx, by] = offset(x, y, t + 0.1);
        total += Math.hypot(bx - ax, by - ay) / 0.1;
        n++;
        reach = Math.max(reach, Math.hypot(ax, ay));
      }
    }
  }
  return { speed: total / n, reach };
}

/** Quatro pontos, em quartos de ponto de tela: canto, meio, fora por baixo e um pouco fora por cima. Duas gotas. */
const plate: InkPlate = {
  id: 'teste',
  width: 390,
  height: 900,
  scale: 0.5,
  dot: 1.3,
  unit: 4,
  margin: 12,
  count: 4,
  groups: [3, 1],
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

  test('a tinta de um card cobre o card inteiro, seja qual for o tamanho', () => {
    expect(plateFactor(plate, 1200, true)).toBeCloseTo(1200 / 390);
    expect(plateFactor(plate, 100, true)).toBeCloseTo(100 / 390);
  });
});

describe('portfolioSway', () => {
  test('o balanço do portfólio (18 px, ruído de 1/700 px) encolhe junto com a tinta', () => {
    expect(portfolioSway(1)).toEqual({ amplitude: 18, scale: 1 / 700 });
    const half = portfolioSway(0.5);
    expect(half.amplitude).toBe(9);
    expect(half.scale).toBeCloseTo(2 / 700);
  });
});

describe('showcaseSway', () => {
  test('a tinta do mostruário balança mais longe, em ondas menores e bem mais depressa que a do portfólio', () => {
    const base = portfolioSway(0.36);
    const sway = showcaseSway(0.36);
    expect(sway.amplitude).toBeCloseTo(base.amplitude * SHOWCASE_SWAY.amplitude, 9);
    expect(sway.scale).toBeCloseTo(base.scale * SHOWCASE_SWAY.detail, 9);
    expect(sway.speed).toBe(SHOWCASE_SWAY.speed);
  });

  test('não parece parada: anda uns 5 pontos por segundo (a do portfólio, menos de meio), sem ir longe demais', () => {
    expect(swayMotion(portfolioSway(0.36)).speed).toBeLessThan(0.5);
    const motion = swayMotion(showcaseSway(0.36));
    expect(motion.speed).toBeGreaterThan(3.5);
    expect(motion.speed).toBeLessThan(6.5);
    expect(motion.reach).toBeLessThan(14);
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

  test('os pontos vão para a imagem em texels, separados por gota; o que fica fora da caixa e da margem é cortado', () => {
    const raster = plateRaster(plate, { width: 390, height: 844 }, 1.5);
    expect(raster.groups).toHaveLength(2);
    // A primeira gota perde o ponto que ficou abaixo da caixa.
    expect(raster.groups[0]).toEqual([
      { x: 16.5, y: 16.5 },
      { x: 16.5 + 195 * 1.5, y: 16.5 + 450 * 1.5 },
    ]);
    // O ponto 10 pt acima e à esquerda da caixa ainda cabe na margem.
    expect(raster.groups[1]).toEqual([{ x: 1.5, y: 1.5 }]);
  });

  test('numa tela mais larga a chapa inteira cresce junto: posições, ponto e margem', () => {
    const k = 429 / 390;
    const raster = plateRaster(plate, { width: 429, height: 932 }, 1);
    expect(raster.dot).toBeCloseTo(1.3 * k);
    expect(raster.margin).toBe(Math.ceil((18 * 0.5 + 1.3) * k));
    expect(raster.groups[0]?.[1]?.x).toBeCloseTo(raster.margin + 195 * k);
    expect(raster.groups[0]?.[1]?.y).toBeCloseTo(raster.margin + 450 * k);
  });

  test('numa tela larga demais para a chapa esticar, ela fica no meio em vez de encostada à esquerda', () => {
    // A 1.200 pt a chapa para em 1,5×: 585 pt de largura, com 307,5 pt de cada lado.
    const raster = plateRaster(plate, { width: 1200, height: 800 }, 1);
    const side = (1200 - 390 * 1.5) / 2;
    expect(raster.groups[0]?.[0]?.x).toBeCloseTo(raster.margin + side);
    expect(raster.groups[0]?.[0]?.y).toBeCloseTo(raster.margin);
    expect(raster.groups[0]?.[1]?.x).toBeCloseTo(raster.margin + side + 195 * 1.5);
  });

  test('com outro balanço (o dos cards), a margem é a desse balanço mais um ponto', () => {
    const raster = plateRaster(plate, { width: 390, height: 844 }, 2, { sway: 4.2 });
    expect(raster.margin).toBe(Math.ceil(4.2 + 1.3));
    expect(raster.groups[0]?.[0]).toEqual({ x: 12, y: 12 });
  });

  test('cobrindo um card, a chapa estica até a largura dele, sem sobrar lado vazio', () => {
    const raster = plateRaster(plate, { width: 780, height: 1800 }, 1, { cover: true, sway: 0 });
    expect(raster.dot).toBeCloseTo(2.6);
    expect(raster.margin).toBe(3);
    expect(raster.groups[0]?.[1]).toEqual({ x: 3 + 390, y: 3 + 900 });
    // Com a chapa em dobro, o ponto de baixo agora cabe na caixa.
    expect(raster.groups[0]).toHaveLength(3);
  });
});

describe('plateOnScreen', () => {
  const plate = { id: 'p', width: 390, height: 960, scale: 0.45, dot: 1.3, unit: 4, margin: 48, count: 2, groups: [2], dots: [0, 0, 400, 800] };

  test('numa tela da largura da chapa, os pontos saem em pontos de tela, sem mudar de lugar', () => {
    const on = plateOnScreen(plate, 390);
    expect(Array.from(on.points)).toEqual([0, 0, 100, 200]);
    expect(on).toMatchObject({ factor: 1, side: 0, scale: 0.45 });
  });

  test('numa tela mais estreita a tinta encolhe junto, e o px do portfólio também', () => {
    const on = plateOnScreen(plate, 351);
    expect(on.factor).toBeCloseTo(0.9, 10);
    expect(on.scale).toBeCloseTo(0.405, 10);
    expect(on.points[2]).toBeCloseTo(90, 4);
    expect(on.points[3]).toBeCloseTo(180, 4);
  });

  test('numa tela larga demais a chapa para de crescer e fica no meio', () => {
    const on = plateOnScreen(plate, 1000);
    expect(on.factor).toBe(1.5);
    expect(on.side).toBeCloseTo((1000 - 585) / 2, 10);
    expect(on.points[0]).toBeCloseTo(207.5, 4);
  });
});

