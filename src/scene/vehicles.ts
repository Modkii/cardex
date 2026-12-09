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
 * O ciclo que o Gabriel escolheu: cada toque leva ao próximo, e o último volta
 * ao primeiro. Depois do Jesko e do Bronco vêm os doze que ele mandou em
 * 2026-12-09, na ordem da lista dele. O Focus RS, de um pedido anterior, ainda
 * não tem imagem e fica de fora até ganhar uma.
 */
export const SCENE_CYCLE: readonly SceneVehicle[] = [
  { id: 'jesko', name: 'Koenigsegg Jesko', classLabel: 'Hipercarro' },
  { id: 'bronco', name: 'Ford Bronco', classLabel: 'Off-road' },
  { id: 'vantage', name: 'Aston Martin Vantage', classLabel: 'Esportivo' },
  { id: 'wrx-sti', name: 'Subaru WRX STI', classLabel: 'Sedã' },
  { id: 'gt-r', name: 'Nissan GT-R', classLabel: 'Esportivo' },
  { id: 'gt-63-s', name: 'Mercedes-AMG GT 63 S', classLabel: 'Sedã' },
  { id: 'cayenne', name: 'Porsche Cayenne', classLabel: 'SUV' },
  { id: 'gt3-rs', name: 'Porsche 911 GT3 RS', classLabel: 'Pista' },
  { id: 'divo', name: 'Bugatti Divo', classLabel: 'Hipercarro' },
  { id: 'huayra', name: 'Pagani Huayra', classLabel: 'Hipercarro' },
  { id: 'revuelto', name: 'Lamborghini Revuelto', classLabel: 'Supercarro' },
  { id: 'laferrari', name: 'Ferrari LaFerrari', classLabel: 'Hipercarro' },
  { id: 'p1', name: 'McLaren P1', classLabel: 'Hipercarro' },
  { id: 'wraith', name: 'Rolls-Royce Wraith', classLabel: 'Grã-turismo' },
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

/** O próximo veículo do ciclo; depois do último vem o primeiro. */
export function nextIndex(index: number, count: number): number {
  return count > 0 ? (index + 1) % count : 0;
}

/** O rótulo do canto da cena, ex.: "1 / 5". */
export function positionLabel(index: number, count: number): string {
  return `${index + 1} / ${count}`;
}
