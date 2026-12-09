import type { Catalog, Generation, Rarity } from '../domain/types';
import { RARITY_ORDER } from '../domain/rarity';
import {
  currentGenerationId,
  getBrands,
  getCatalog,
  getCollectionsForGeneration,
  getGenerationRef,
  getGenerationsForBrand,
  getGenerationsForCollection,
  getModelsByBrand,
  searchGenerations,
} from './catalog';
import { assembleCatalog } from './assemble';
import { brandFiles, collectionsFile } from './data';
import { catalogWithFormerIds, testCatalog } from './fixture';
import { validateCatalog } from './validate';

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

  test('ID de uma versão que foi juntada em outra devolve a versão que ficou', () => {
    const merged = catalogWithFormerIds('lamborghini-huracan-lp610', ['lamborghini-huracan-lp580']);
    expect(getGenerationRef(merged, 'lamborghini-huracan-lp580')?.generation.id).toBe('lamborghini-huracan-lp610');
  });
});

describe('currentGenerationId', () => {
  const merged = catalogWithFormerIds('lamborghini-huracan-lp610', ['lamborghini-huracan-lp580', 'toyota-huracan']);

  test('ID atual continua o mesmo', () => {
    expect(currentGenerationId(merged, 'porsche-911-993')).toBe('porsche-911-993');
  });

  test('ID antigo vira o da versão em que foi juntado', () => {
    expect(currentGenerationId(merged, 'lamborghini-huracan-lp580')).toBe('lamborghini-huracan-lp610');
    expect(currentGenerationId(merged, 'toyota-huracan')).toBe('lamborghini-huracan-lp610');
  });

  test('ID que não existe nem existiu é undefined', () => {
    expect(currentGenerationId(merged, 'nao-existe')).toBeUndefined();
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

  test('acha a versão pelo nome de uma versão juntada nela (IDs antigos)', () => {
    const merged = catalogWithFormerIds('porsche-911-992', ['porsche-911-992-gt3-rs']);
    expect(searchGenerations(merged, 'gt3 rs').map((r) => r.generation.id)).toEqual(['porsche-911-992']);
  });

  test('acha a versão pelo próprio ID, quando o nome dela não tem o termo', () => {
    const renamed = JSON.parse(JSON.stringify(testCatalog)) as Catalog;
    for (const model of renamed.models) {
      for (const generation of model.generations) if (generation.id === 'porsche-911-992') generation.name = 'Atual';
    }
    expect(searchGenerations(renamed, '992').map((r) => r.generation.id)).toEqual(['porsche-911-992']);
  });

  test('quem casa pelo nome vem antes de quem casa só pelos IDs', () => {
    const merged = catalogWithFormerIds('porsche-911-993', ['porsche-911-992-gt3']);
    expect(searchGenerations(merged, '992').map((r) => r.generation.id)).toEqual([
      'porsche-911-992',
      'porsche-911-993',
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

describe('catálogo real', () => {
  const catalog = getCatalog();
  const allGenerations = catalog.models.flatMap((m) => m.generations);

  test('passa na validação', () => {
    expect(validateCatalog(catalog)).toEqual([]);
  });

  test('é montado a partir de um arquivo por marca, e cada arquivo só tem modelos da própria marca', () => {
    expect(catalog).toEqual(assembleCatalog(brandFiles, collectionsFile));
    for (const file of brandFiles) {
      for (const model of file.models) expect(model.brandId).toBe(file.brand.id);
    }
  });

  test('os arquivos de marca estão em ordem de ID', () => {
    const ids = brandFiles.map((file) => file.brand.id);
    expect(ids).toEqual([...ids].sort());
  });

  test('cobre as 6 raridades', () => {
    const rarities = new Set<Rarity>(allGenerations.map((g) => g.rarity));
    expect([...rarities].sort()).toEqual([...RARITY_ORDER].sort());
  });

  test('uma coleção por etiqueta e outra curada', () => {
    expect(catalog.collections.some((c) => c.rule && !c.generationIds)).toBe(true);
    expect(catalog.collections.some((c) => c.generationIds && !c.rule)).toBe(true);
  });

  // Marcas novas podem entrar depois; as 15 do spec não podem sumir.
  test('tem as 15 marcas do spec', () => {
    expect(catalog.brands.map((b) => b.id)).toEqual(
      expect.arrayContaining([
        'porsche',
        'ferrari',
        'lamborghini',
        'mclaren',
        'aston-martin',
        'bugatti',
        'pagani',
        'koenigsegg',
        'mercedes-amg',
        'bmw-m',
        'audi',
        'nissan',
        'toyota',
        'chevrolet',
        'ford',
      ]),
    );
  });

  test('a versão que já tem captura na nuvem continua no catálogo', () => {
    const ref = getGenerationRef(catalog, 'lamborghini-huracan-evo');
    expect(ref?.brand.id).toBe('lamborghini');
    expect(ref?.model.name).toBe('Huracán');
  });

  test('a busca "gt3 rs" acha uma versão da Porsche', () => {
    expect(searchGenerations(catalog, 'gt3 rs').some((r) => r.brand.id === 'porsche')).toBe(true);
  });

  test('a busca "huracan evo" traz o Huracán EVO primeiro', () => {
    expect(searchGenerations(catalog, 'huracan evo')[0]?.generation.id).toBe('lamborghini-huracan-evo');
  });

  test('toda década que tem versões tem a sua coleção', () => {
    const tagsWithCollection = new Set(catalog.collections.flatMap((c) => (c.rule ? [c.rule.tag] : [])));
    const decadeTags = new Set(allGenerations.flatMap((g) => g.tags.filter((tag) => /^anos-\d+$/.test(tag))));
    expect([...decadeTags].filter((tag) => !tagsWithCollection.has(tag))).toEqual([]);
  });

  test('hipercarros e carros de corrida são coleções por etiqueta', () => {
    const tagOf = (id: string) => catalog.collections.find((c) => c.id === id)?.rule?.tag;
    expect(tagOf('hipercarros')).toBe('hipercarro');
    expect(tagOf('carros-de-corrida')).toBe('pista');
  });

  test('a trindade dos hipercarros é 918 Spyder, LaFerrari e P1', () => {
    expect(ids(getGenerationsForCollection(catalog, 'trindade-dos-hipercarros')).sort()).toEqual([
      'ferrari-laferrari-laferrari',
      'mclaren-p1',
      'porsche-918-spyder',
    ]);
  });

  // Quais carros entram é escolha do Gabriel; o teste só garante que a coleção curada existe.
  test('os ícones dos pôsteres são uma coleção curada, com versões', () => {
    expect(catalog.collections.find((c) => c.id === 'icones-dos-posteres')?.rule).toBeUndefined();
    expect(getGenerationsForCollection(catalog, 'icones-dos-posteres').length).toBeGreaterThan(0);
  });
});
