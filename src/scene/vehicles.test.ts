import { DOT_COUNT, type SceneVehicleData } from './sceneConfig';
import { SCENE_CYCLE, loadVehicles, nextIndex, positionLabel } from './vehicles';

function fakeData(id: string, first: [number, number, number] = [200, 400, 85], count = DOT_COUNT): SceneVehicleData {
  const dots = new Array<number>(count * 3).fill(100);
  dots.splice(0, 3, ...first);
  return { id, count, dots, silhouette: { png: 'AAAA', x: 1, y: 2, width: 3, height: 4 } };
}

describe('ciclo da cena', () => {
  test('os cinco veículos, na ordem que o Gabriel pediu', () => {
    expect(SCENE_CYCLE.map((v) => [v.id, v.name, v.classLabel])).toEqual([
      ['jesko', 'Koenigsegg Jesko', 'Hipercarro'],
      ['bronco', 'Ford Bronco', 'Off-road'],
      ['vantage', 'Aston Martin Vantage', 'Esportivo'],
      ['focus-rs', 'Ford Focus RS', 'Hatch'],
      ['gt-63-s', 'Mercedes-AMG GT 63 S', 'Sedã'],
    ]);
  });

  test('nextIndex dá a volta', () => {
    expect(nextIndex(0, 2)).toBe(1);
    expect(nextIndex(1, 2)).toBe(0);
    expect(nextIndex(4, 5)).toBe(0);
    expect(nextIndex(0, 1)).toBe(0);
  });

  test('positionLabel', () => {
    // Só a posição: a palavra "toque" saiu do rótulo (o toque continua trocando de veículo).
    expect(positionLabel(0, 2)).toBe('1 / 2');
    expect(positionLabel(4, 5)).toBe('5 / 5');
  });
});

describe('loadVehicles', () => {
  test('ordem do ciclo, só quem tem dados, pontos convertidos para a cena', () => {
    const loaded = loadVehicles([fakeData('gt-63-s'), fakeData('jesko')]);
    expect(loaded.map((v) => v.id)).toEqual(['jesko', 'gt-63-s']);
    expect(loaded[0].name).toBe('Koenigsegg Jesko');
    expect(loaded[1].classLabel).toBe('Sedã');
    expect(loaded[0].dots).toHaveLength(DOT_COUNT * 3);
    expect(loaded[0].dots.slice(0, 3)).toEqual([10, 20, 0.85]);
    expect(loaded[0].silhouette).toEqual({ png: 'AAAA', x: 1, y: 2, width: 3, height: 4 });
  });

  test('sem dados, ciclo vazio', () => {
    expect(loadVehicles([])).toEqual([]);
  });

  test('recusa veículo com outra contagem de pontos', () => {
    expect(() => loadVehicles([fakeData('jesko', [0, 0, 100], 4999)])).toThrow(/5000 pontos/);
    const short = fakeData('jesko');
    short.dots.pop();
    expect(() => loadVehicles([short])).toThrow(/5000 pontos/);
  });

  test('recusa veículo que não é do ciclo', () => {
    expect(() => loadVehicles([fakeData('fusca')])).toThrow(/não está no ciclo/);
  });
});
