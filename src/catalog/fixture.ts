import type { Catalog } from '../domain/types';

/**
 * Catálogo pequeno para testes. As marcas estão fora de ordem de propósito
 * (getBrands deve ordenar) e a coleção "mista" tem um id desconhecido de
 * propósito (deve ser ignorado).
 */
export const testCatalog: Catalog = {
  brands: [
    { id: 'porsche', name: 'Porsche', country: 'DE' },
    { id: 'lamborghini', name: 'Lamborghini', country: 'IT' },
    { id: 'ferrari', name: 'Ferrari', country: 'IT' },
  ],
  models: [
    {
      id: 'porsche-911',
      brandId: 'porsche',
      name: '911',
      generations: [
        {
          id: 'porsche-911-993',
          name: '993',
          years: '1994–1998',
          rarity: 'lendario',
          tags: ['anos-90', 'coupe'],
          specs: { hp: 272, zeroTo100: 5.6, topSpeedKmh: 270, unitsProduced: 68881 },
          fact: 'Último 911 refrigerado a ar.',
        },
        {
          id: 'porsche-911-996',
          name: '996',
          years: '1998–2004',
          rarity: 'raro',
          tags: ['anos-2000'],
          specs: { hp: 300 },
        },
        {
          id: 'porsche-911-992',
          name: '992',
          years: '2019–',
          rarity: 'comum',
          tags: ['atual'],
          specs: {},
        },
      ],
    },
    {
      id: 'porsche-cayman',
      brandId: 'porsche',
      name: 'Cayman',
      generations: [
        {
          id: 'porsche-cayman-987',
          name: '987',
          years: '2005–2012',
          rarity: 'comum',
          tags: ['anos-2000'],
          specs: { hp: 245 },
        },
      ],
    },
    {
      id: 'lamborghini-huracan',
      brandId: 'lamborghini',
      name: 'Huracán',
      generations: [
        {
          id: 'lamborghini-huracan-lp610',
          name: 'LP610-4',
          years: '2014–2019',
          rarity: 'epico',
          tags: ['v10'],
          specs: { hp: 610 },
        },
      ],
    },
    {
      id: 'lamborghini-diablo',
      brandId: 'lamborghini',
      name: 'Diablo',
      generations: [
        {
          id: 'lamborghini-diablo-vt',
          name: 'VT',
          years: '1993–1998',
          rarity: 'lendario',
          tags: ['anos-90', 'v12'],
          specs: { hp: 492 },
        },
      ],
    },
    {
      id: 'ferrari-f40',
      brandId: 'ferrari',
      name: 'F40',
      generations: [
        {
          id: 'ferrari-f40-f40',
          name: 'F40',
          years: '1987–1992',
          rarity: 'exotico',
          tags: ['anos-80'],
          specs: { hp: 478, unitsProduced: 1315 },
        },
      ],
    },
    {
      id: 'ferrari-laferrari',
      brandId: 'ferrari',
      name: 'LaFerrari',
      generations: [
        {
          id: 'ferrari-laferrari-laferrari',
          name: 'LaFerrari',
          years: '2013–2016',
          rarity: 'mitico',
          tags: ['hibrido'],
          specs: { hp: 963 },
        },
      ],
    },
  ],
  collections: [
    { id: 'anos-90', name: 'Esportivos dos anos 90', rule: { tag: 'anos-90' } },
    {
      id: 'mista',
      name: 'Coleção mista',
      rule: { tag: 'anos-90' },
      generationIds: ['porsche-911-993', 'lamborghini-huracan-lp610', 'id-que-nao-existe'],
    },
    {
      id: 'curada',
      name: 'Curada',
      generationIds: ['ferrari-f40-f40', 'nao-existe', 'ferrari-laferrari-laferrari'],
    },
    { id: 'vazia', name: 'Sem carros', rule: { tag: 'tag-sem-uso' } },
  ],
};

/**
 * O catálogo de teste depois de juntar versões: a versão `id` guarda os IDs das
 * que foram juntadas nela (`formerIds`). Cópia; o `testCatalog` não muda.
 */
export function catalogWithFormerIds(id: string, formerIds: string[]): Catalog {
  const copy = JSON.parse(JSON.stringify(testCatalog)) as Catalog;
  for (const model of copy.models) {
    for (const generation of model.generations) if (generation.id === id) generation.formerIds = formerIds;
  }
  return copy;
}
