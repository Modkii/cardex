import { inkParams, inkState, waterDrops } from './inkDots';
import { INK_SKSL, buildInkUniforms, hexToRgba } from './inkShader';

describe('hexToRgba', () => {
  test('converte #RRGGBB para 0–1 com alfa 1', () => {
    expect(hexToRgba('#FFFFFF')).toEqual([1, 1, 1, 1]);
    expect(hexToRgba('#000000')).toEqual([0, 0, 0, 1]);
    const [r, g, b, a] = hexToRgba('#3D7BFF');
    expect(r).toBeCloseTo(0x3d / 255);
    expect(g).toBeCloseTo(0x7b / 255);
    expect(b).toBe(1);
    expect(a).toBe(1);
  });
});

describe('buildInkUniforms', () => {
  const params = inkParams(1);
  const drops = waterDrops({ intensity: 1, seed: 5 });
  const base = {
    params,
    drops,
    state: inkState(Number.POSITIVE_INFINITY, drops),
    time: 2.5,
    center: { x: 100, y: 150 },
    radius: 180,
    colors: ['#3D7BFF', '#9B5CFF', '#E8B23A', '#D7263D'],
    seed: 7,
    animated: true,
  };

  test('achata gotas e cores no tamanho fixo do shader', () => {
    const u = buildInkUniforms(base);
    expect(u.u_drops).toHaveLength(16);
    expect(u.u_colors).toHaveLength(16);
    expect(u.u_dropCount).toBe(4);
    expect(u.u_colorCount).toBe(4);
    expect(u.u_center).toEqual([100, 150]);
    expect(u.u_spread).toBe(1);
  });

  test('uma cor só preenche as 4 posições com a mesma cor', () => {
    const u = buildInkUniforms({ ...base, colors: ['#8C8C8C'] });
    expect(u.u_colorCount).toBe(1);
    expect(u.u_colors).toEqual([...hexToRgba('#8C8C8C'), ...hexToRgba('#8C8C8C'), ...hexToRgba('#8C8C8C'), ...hexToRgba('#8C8C8C')]);
  });

  test('menos gotas → entradas restantes zeradas', () => {
    const two = waterDrops({ intensity: 0.15, seed: 5 });
    const u = buildInkUniforms({ ...base, drops: two, state: inkState(Number.POSITIVE_INFINITY, two) });
    expect(u.u_dropCount).toBe(2);
    expect((u.u_drops as number[]).slice(8)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });

  test('sem animação o balanço é zero e o tempo infinito vira 0', () => {
    const u = buildInkUniforms({ ...base, animated: false, time: Number.POSITIVE_INFINITY });
    expect(u.u_sway).toBe(0);
    expect(u.u_time).toBe(0);
  });

  test('por padrão o balanço e a borda do ponto são os dos cards', () => {
    const u = buildInkUniforms(base);
    expect(u.u_sway).toBeCloseTo(params.sway * 180);
    expect(u.u_swayScale).toBeCloseTo(1 / 120);
    expect(u.u_edge).toBe(0.6);
  });

  test('o fundo passa o balanço do portfólio em px e a borda do ponto na escala do canvas', () => {
    const u = buildInkUniforms({ ...base, sway: { amplitude: 18, scale: 1 / 700 }, edge: 0.3 });
    expect(u.u_sway).toBe(18);
    expect(u.u_swayScale).toBeCloseTo(1 / 700);
    expect(u.u_edge).toBe(0.3);
    // Parado, o balanço some mesmo quando vem em px.
    expect(buildInkUniforms({ ...base, sway: { amplitude: 18, scale: 1 / 700 }, animated: false }).u_sway).toBe(0);
  });

  test('o shader declara todo uniform que montamos', () => {
    for (const name of Object.keys(buildInkUniforms(base))) {
      expect(INK_SKSL).toMatch(new RegExp(`uniform\\s+\\w+\\s+${name}\\b`));
    }
  });
});
