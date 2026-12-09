import type { Catalog, Generation } from '../domain/types';
import { catalogWithFormerIds, testCatalog } from './fixture';
import { generationTitle, searchCatalog } from './search';

const gen = (id: string, name: string): Generation => ({ id, name, years: '2020–', rarity: 'comum', tags: [], specs: {} });

/** Três versões em que "rs" aparece dentro de "Porsche": a busca antiga não sabia qual era o RS. */
const gt3Catalog: Catalog = {
  brands: [{ id: 'porsche', name: 'Porsche', country: 'DE' }],
  models: [
    {
      id: 'porsche-911',
      brandId: 'porsche',
      name: '911',
      generations: [gen('gt3', '992 GT3'), gen('gt3-touring', '992 GT3 Touring'), gen('gt3-rs', '992 GT3 RS')],
    },
  ],
  collections: [],
};

const ids = (result: ReturnType<typeof searchCatalog>) => result.generations.map((ref) => ref.generation.id);

describe('searchCatalog', () => {
  test('busca vazia não devolve nada', () => {
    expect(searchCatalog(testCatalog, '')).toEqual({ brands: [], generations: [], totalGenerations: 0 });
    expect(searchCatalog(testCatalog, '   ')).toEqual({ brands: [], generations: [], totalGenerations: 0 });
  });

  test('acha a marca pelo começo do nome, sem acento nem caixa', () => {
    expect(searchCatalog(testCatalog, 'LAMBO').brands.map((b) => b.id)).toEqual(['lamborghini']);
    expect(searchCatalog(testCatalog, 'ferr').brands.map((b) => b.id)).toEqual(['ferrari']);
  });

  test('a busca pela marca também traz os carros dela', () => {
    expect(ids(searchCatalog(testCatalog, 'ferrari'))).toEqual(['ferrari-f40-f40', 'ferrari-laferrari-laferrari']);
  });

  test('acha o carro pelo modelo ou pela versão, com acento e caixa diferentes', () => {
    expect(ids(searchCatalog(testCatalog, 'HURACÁN'))).toEqual(['lamborghini-huracan-lp610']);
    expect(ids(searchCatalog(testCatalog, 'lp610'))).toEqual(['lamborghini-huracan-lp610']);
  });

  test('todos os termos precisam aparecer; marca + versão não devolve a marca sozinha', () => {
    const result = searchCatalog(testCatalog, 'porsche 993');
    expect(ids(result)).toEqual(['porsche-911-993']);
    expect(result.brands).toEqual([]);
    expect(searchCatalog(testCatalog, 'porsche huracan').generations).toEqual([]);
  });

  test('termo no começo de uma palavra vem antes de pedaço de palavra ("rs" dentro de "Porsche")', () => {
    expect(ids(searchCatalog(gt3Catalog, 'gt3 rs'))).toEqual(['gt3-rs', 'gt3', 'gt3-touring']);
  });

  test('acha o carro pelos IDs das versões juntadas nele, depois dos que casam pelo nome', () => {
    const merged = catalogWithFormerIds('porsche-911-993', ['porsche-911-992-gt3']);
    expect(ids(searchCatalog(merged, '992'))).toEqual(['porsche-911-992', 'porsche-911-993']);
    expect(ids(searchCatalog(merged, 'gt3'))).toEqual(['porsche-911-993']);
  });

  test('em empate vale a ordem do catálogo', () => {
    expect(ids(searchCatalog(testCatalog, '911'))).toEqual(['porsche-911-993', 'porsche-911-996', 'porsche-911-992']);
  });

  test('corta no limite e diz quantos carros casaram', () => {
    const many: Catalog = {
      brands: [{ id: 'x', name: 'Marca', country: 'BR' }],
      models: [{ id: 'x-m', brandId: 'x', name: 'Modelo', generations: Array.from({ length: 40 }, (_, i) => gen(`g${i}`, `V${i}`)) }],
      collections: [],
    };
    const result = searchCatalog(many, 'modelo');
    expect(result.generations).toHaveLength(30);
    expect(result.totalGenerations).toBe(40);
    expect(searchCatalog(many, 'modelo', 5).generations).toHaveLength(5);
  });

  test('sem resultado', () => {
    expect(searchCatalog(testCatalog, 'zzz')).toEqual({ brands: [], generations: [], totalGenerations: 0 });
  });
});

describe('generationTitle', () => {
  test('modelo e versão; quando os dois têm o mesmo nome, só uma vez', () => {
    const [f40] = searchCatalog(testCatalog, 'f40').generations;
    const [g993] = searchCatalog(testCatalog, '993').generations;
    expect(f40 && generationTitle(f40)).toBe('F40');
    expect(g993 && generationTitle(g993)).toBe('911 993');
  });
});
