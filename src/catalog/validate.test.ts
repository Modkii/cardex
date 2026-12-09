import type { Catalog, Rarity } from '../domain/types';
import { findCatalogProblems, MAX_FACT_LENGTH, validateCatalog } from './validate';

function validCatalog(): Catalog {
  return {
    brands: [{ id: 'porsche', name: 'Porsche', country: 'DE' }],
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
            tags: ['anos-90'],
            specs: { hp: 272, zeroTo100: 5.6, topSpeedKmh: 270, unitsProduced: 68881 },
            fact: 'Último 911 refrigerado a ar.',
          },
          {
            id: 'porsche-911-992-carrera',
            name: '992 Carrera',
            years: '2019–hoje',
            rarity: 'comum',
            tags: ['anos-2010'],
            specs: {},
          },
        ],
      },
      {
        id: 'porsche-918-spyder',
        brandId: 'porsche',
        name: '918 Spyder',
        generations: [
          { id: 'porsche-918-spyder', name: '918 Spyder', years: '2013–2015', rarity: 'exotico', tags: ['anos-2010'], specs: {} },
        ],
      },
    ],
    collections: [
      { id: 'anos-90', name: 'Esportivos dos anos 90', rule: { tag: 'anos-90' } },
      { id: 'atuais', name: 'Atuais', generationIds: ['porsche-911-992-carrera'] },
    ],
  };
}

/** Aplica a mudança num catálogo válido e confere que algum erro contém o trecho. */
function expectError(change: (catalog: Catalog) => void, fragment: string) {
  const catalog = validCatalog();
  change(catalog);
  expect(validateCatalog(catalog).join('\n')).toContain(fragment);
}

const g993 = (c: Catalog) => c.models[0]!.generations[0]!;

test('catálogo válido não tem erros (inclui versão com o mesmo ID do modelo)', () => {
  expect(validateCatalog(validCatalog())).toEqual([]);
});

describe('IDs', () => {
  test('ID com maiúscula, acento ou espaço é inválido', () => {
    expectError((c) => (c.brands[0]!.id = 'Porsche'), 'ID inválido: "Porsche"');
    expectError((c) => (g993(c).id = 'porsche-911-993 rs'), 'ID inválido: "porsche-911-993 rs"');
    expectError((c) => (c.collections[0]!.id = 'anos_90'), 'ID inválido: "anos_90"');
  });

  test('ID repetido em marcas, modelos, versões e coleções', () => {
    expectError((c) => c.brands.push({ ...c.brands[0]! }), 'ID repetido: "porsche"');
    expectError((c) => c.models.push({ ...c.models[0]!, generations: [] }), 'ID repetido: "porsche-911"');
    expectError((c) => c.models[1]!.generations.push({ ...g993(c) }), 'ID repetido: "porsche-911-993"');
    expectError((c) => c.collections.push({ ...c.collections[0]! }), 'ID repetido: "anos-90"');
  });

  test('modelo e versão precisam começar com o ID da marca', () => {
    expectError((c) => (c.models[0]!.id = 'nove-onze'), 'precisa começar com "porsche-"');
    expectError((c) => (g993(c).id = 'ferrari-993'), 'precisa começar com "porsche-"');
  });

  test('IDs antigos de versões juntadas são aceitos, mesmo de outra marca (versão que mudou de marca)', () => {
    const catalog = validCatalog();
    g993(catalog).formerIds = ['porsche-911-993-carrera-s', 'ruf-ctr'];
    expect(validateCatalog(catalog)).toEqual([]);
  });

  test('ID antigo fora do formato, ainda em uso ou em duas versões', () => {
    expectError((c) => (g993(c).formerIds = ['Porsche 993']), 'ID antigo inválido: "Porsche 993"');
    expectError((c) => (g993(c).formerIds = ['porsche-918-spyder']), 'ID antigo "porsche-918-spyder" ainda é de uma versão do catálogo');
    expectError((c) => {
      g993(c).formerIds = ['porsche-959'];
      c.models[1]!.generations[0]!.formerIds = ['porsche-959'];
    }, 'ID antigo "porsche-959" está em duas versões');
  });

  test('a versão pode ter um ID que não começa com o do modelo (o modelo mudou de nome depois)', () => {
    const catalog = validCatalog();
    catalog.models[0]!.id = 'porsche-nove-onze';
    expect(validateCatalog(catalog)).toEqual([]);
  });
});

describe('marcas e modelos', () => {
  test('país precisa ter 2 letras maiúsculas', () => {
    expectError((c) => (c.brands[0]!.country = 'Alemanha'), 'país');
    expectError((c) => (c.brands[0]!.country = 'de'), 'país');
  });

  test('modelo de marca que não existe', () => {
    expectError((c) => (c.models[0]!.brandId = 'ferrari'), 'marca "ferrari" não existe');
  });

  test('marca sem modelos, modelo sem versões e nome vazio', () => {
    expectError((c) => (c.models = []), 'sem modelos');
    expectError((c) => (c.models[0]!.generations = []), 'sem versões');
    expectError((c) => (c.brands[0]!.name = ' '), 'sem nome');
    expectError((c) => (c.models[0]!.name = ''), 'sem nome');
    expectError((c) => (g993(c).name = ''), 'sem nome');
    expectError((c) => (c.collections[0]!.name = ''), 'sem nome');
  });
});

describe('versões', () => {
  test('anos fora do formato', () => {
    expectError((c) => (g993(c).years = '1994-1998'), 'anos "1994-1998"');
    expectError((c) => (g993(c).years = 'anos 90'), 'anos "anos 90"');
    expectError((c) => (g993(c).years = '1998–1994'), 'anos "1998–1994"');
  });

  test('anos aceitos: um ano, intervalo e até hoje', () => {
    for (const years of ['1970', '1994–1998', '2019–hoje']) {
      const catalog = validCatalog();
      g993(catalog).years = years;
      expect(validateCatalog(catalog)).toEqual([]);
    }
  });

  test('raridade que não existe', () => {
    expectError((c) => (g993(c).rarity = 'super' as Rarity), 'raridade "super"');
  });

  test('etiqueta fora do formato', () => {
    expectError((c) => g993(c).tags.push('Anos 90'), 'etiqueta "Anos 90"');
  });

  test('ficha: números maiores que zero; potência e unidades inteiras', () => {
    expectError((c) => (g993(c).specs.hp = 0), 'Potência');
    expectError((c) => (g993(c).specs.hp = 272.5), 'Potência');
    expectError((c) => (g993(c).specs.zeroTo100 = -1), '0–100');
    expectError((c) => (g993(c).specs.zeroTo100 = Number.NaN), '0–100');
    expectError((c) => (g993(c).specs.topSpeedKmh = 0), 'Vel. máx.');
    expectError((c) => (g993(c).specs.unitsProduced = 1.5), 'Unidades');
  });

  test('curiosidade longa demais', () => {
    expectError((c) => (g993(c).fact = 'a'.repeat(MAX_FACT_LENGTH + 1)), 'curiosidade');
    const catalog = validCatalog();
    g993(catalog).fact = 'a'.repeat(MAX_FACT_LENGTH);
    expect(validateCatalog(catalog)).toEqual([]);
  });
});

describe('coleções', () => {
  test('coleção sem etiqueta e sem lista', () => {
    expectError((c) => (c.collections[0] = { id: 'vazia', name: 'Vazia' }), 'sem regra');
    expectError((c) => (c.collections[0] = { id: 'vazia', name: 'Vazia', generationIds: [] }), 'sem regra');
  });

  test('etiqueta que nenhuma versão tem', () => {
    expectError((c) => (c.collections[0]!.rule = { tag: 'anos-50' }), 'etiqueta "anos-50" não existe');
  });

  test('versão da lista curada que não existe', () => {
    expectError((c) => (c.collections[1]!.generationIds = ['porsche-959']), '"porsche-959" não existe');
  });
});

test('cada erro diz onde está o problema', () => {
  const catalog = validCatalog();
  g993(catalog).years = 'x';
  expect(validateCatalog(catalog)).toEqual(['Versão "porsche-911-993": anos "x" fora do formato 1994–1998']);
});

test('cada problema diz de quem é, para a importação achar a linha do CSV', () => {
  const catalog = validCatalog();
  catalog.brands[0]!.country = 'Alemanha';
  g993(catalog).years = 'x';
  catalog.models[1]!.name = '';
  catalog.collections[1]!.generationIds = ['porsche-959'];
  expect(findCatalogProblems(catalog)).toEqual([
    { kind: 'brand', id: 'porsche', message: 'Marca "porsche": país "Alemanha" precisa ser a sigla de 2 letras maiúsculas (ex.: DE)' },
    { kind: 'generation', id: 'porsche-911-993', message: 'Versão "porsche-911-993": anos "x" fora do formato 1994–1998' },
    { kind: 'model', id: 'porsche-918-spyder', message: 'Modelo "porsche-918-spyder": sem nome' },
    { kind: 'collection', id: 'atuais', message: 'Coleção "atuais": versão "porsche-959" não existe' },
  ]);
  expect(validateCatalog(catalog)).toEqual(findCatalogProblems(catalog).map((problem) => problem.message));
});

test('ID fora do formato diz de quem é', () => {
  const catalog = validCatalog();
  g993(catalog).id = 'porsche-911-';
  expect(findCatalogProblems(catalog)).toEqual([
    { kind: 'generation', id: 'porsche-911-', message: 'ID inválido: "porsche-911-" (versão)' },
  ]);
});
