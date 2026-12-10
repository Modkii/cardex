import { DOT_COUNT, type SceneVehicleData } from './sceneConfig';
import { SCENE_DATA } from './data';
import { SCENE_CYCLE, loadVehicles, nextInOrder, shuffledOrder, vehicleIndex } from './vehicles';

/** Sorteio repetível para os testes (LCG simples), no lugar do Math.random. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const sorted = (order: readonly number[]) => [...order].sort((a, b) => a - b);
const identity = (count: number) => Array.from({ length: count }, (_, i) => i);

function fakeData(id: string, first: [number, number, number] = [200, 400, 85], count = DOT_COUNT): SceneVehicleData {
  const dots = new Array<number>(count * 3).fill(100);
  dots.splice(0, 3, ...first);
  return { id, count, dots, silhouette: { png: 'AAAA', x: 1, y: 2, width: 3, height: 4 } };
}

describe('ciclo da cena', () => {
  test('os veículos, na ordem que o Gabriel pediu: os dois primeiros, os doze e os vinte e dois de 2026-12-09 e o Focus RS, ainda sem imagem', () => {
    expect(SCENE_CYCLE.map((v) => [v.id, v.name, v.classLabel])).toEqual([
      ['jesko', 'Koenigsegg Jesko', 'Hipercarro'],
      ['bronco', 'Ford Bronco', 'Off-road'],
      ['vantage', 'Aston Martin Vantage', 'Esportivo'],
      ['wrx-sti', 'Subaru WRX STI', 'Sedã'],
      ['gt-r', 'Nissan GT-R', 'Esportivo'],
      ['gt-63-s', 'Mercedes-AMG GT 63 S', 'Sedã'],
      ['cayenne', 'Porsche Cayenne', 'SUV'],
      ['gt3', 'Porsche 911 GT3', 'Pista'],
      ['divo', 'Bugatti Divo', 'Hipercarro'],
      ['huayra', 'Pagani Huayra', 'Hipercarro'],
      ['revuelto', 'Lamborghini Revuelto', 'Supercarro'],
      ['laferrari', 'Ferrari LaFerrari', 'Hipercarro'],
      ['p1', 'McLaren P1', 'Hipercarro'],
      ['wraith', 'Rolls-Royce Wraith', 'Grã-turismo'],
      ['one-1', 'Koenigsegg One:1', 'Hipercarro'],
      ['veyron', 'Bugatti Veyron', 'Hipercarro'],
      ['r8', 'Audi R8', 'Supercarro'],
      ['rs6-avant', 'Audi RS 6 Avant', 'Perua'],
      ['rx-7', 'Mazda RX-7', 'Esportivo'],
      ['amg-gt', 'Mercedes-AMG GT Coupé', 'Esportivo'],
      ['m8', 'BMW M8', 'Grã-turismo'],
      ['m4', 'BMW M4', 'Esportivo'],
      ['viper', 'Dodge Viper', 'Esportivo'],
      ['challenger', 'Dodge Challenger', 'Muscle car'],
      ['camaro', 'Chevrolet Camaro', 'Muscle car'],
      ['continental-gt', 'Bentley Continental GT', 'Grã-turismo'],
      ['civic-type-r', 'Honda Civic Type R', 'Hatch'],
      ['lfa', 'Lexus LFA', 'Supercarro'],
      ['valkyrie', 'Aston Martin Valkyrie', 'Hipercarro'],
      ['db5', 'Aston Martin DB5', 'Clássico'],
      ['ferrari-812', 'Ferrari 812 Superfast', 'Grã-turismo'],
      ['amg-one', 'Mercedes-AMG One', 'Hipercarro'],
      ['senna', 'McLaren Senna', 'Pista'],
      ['murcielago', 'Lamborghini Murciélago', 'Supercarro'],
      ['elise', 'Lotus Elise', 'Roadster'],
      ['purosangue', 'Ferrari Purosangue', 'SUV'],
      ['focus-rs', 'Ford Focus RS', 'Hatch'],
    ]);
  });

});

describe('ordem aleatória da cena (pedido de 2026-12-09)', () => {
  test('shuffledOrder: cada veículo aparece uma vez, numa ordem sorteada', () => {
    for (let seed = 1; seed <= 20; seed++) expect(sorted(shuffledOrder(14, seeded(seed)))).toEqual(identity(14));
    const orders = new Set(Array.from({ length: 20 }, (_, seed) => shuffledOrder(14, seeded(seed + 1)).join(',')));
    expect(orders.size).toBeGreaterThan(15);
    expect(orders.has(identity(14).join(','))).toBe(false);
  });

  test('o primeiro carro também é sorteado: não abre sempre no mesmo', () => {
    const firsts = new Set(Array.from({ length: 40 }, (_, seed) => shuffledOrder(14, seeded(seed + 1))[0]));
    expect(firsts.size).toBeGreaterThan(5);
  });

  test('com avoidFirst, esse carro nunca abre a rodada (não repete na virada)', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const order = shuffledOrder(14, seeded(seed), 7);
      expect(order[0]).not.toBe(7);
      expect(sorted(order)).toEqual(identity(14));
    }
  });

  test('com um carro só, ou nenhum, não quebra', () => {
    expect(shuffledOrder(1, seeded(1), 0)).toEqual([0]);
    expect(shuffledOrder(0, seeded(1))).toEqual([]);
    // Um sorteio que devolvesse 1 (o Math.random não devolve, mas por segurança) não sai da lista.
    expect(sorted(shuffledOrder(5, () => 1))).toEqual(identity(5));
  });

  test('nextInOrder: segue a rodada; no fim, sorteia outra sem repetir o último carro', () => {
    const shuffle = jest.fn((avoidFirst: number) => [avoidFirst === 2 ? 0 : 2, 1, avoidFirst]);
    expect(nextInOrder([2, 0, 1], 0, shuffle)).toEqual({ order: [2, 0, 1], position: 1 });
    expect(nextInOrder([2, 0, 1], 1, shuffle)).toEqual({ order: [2, 0, 1], position: 2 });
    expect(shuffle).not.toHaveBeenCalled();
    // No último da rodada (o carro 1), a rodada nova é pedida sem o 1 na frente.
    expect(nextInOrder([2, 0, 1], 2, shuffle)).toEqual({ order: [2, 1, 1], position: 0 });
    expect(shuffle).toHaveBeenCalledWith(1);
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

describe('vehicleIndex', () => {
  test('acha o veículo pelo id e devolve undefined para um que não existe', () => {
    const vehicles = loadVehicles(SCENE_DATA);
    const index = vehicleIndex(vehicles, 'one-1');
    expect(index).toBeDefined();
    expect(vehicles[index as number].name).toBe('Koenigsegg One:1');
    expect(vehicleIndex(vehicles, 'nope')).toBeUndefined();
  });
});
