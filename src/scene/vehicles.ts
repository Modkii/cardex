/**
 * Os veículos da cena de pontos e a ordem em que um vira o outro (spec, seção 10).
 */
import { COORD_SCALE, DOT_COUNT, SIZE_SCALE, type SceneVehicleData } from './sceneConfig';

export interface SceneVehicle {
  /** Também é o nome da imagem em `cena/fontes/<id>.png` e do JSON gerado. */
  id: string;
  name: string;
  /** A classe do veículo, mostrada embaixo do nome. */
  classLabel: string;
}

/**
 * Os veículos da cena: o Jesko e o Bronco, os doze que o Gabriel mandou em
 * 2026-12-09, na ordem da lista dele, e os vinte e dois que ele mandou depois,
 * no mesmo dia, só com as fotos (nomes e classes são escolha do Claude, pelas
 * fotos). Desde 2026-12-09 a cena não segue mais esta ordem: ela é sorteada
 * (`shuffledOrder`). O Focus RS, de um pedido anterior, ainda não tem imagem e
 * fica de fora até ganhar uma.
 */
export const SCENE_CYCLE: readonly SceneVehicle[] = [
  { id: 'jesko', name: 'Koenigsegg Jesko', classLabel: 'Hipercarro' },
  { id: 'bronco', name: 'Ford Bronco', classLabel: 'Off-road' },
  { id: 'vantage', name: 'Aston Martin Vantage', classLabel: 'Esportivo' },
  { id: 'wrx-sti', name: 'Subaru WRX STI', classLabel: 'Sedã' },
  { id: 'gt-r', name: 'Nissan GT-R', classLabel: 'Esportivo' },
  { id: 'gt-63-s', name: 'Mercedes-AMG GT 63 S', classLabel: 'Sedã' },
  { id: 'cayenne', name: 'Porsche Cayenne', classLabel: 'SUV' },
  { id: 'gt3', name: 'Porsche 911 GT3', classLabel: 'Pista' },
  { id: 'divo', name: 'Bugatti Divo', classLabel: 'Hipercarro' },
  { id: 'huayra', name: 'Pagani Huayra', classLabel: 'Hipercarro' },
  { id: 'revuelto', name: 'Lamborghini Revuelto', classLabel: 'Supercarro' },
  { id: 'laferrari', name: 'Ferrari LaFerrari', classLabel: 'Hipercarro' },
  { id: 'p1', name: 'McLaren P1', classLabel: 'Hipercarro' },
  { id: 'wraith', name: 'Rolls-Royce Wraith', classLabel: 'Grã-turismo' },
  { id: 'one-1', name: 'Koenigsegg One:1', classLabel: 'Hipercarro' },
  { id: 'veyron', name: 'Bugatti Veyron', classLabel: 'Hipercarro' },
  { id: 'r8', name: 'Audi R8', classLabel: 'Supercarro' },
  { id: 'rs6-avant', name: 'Audi RS 6 Avant', classLabel: 'Perua' },
  { id: 'rx-7', name: 'Mazda RX-7', classLabel: 'Esportivo' },
  { id: 'amg-gt', name: 'Mercedes-AMG GT Coupé', classLabel: 'Esportivo' },
  { id: 'm8', name: 'BMW M8', classLabel: 'Grã-turismo' },
  { id: 'm4', name: 'BMW M4', classLabel: 'Esportivo' },
  { id: 'viper', name: 'Dodge Viper', classLabel: 'Esportivo' },
  { id: 'challenger', name: 'Dodge Challenger', classLabel: 'Muscle car' },
  { id: 'camaro', name: 'Chevrolet Camaro', classLabel: 'Muscle car' },
  { id: 'continental-gt', name: 'Bentley Continental GT', classLabel: 'Grã-turismo' },
  { id: 'civic-type-r', name: 'Honda Civic Type R', classLabel: 'Hatch' },
  { id: 'lfa', name: 'Lexus LFA', classLabel: 'Supercarro' },
  { id: 'valkyrie', name: 'Aston Martin Valkyrie', classLabel: 'Hipercarro' },
  { id: 'db5', name: 'Aston Martin DB5', classLabel: 'Clássico' },
  { id: 'ferrari-812', name: 'Ferrari 812 Superfast', classLabel: 'Grã-turismo' },
  { id: 'amg-one', name: 'Mercedes-AMG One', classLabel: 'Hipercarro' },
  { id: 'senna', name: 'McLaren Senna', classLabel: 'Pista' },
  { id: 'murcielago', name: 'Lamborghini Murciélago', classLabel: 'Supercarro' },
  { id: 'elise', name: 'Lotus Elise', classLabel: 'Roadster' },
  { id: 'purosangue', name: 'Ferrari Purosangue', classLabel: 'SUV' },
  { id: 'focus-rs', name: 'Ford Focus RS', classLabel: 'Hatch' },
];

/** Um veículo pronto para desenhar: os pontos já em unidades da cena. */
export interface LoadedVehicle extends SceneVehicle {
  /**
   * Trios x, y, tamanho, na ordem da troca. Num Float32Array porque a cena manda
   * os pontos de todos os veículos para a thread de UI ao abrir: um bloco de
   * memória vai de uma vez, e um array comum iria número a número.
   */
  dots: Float32Array;
  silhouette: SceneVehicleData['silhouette'];
}

/**
 * Junta o ciclo com os dados gerados: na ordem do ciclo, só os veículos que
 * já têm pontos. Dados fora do combinado (outra contagem, id desconhecido)
 * são erro, porque a troca ponto a ponto depende deles.
 */
export function loadVehicles(data: readonly SceneVehicleData[]): LoadedVehicle[] {
  for (const item of data) {
    if (!SCENE_CYCLE.some((v) => v.id === item.id)) {
      throw new Error(`Cena: o veículo "${item.id}" não está no ciclo.`);
    }
    if (item.count !== DOT_COUNT || item.dots.length !== DOT_COUNT * 3) {
      throw new Error(`Cena: o veículo "${item.id}" deveria ter ${DOT_COUNT} pontos. Rode npm run scene:build.`);
    }
  }
  const loaded: LoadedVehicle[] = [];
  for (const vehicle of SCENE_CYCLE) {
    const item = data.find((d) => d.id === vehicle.id);
    if (item === undefined) continue;
    const dots = new Float32Array(item.dots.length);
    for (let i = 0; i < dots.length; i++) dots[i] = item.dots[i] / (i % 3 === 2 ? SIZE_SCALE : COORD_SCALE);
    loaded.push({ ...vehicle, dots, silhouette: item.silhouette });
  }
  return loaded;
}

/** O índice do veículo com este id, ou undefined se ele não tem pontos gerados. */
export function vehicleIndex(vehicles: readonly LoadedVehicle[], id: string): number | undefined {
  const index = vehicles.findIndex((vehicle) => vehicle.id === id);
  return index < 0 ? undefined : index;
}

/**
 * Uma ordem sorteada dos veículos (os índices de 0 a `count - 1`, cada um uma vez).
 * Com `avoidFirst`, esse veículo não abre a ordem: na virada de uma rodada para a
 * outra, o mesmo carro não aparece duas vezes seguidas.
 */
export function shuffledOrder(count: number, random: () => number = Math.random, avoidFirst?: number): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  const pick = (n: number) => Math.min(n - 1, Math.floor(random() * n));
  for (let i = count - 1; i > 0; i--) {
    const j = pick(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (avoidFirst !== undefined && count > 1 && order[0] === avoidFirst) {
    const k = 1 + pick(count - 1);
    [order[0], order[k]] = [order[k], order[0]];
  }
  return order;
}

/**
 * O próximo veículo: segue a rodada e, quando ela acaba, começa outra com `shuffle`,
 * que recebe o último veículo mostrado para não abrir com ele.
 */
export function nextInOrder(
  order: readonly number[],
  position: number,
  shuffle: (avoidFirst: number) => number[],
): { order: readonly number[]; position: number } {
  if (position + 1 < order.length) return { order, position: position + 1 };
  return { order: shuffle(order[position]), position: 0 };
}
