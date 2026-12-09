import { PLATE_UNIT, WATER_SPAN, buildPlate, plateMargin, waterOrigin, type PlateSpec } from './buildPlate';
import { inkChain } from './chain';
import { ringChain } from './ringChain';

/** Uma chapa pequena e rala, para o teste ser rápido. */
const spec: PlateSpec = { id: 'teste', width: 200, height: 200, seed: 3, scale: 0.5, heroAt: 0.4, density: 3, dot: 1.3, gestures: 0 };

describe('buildPlate', () => {
  const plate = buildPlate(spec);

  test('a chapa leva a caixa, a escala e o ponto do pedido', () => {
    expect(plate).toMatchObject({ id: 'teste', width: 200, height: 200, scale: 0.5, dot: 1.3, unit: PLATE_UNIT });
  });

  test('os pontos vêm agrupados por gota, na ordem em que as gotas caem (a principal por último)', () => {
    const chain = inkChain({ width: 400, height: 400, seed: 3, heroAt: 0.4 });
    expect(plate.groups).toHaveLength((chain?.settled.length ?? 0) + 1);
    expect(plate.groups.reduce((sum, n) => sum + n, 0)).toBe(plate.count);
    // A principal é a maior gota e cai dentro da caixa: é dela a maior parte da tinta.
    expect(plate.groups[plate.groups.length - 1]).toBeGreaterThan(plate.count / plate.groups.length);
  });

  test('a margem gravada é a do balanço do portfólio, ou a que o pedido trouxer (a dos cards é outra)', () => {
    expect(plate.margin).toBe(plateMargin(spec));
    const wide = buildPlate({ ...spec, margin: 20 });
    expect(wide.margin).toBe(20);
    expect(plateMargin({ ...spec, margin: 20 })).toBe(20);
    expect(wide.count).toBeGreaterThanOrEqual(plate.count);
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

describe('buildPlate · anel', () => {
  const ring = buildPlate({ ...spec, id: 'anel', layout: 'ring', scale: 0.3, density: 6 });

  test('a corrente é a do anel, e a tinta da gota principal fica em volta do meio da caixa', () => {
    const chain = ringChain({ width: 200 / 0.3, height: 200 / 0.3 });
    expect(ring.groups).toHaveLength((chain?.settled.length ?? 0) + 1);
    const hero = ring.groups[ring.groups.length - 1] ?? 0;
    // A correnteza entorta o anel da principal, mas ele fica em volta do centro: tem tinta dela nos quatro lados.
    const sides = new Set<string>();
    for (let i = ring.count - hero; i < ring.count; i++) {
      const x = (ring.dots[i * 2] ?? 0) / PLATE_UNIT - 100;
      const y = (ring.dots[i * 2 + 1] ?? 0) / PLATE_UNIT - 100;
      sides.add(`${x < 0 ? 'esq' : 'dir'}-${y < 0 ? 'cima' : 'baixo'}`);
    }
    expect(sides.size).toBe(4);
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

  test('a chapa ao vivo para quando a página aparece: a corrente aberta, sem a gota principal, que fica anotada', () => {
    const live = buildPlate({ ...spec, live: true, margin: 48 });
    const chain = inkChain({ width: 400, height: 400, seed: 3, heroAt: 0.4 });
    if (chain === null) throw new Error('esperava uma corrente');
    expect(live.live).toEqual({
      hero: { x: chain.hero.x * 0.5, y: chain.hero.y * 0.5, scale: chain.hero.scale },
      water: waterOrigin(3),
      density: 3,
      seed: 3,
    });
    // A gota principal ainda não caiu: o último grupo, o dela, está vazio.
    expect(live.groups).toHaveLength(chain.settled.length + 1);
    expect(live.groups[live.groups.length - 1]).toBe(0);
    expect(live.count).toBeGreaterThan(0);
    expect(live.margin).toBe(48);
    expect(buildPlate(spec).live).toBeUndefined();
  });
});
