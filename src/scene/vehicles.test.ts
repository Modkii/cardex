import { DOT_COUNT, type SceneVehicleData } from './sceneConfig';
import { SCENE_CYCLE, loadVehicles, nextIndex, positionLabel } from './vehicles';

function fakeData(id: string, first: [number, number, number] = [200, 400, 85], count = DOT_COUNT): SceneVehicleData {
  const dots = new Array<number>(count * 3).fill(100);
  dots.splice(0, 3, ...first);
  return { id, count, dots, silhouette: { png: 'AAAA', x: 1, y: 2, width: 3, height: 4 } };
}

describe('ciclo da cena', () => {
  test('os veículos, na ordem que o Gabriel pediu: os dois primeiros, os doze de 2026-12-09 e o Focus RS, ainda sem imagem', () => {
    expect(SCENE_CYCLE.map((v) => [v.id, v.name, v.classLabel])).toEqual([
      ['jesko', 'Koenigsegg Jesko', 'Hipercarro'],
      ['bronco', 'Ford Bronco', 'Off-road'],
      ['vantage', 'Aston Martin Vantage', 'Esportivo'],
      ['wrx-sti', 'Subaru WRX STI', 'Sedã'],
      ['gt-r', 'Nissan GT-R', 'Esportivo'],
      ['gt-63-s', 'Mercedes-AMG GT 63 S', 'Sedã'],
      ['cayenne', 'Porsche Cayenne', 'SUV'],
      ['gt3-rs', 'Porsche 911 GT3 RS', 'Pista'],
      ['divo', 'Bugatti Divo', 'Hipercarro'],
      ['huayra', 'Pagani Huayra', 'Hipercarro'],
      ['revuelto', 'Lamborghini Revuelto', 'Supercarro'],
      ['laferrari', 'Ferrari LaFerrari', 'Hipercarro'],
      ['p1', 'McLaren P1', 'Hipercarro'],
      ['wraith', 'Rolls-Royce Wraith', 'Grã-turismo'],
      ['focus-rs', 'Ford Focus RS', 'Hatch'],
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
    const [x, y, size] = Array.from(loaded[0].dots.slice(0, 3));
    expect(x).toBeCloseTo(10, 4);
    expect(y).toBeCloseTo(20, 4);
    expect(size).toBeCloseTo(0.85, 4);
    expect(loaded[0].silhouette).toEqual({ png: 'AAAA', x: 1, y: 2, width: 3, height: 4 });
  });

  test('os pontos vêm num Float32Array: ao abrir, a cena manda um bloco de memória por veículo para a thread de UI, não 15.000 números um a um', () => {
    const loaded = loadVehicles([fakeData('jesko'), fakeData('bronco')]);
    for (const vehicle of loaded) expect(vehicle.dots).toBeInstanceOf(Float32Array);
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
