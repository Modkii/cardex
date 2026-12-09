import { SCENE_DATA } from './data';
import { COORD_SCALE, DOT_COUNT, SCENE_HEIGHT, SCENE_WIDTH } from './sceneConfig';
import { SCENE_CYCLE } from './vehicles';

// Confere o que `npm run scene:build` gravou: a troca ponto a ponto depende disto.
describe('dados gerados da cena', () => {
  test('o Jesko é o primeiro, e todo veículo gerado é do ciclo, na ordem do ciclo', () => {
    expect(SCENE_DATA[0]?.id).toBe('jesko');
    const order = SCENE_CYCLE.map((v) => v.id);
    const positions = SCENE_DATA.map((data) => order.indexOf(data.id));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(new Set(positions).size).toBe(positions.length);
  });

  test.each(SCENE_DATA.map((data) => [data.id, data] as const))('%s: 5.000 pontos dentro da cena', (_id, data) => {
    expect(data.count).toBe(DOT_COUNT);
    expect(data.dots).toHaveLength(DOT_COUNT * 3);
    let bad = 0;
    for (let i = 0; i < DOT_COUNT; i++) {
      const x = data.dots[i * 3];
      const y = data.dots[i * 3 + 1];
      const size = data.dots[i * 3 + 2];
      if (!Number.isInteger(x) || x < 0 || x > SCENE_WIDTH * COORD_SCALE) bad++;
      if (!Number.isInteger(y) || y < 0 || y > SCENE_HEIGHT * COORD_SCALE) bad++;
      if (!Number.isInteger(size) || size < 60 || size > 120) bad++;
    }
    expect(bad).toBe(0);
  });

  test.each(SCENE_DATA.map((data) => [data.id, data] as const))('%s: silhueta dentro da cena', (_id, data) => {
    const { silhouette } = data;
    expect(silhouette.png.length).toBeGreaterThan(100);
    expect(silhouette.x).toBeGreaterThanOrEqual(0);
    expect(silhouette.y).toBeGreaterThanOrEqual(0);
    expect(silhouette.x + silhouette.width).toBeLessThanOrEqual(SCENE_WIDTH);
    expect(silhouette.y + silhouette.height).toBeLessThanOrEqual(SCENE_HEIGHT);
  });
});
