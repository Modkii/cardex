import { PLATE_UNIT, WATER_SPAN, buildPlate, plateMargin, waterOrigin, type PlateSpec } from './buildPlate';
import { PLATE_SPECS } from './plateSpecs';

/** Uma chapa pequena e rala, para o teste ser rápido. */
const spec: PlateSpec = { id: 'teste', width: 200, height: 200, seed: 3, scale: 0.5, heroAt: 0.4, density: 3, dot: 1.3, gestures: 0 };

describe('buildPlate', () => {
  const plate = buildPlate(spec);

  test('a chapa leva a caixa, a escala e o ponto do pedido', () => {
    expect(plate).toMatchObject({ id: 'teste', width: 200, height: 200, scale: 0.5, dot: 1.3, unit: PLATE_UNIT });
  });

  test('os pontos são inteiros, em quartos de ponto de tela, dentro da caixa mais a margem do balanço', () => {
    expect(plate.count).toBeGreaterThan(200);
    expect(plate.dots).toHaveLength(plate.count * 2);
    const margin = plateMargin(spec);
    expect(margin).toBe(Math.ceil(18 * 0.5 + 1.3) + 1);
    for (let i = 0; i < plate.count; i++) {
      const x = plate.dots[i * 2] ?? NaN;
      const y = plate.dots[i * 2 + 1] ?? NaN;
      expect(Number.isInteger(x)).toBe(true);
      expect(Number.isInteger(y)).toBe(true);
      expect(x).toBeGreaterThanOrEqual(-margin * PLATE_UNIT);
      expect(x).toBeLessThanOrEqual((200 + margin) * PLATE_UNIT);
      expect(y).toBeGreaterThanOrEqual(-margin * PLATE_UNIT);
      expect(y).toBeLessThanOrEqual((200 + margin) * PLATE_UNIT);
    }
  });

  test('a mesma semente dá a mesma chapa; outra semente, outra', () => {
    expect(buildPlate(spec)).toEqual(plate);
    expect(buildPlate({ ...spec, seed: 4 }).dots).not.toEqual(plate.dots);
  });

  test('a densidade é em pontos de tela: dobrar a densidade dobra, mais ou menos, os pontos', () => {
    const dense = buildPlate({ ...spec, density: 6 });
    expect(dense.count / plate.count).toBeGreaterThan(1.7);
    expect(dense.count / plate.count).toBeLessThan(2.3);
  });

  test('cada gesto depois de a página abrir marmoriza mais a tinta', () => {
    const stirred = buildPlate({ ...spec, gestures: 1 });
    expect(stirred.dots).not.toEqual(plate.dots);
  });
});

describe('waterOrigin', () => {
  test('cada semente põe a caixa num trecho da água do portfólio, sempre o mesmo', () => {
    const spots = [1, 2, 3, 15, 21].map(waterOrigin);
    for (const spot of spots) {
      expect(spot.x).toBeGreaterThanOrEqual(0);
      expect(spot.x).toBeLessThan(WATER_SPAN);
      expect(spot.y).toBeGreaterThanOrEqual(0);
      expect(spot.y).toBeLessThan(WATER_SPAN);
    }
    expect(waterOrigin(15)).toEqual(spots[3]);
    // Trechos longe um do outro (o fluxo muda em centenas de px): composições diferentes.
    for (let a = 0; a < spots.length; a++) {
      for (let b = a + 1; b < spots.length; b++) {
        const dx = (spots[a]?.x ?? 0) - (spots[b]?.x ?? 0);
        const dy = (spots[a]?.y ?? 0) - (spots[b]?.y ?? 0);
        expect(Math.hypot(dx, dy)).toBeGreaterThan(300);
      }
    }
  });
});

describe('PLATE_SPECS', () => {
  test('as três chapas do app: os fundos do Perfil e da Coleção e o céu da vitrine', () => {
    expect(PLATE_SPECS.map((s) => s.id).sort()).toEqual(['ceu', 'colecao', 'perfil']);
    for (const s of PLATE_SPECS) {
      expect(s.width).toBe(390);
      // Tinta mais densa que a do portfólio no celular, do tamanho da do desktop.
      expect(s.density).toBe(36);
      expect(s.scale).toBeGreaterThan(0);
      expect(s.scale).toBeLessThanOrEqual(1);
    }
  });
});
