import type { Catalog, Generation, Rarity } from '../domain/types';
import { RARITY_ORDER } from '../domain/rarity';
import {
  getBrands,
  getCatalog,
  getCollectionsForGeneration,
  getGenerationRef,
  getGenerationsForBrand,
  getGenerationsForCollection,
  getModelsByBrand,
  searchGenerations,
} from './catalog';
import { testCatalog } from './fixture';

const ids = (gens: { id: string }[]) => gens.map((g) => g.id);

describe('marcas e modelos', () => {
  test('getBrands em ordem alfabética', () => {
    expect(getBrands(testCatalog).map((b) => b.name)).toEqual(['Ferrari', 'Lamborghini', 'Porsche']);
  });

  test('getModelsByBrand devolve só os modelos da marca, na ordem do catálogo', () => {
    expect(ids(getModelsByBrand(testCatalog, 'porsche'))).toEqual(['porsche-911', 'porsche-cayman']);
    expect(getModelsByBrand(testCatalog, 'marca-inexistente')).toEqual([]);
  });

  test('getGenerationsForBrand junta as gerações de todos os modelos da marca', () => {
    expect(ids(getGenerationsForBrand(testCatalog, 'porsche'))).toEqual([
      'porsche-911-993',
      'porsche-911-996',
      'porsche-911-992',
      'porsche-cayman-987',
    ]);
  });
});

describe('getGenerationRef', () => {
  test('devolve geração, modelo e marca', () => {
    const ref = getGenerationRef(testCatalog, 'lamborghini-huracan-lp610');
    expect(ref?.generation.name).toBe('LP610-4');
    expect(ref?.model.name).toBe('Huracán');
    expect(ref?.brand.name).toBe('Lamborghini');
  });

  test('de id inexistente é undefined', () => {
    expect(getGenerationRef(testCatalog, 'nao-existe')).toBeUndefined();
  });
});

describe('coleções', () => {
  test('coleção une tag e lista curada sem repetir', () => {
    expect(ids(getGenerationsForCollection(testCatalog, 'mista'))).toEqual([
      'porsche-911-993',
      'lamborghini-diablo-vt',
      'lamborghini-huracan-lp610',
    ]);
  });

  test('coleção ignora generationIds desconhecidos', () => {
    expect(ids(getGenerationsForCollection(testCatalog, 'curada'))).toEqual([
      'ferrari-f40-f40',
      'ferrari-laferrari-laferrari',
    ]);
  });

  test('coleção só por tag, coleção sem carros e coleção inexistente', () => {
    expect(ids(getGenerationsForCollection(testCatalog, 'anos-90'))).toEqual([
      'porsche-911-993',
      'lamborghini-diablo-vt',
    ]);
    expect(getGenerationsForCollection(testCatalog, 'vazia')).toEqual([]);
    expect(getGenerationsForCollection(testCatalog, 'nao-existe')).toEqual([]);
  });

  test('getCollectionsForGeneration lista as coleções que contêm a geração', () => {
    expect(ids(getCollectionsForGeneration(testCatalog, 'porsche-911-993'))).toEqual(['anos-90', 'mista']);
    expect(ids(getCollectionsForGeneration(testCatalog, 'lamborghini-huracan-lp610'))).toEqual(['mista']);
    expect(getCollectionsForGeneration(testCatalog, 'porsche-911-992')).toEqual([]);
  });
});

describe('busca', () => {
  test('busca ignora acento e caixa', () => {
    expect(searchGenerations(testCatalog, 'huracan').map((r) => r.generation.id)).toContain(
      'lamborghini-huracan-lp610',
    );
    expect(searchGenerations(testCatalog, 'HURACÁN').map((r) => r.generation.id)).toContain(
      'lamborghini-huracan-lp610',
    );
  });

  test('busca por marca + geração', () => {
    expect(searchGenerations(testCatalog, 'PORSCHE 993')[0]?.generation.id).toBe('porsche-911-993');
  });

  test('todos os termos precisam casar', () => {
    expect(searchGenerations(testCatalog, 'porsche huracan')).toEqual([]);
    expect(searchGenerations(testCatalog, '911').map((r) => r.generation.id)).toEqual([
      'porsche-911-993',
      'porsche-911-996',
      'porsche-911-992',
    ]);
  });

  test('busca vazia retorna []', () => {
    expect(searchGenerations(testCatalog, '  ')).toEqual([]);
    expect(searchGenerations(testCatalog, '')).toEqual([]);
  });

  test('busca devolve no máximo 30 resultados', () => {
    const generations: Generation[] = Array.from({ length: 40 }, (_, i) => ({
      id: `marca-modelo-g${i}`,
      name: `G${i}`,
      years: '2000–2001',
      rarity: 'comum',
      tags: [],
      specs: {},
    }));
    const big: Catalog = {
      brands: [{ id: 'marca', name: 'Marca', country: 'BR' }],
      models: [{ id: 'marca-modelo', brandId: 'marca', name: 'Modelo', generations }],
      collections: [],
    };
    expect(searchGenerations(big, 'modelo')).toHaveLength(30);
  });
});

describe('catalog.json real (Fase 1)', () => {
  const catalog = getCatalog();
  const allGenerations = catalog.models.flatMap((m) => m.generations);

  test('tem 3 marcas, 2 coleções e cobre as 6 raridades', () => {
    expect(catalog.brands).toHaveLength(3);
    expect(catalog.collections).toHaveLength(2);
    const rarities = new Set<Rarity>(allGenerations.map((g) => g.rarity));
    expect([...rarities].sort()).toEqual([...RARITY_ORDER].sort());
  });

  test('ids únicos em marcas, modelos, gerações e coleções', () => {
    for (const list of [catalog.brands, catalog.models, allGenerations, catalog.collections]) {
      expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
    }
  });

  test('referências íntegras: brandId, generationIds e tags das coleções existem', () => {
    const brandIds = new Set(catalog.brands.map((b) => b.id));
    const generationIds = new Set(allGenerations.map((g) => g.id));
    const tags = new Set(allGenerations.flatMap((g) => g.tags));
    for (const model of catalog.models) expect(brandIds.has(model.brandId)).toBe(true);
    for (const collection of catalog.collections) {
      for (const id of collection.generationIds ?? []) expect(generationIds.has(id)).toBe(true);
      if (collection.rule) expect(tags.has(collection.rule.tag)).toBe(true);
      expect(getGenerationsForCollection(catalog, collection.id).length).toBeGreaterThan(0);
    }
  });

  test('uma coleção por etiqueta e outra curada', () => {
    expect(catalog.collections.some((c) => c.rule && !c.generationIds)).toBe(true);
    expect(catalog.collections.some((c) => c.generationIds && !c.rule)).toBe(true);
  });
});
