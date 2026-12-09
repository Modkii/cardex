import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { BrandFile, CollectionsFile, Generation, Rarity } from '../../domain/types';
import { brandFiles as realBrandFiles } from '../data';
import { brandIndexSource, planImport, tabKey, tabNameFromFile } from './importCatalog';

const version = (id: string, name: string, years: string, rarity: Rarity, tags: string[]): Generation => ({
  id,
  name,
  years,
  rarity,
  tags,
  specs: {},
});

const porscheFile: BrandFile = {
  brand: { id: 'porsche', name: 'Porsche', country: 'DE' },
  models: [
    {
      id: 'porsche-911',
      brandId: 'porsche',
      name: '911',
      generations: [
        version('porsche-911-993', '993', '1994–1998', 'lendario', ['anos-90']),
        version('porsche-911-992-carrera', '992 Carrera', '2019–hoje', 'comum', ['anos-2010']),
      ],
    },
  ],
};
const collectionsFile: CollectionsFile = {
  collections: [{ id: 'atuais', name: 'Atuais', generationIds: ['porsche-911-992-carrera'] }],
};
const existing = { brandFiles: [porscheFile], collectionsFile };
/** App ainda sem catálogo: nada pode sumir. */
const empty = { brandFiles: [], collectionsFile: { collections: [] } };

const BRANDS_HEADER = ['ID', 'Nome', 'País'];
const ONLY_PORSCHE = [BRANDS_HEADER, ['porsche', 'Porsche', 'DE']];
const HEADER = ['Modelo', 'Versão', 'Anos', 'Raridade', 'Etiquetas', 'Potência (cv)', 'ID'];
const PORSCHE_ROWS = [HEADER, ['911', '993', '1994–1998', 'Lendário'], ['911', '992 Carrera', '2019–hoje', 'Comum']];
const FERRARI_ROWS = [HEADER, ['F40', 'F40', '1987–1992', 'Lendário', '', '478']];
const COLLECTIONS_HEADER = ['ID', 'Nome', 'Etiqueta', 'Versões (IDs)'];

/** Abas pelo nome que aparece na planilha. */
function tabs(byName: Record<string, string[][]>): Map<string, string[][]> {
  return new Map(Object.entries(byName).map(([name, rows]) => [tabKey(name), rows]));
}

test('nome da aba a partir do arquivo que o Sheets baixa', () => {
  expect(tabNameFromFile('Cardex — Catálogo - Porsche.csv')).toBe('Porsche');
  expect(tabNameFromFile('Cardex — Catálogo - Aston Martin.csv')).toBe('Aston Martin');
  expect(tabNameFromFile('Marcas.json')).toBe('Marcas');
  expect(tabNameFromFile('Coleções.CSV')).toBe('Coleções');
});

test('sem a aba "Marcas" nada muda e há erro', () => {
  const plan = planImport({ tabs: tabs({ Porsche: PORSCHE_ROWS }), existing });
  expect(plan.errors).toEqual(['Falta a aba "Marcas"']);
  expect(plan.brandFiles).toEqual(existing.brandFiles);
  expect(plan.updatedBrandIds).toEqual([]);
});

test('cada marca vem do arquivo dela', () => {
  const plan = planImport({
    tabs: tabs({
      Marcas: [BRANDS_HEADER, ['porsche', 'Porsche', 'DE'], ['ferrari', 'Ferrari', 'IT']],
      Porsche: PORSCHE_ROWS,
      Ferrari: FERRARI_ROWS,
    }),
    existing,
  });
  expect(plan.errors).toEqual([]);
  expect(plan.brandFiles.map((file) => file.brand.id)).toEqual(['ferrari', 'porsche']);
  expect(plan.brandFiles[1]).toEqual(porscheFile);
  expect(plan.brandFiles[0]!.models[0]!.generations[0]).toMatchObject({ id: 'ferrari-f40', specs: { hp: 478 } });
  expect(plan.updatedBrandIds).toEqual(['ferrari']);
  expect(plan.collectionsUpdated).toBe(false);
  expect(plan.collectionsFile).toEqual(collectionsFile);
  expect(plan.removedIds).toEqual([]);
});

test('aba igual ao arquivo não conta como atualizada', () => {
  const plan = planImport({ tabs: tabs({ Marcas: ONLY_PORSCHE, Porsche: PORSCHE_ROWS }), existing });
  expect(plan.errors).toEqual([]);
  expect(plan.brandFiles).toEqual([porscheFile]);
  expect(plan.updatedBrandIds).toEqual([]);
});

test('Review Focus 5: a aba casa com a marca mesmo com o nome um pouco diferente', () => {
  const m3 = [HEADER, ['M3', 'E30', '1986–1991', 'Lendário']];
  const sls = [HEADER, ['SLS AMG', 'Coupé', '2010–2014', 'Épico']];
  const plan = planImport({
    tabs: tabs({
      Marcas: [BRANDS_HEADER, ['bmw-m', 'BMW M', 'DE'], ['mercedes-amg', 'Mercedes-AMG', 'DE'], ['porsche', 'Porsche', 'DE']],
      'BMW-M': m3,
      'Mercedes AMG': sls,
      Porsche: PORSCHE_ROWS,
    }),
    existing,
  });
  expect(plan.errors).toEqual([]);
  expect(plan.updatedBrandIds).toEqual(['bmw-m', 'mercedes-amg']);
  expect(plan.ignoredTabs).toEqual([]);
});

// Antes, a marca sem arquivo ficava com os dados antigos e a importação dizia que deu certo.
test('Review Focus 5: marca listada sem arquivo é erro, mesmo com os dados dela já no app', () => {
  const plan = planImport({
    tabs: tabs({ Marcas: [BRANDS_HEADER, ['porsche', 'Porsche', 'DE'], ['audi', 'Audi', 'DE']] }),
    existing,
  });
  expect(plan.errors).toEqual(['Marca "Porsche": falta o arquivo "Porsche.csv"', 'Marca "Audi": falta o arquivo "Audi.csv"']);
});

test('arquivo que não é de nenhuma marca é erro e cita o arquivo; "Como editar" não', () => {
  const plan = planImport({
    tabs: tabs({ Marcas: ONLY_PORSCHE, Porsche: PORSCHE_ROWS, Porshe: PORSCHE_ROWS, 'Como editar': [['texto']] }),
    fileNames: new Map([['porshe', 'Porshe.csv']]),
    existing,
  });
  expect(plan.errors).toEqual([
    'Arquivo "Porshe.csv": não é de nenhuma marca de "Marcas" (o nome do arquivo precisa ser o da marca)',
  ]);
  expect(plan.ignoredTabs).toEqual(['porshe']);
  expect(plan.updatedBrandIds).toEqual([]);
});

describe('Review Focus 1: versão que some', () => {
  const withoutThe993 = tabs({ Marcas: ONLY_PORSCHE, Porsche: [HEADER, PORSCHE_ROWS[2]!] });

  test('bloqueia a importação e diz qual versão sairia e como resolver', () => {
    const plan = planImport({ tabs: withoutThe993, existing });
    expect(plan.errors[0]).toBe('Porsche: a versão "porsche-911-993" (911 993) sairia do catálogo');
    expect(plan.errors).toHaveLength(2);
    expect(plan.errors[1]).toContain('coluna ID');
    expect(plan.errors[1]).toContain('npm run catalog:import:remove');
  });

  test('versão juntada em outra, com o ID dela em "IDs antigos", não conta como removida', () => {
    const header = [...HEADER, 'IDs antigos'];
    const merged = [header, ['911', '992 Carrera', '2019–hoje', 'Comum', '', '', 'porsche-911-992-carrera', 'porsche-911-993']];
    const plan = planImport({ tabs: tabs({ Marcas: ONLY_PORSCHE, Porsche: merged }), existing });
    expect(plan.errors).toEqual([]);
    expect(plan.removedIds).toEqual([]);
    expect(plan.brandFiles[0]!.models[0]!.generations[0]!.formerIds).toEqual(['porsche-911-993']);
  });

  test('com a remoção confirmada, a versão sai e aparece em removedIds', () => {
    const plan = planImport({ tabs: withoutThe993, existing, allowRemovals: true });
    expect(plan.errors).toEqual([]);
    expect(plan.removedIds).toEqual(['porsche-911-993']);
    expect(plan.updatedBrandIds).toEqual(['porsche']);
  });

  // A coleção "Atuais" aponta para essa versão: o erro da coleção sozinho não diria que o ID mudou.
  test('renomear uma versão sem ID na coluna mudaria o ID: bloqueia, mesmo com erro de coleção junto', () => {
    const renamed = [HEADER, PORSCHE_ROWS[1]!, ['911', '992 Carrera S', '2019–hoje', 'Comum']];
    const plan = planImport({ tabs: tabs({ Marcas: ONLY_PORSCHE, Porsche: renamed }), existing });
    expect(plan.errors).toEqual([
      'Coleção "atuais": versão "porsche-911-992-carrera" não existe',
      'Porsche: a versão "porsche-911-992-carrera" (911 992 Carrera) sairia do catálogo',
      expect.stringContaining('npm run catalog:import:remove'),
    ]);
  });

  test('marca tirada de "Marcas" é um erro só, com o total de versões', () => {
    const onlyFerrari = tabs({
      Marcas: [BRANDS_HEADER, ['ferrari', 'Ferrari', 'IT']],
      Ferrari: FERRARI_ROWS,
      Coleções: [COLLECTIONS_HEADER, ['', 'Anos 80', 'anos-80', '']],
    });
    const blocked = planImport({ tabs: onlyFerrari, existing });
    expect(blocked.errors[0]).toBe('Porsche: a marca sairia do catálogo, com as 2 versões dela');
    expect(blocked.errors).toHaveLength(2);

    const plan = planImport({ tabs: onlyFerrari, existing, allowRemovals: true });
    expect(plan.errors).toEqual([]);
    expect(plan.removedBrandIds).toEqual(['porsche']);
    expect(plan.removedIds).toEqual(['porsche-911-992-carrera', 'porsche-911-993']);
    expect(plan.brandFiles.map((file) => file.brand.id)).toEqual(['ferrari']);
  });

  test('com outro erro na planilha, não acusa versões que só sumiram por causa dele', () => {
    const broken = [HEADER, ['911', '993', '1994–1998', 'Super'], PORSCHE_ROWS[2]!];
    const plan = planImport({ tabs: tabs({ Marcas: ONLY_PORSCHE, Porsche: broken }), existing });
    expect(plan.errors).toEqual(['Porsche, linha 2: raridade "Super" não existe']);
  });
});

test('Review Focus 4: versão repetida na aba vira erro do plano', () => {
  const plan = planImport({ tabs: tabs({ Marcas: ONLY_PORSCHE, Porsche: [...PORSCHE_ROWS, PORSCHE_ROWS[1]!] }), existing });
  expect(plan.errors).toEqual(['Porsche, linhas 2 e 4: o ID "porsche-911-993" se repete']);
});

test('aba "Coleções" substitui as coleções', () => {
  const plan = planImport({
    tabs: tabs({ Marcas: ONLY_PORSCHE, Porsche: PORSCHE_ROWS, Coleções: [COLLECTIONS_HEADER, ['', 'Anos 90', 'anos-90', '']] }),
    existing,
  });
  expect(plan.errors).toEqual([]);
  expect(plan.collectionsUpdated).toBe(true);
  expect(plan.collectionsFile).toEqual({ collections: [{ id: 'anos-90', name: 'Anos 90', rule: { tag: 'anos-90' } }] });
});

// Spec 8.1, item 5: "um erro mostra o arquivo e a linha". Vale também para o que só a validação do catálogo pega.
describe('erro da validação diz o arquivo e a linha', () => {
  const FULL_HEADER = ['Modelo', 'Versão', 'Anos', 'Raridade', 'Potência (cv)', 'Unidades', 'Curiosidade', 'ID'];
  const the993 = ['911', '993', '1994–1998', 'Lendário'];
  const porsche = (...rows: string[][]) =>
    planImport({ tabs: tabs({ Marcas: ONLY_PORSCHE, Porsche: [FULL_HEADER, ...rows] }), existing: empty });

  test('curiosidade longa demais', () => {
    expect(porsche([...the993, '', '', 'a'.repeat(201)]).errors).toEqual([
      'Porsche, linha 2: Versão "porsche-911-993": curiosidade com mais de 200 caracteres',
    ]);
  });

  test('potência quebrada e unidades zero, numa linha depois de uma linha certa', () => {
    expect(porsche(the993, ['911', '992 GT3', '2021–hoje', 'Épico', '510,5', '0']).errors).toEqual([
      'Porsche, linha 3: Versão "porsche-911-992-gt3": Potência precisa ser um número inteiro maior que zero',
      'Porsche, linha 3: Versão "porsche-911-992-gt3": Unidades precisa ser um número inteiro maior que zero',
    ]);
  });

  test('ID digitado fora do formato', () => {
    const { errors } = porsche(the993, ['911', '992 GT3', '2021–hoje', 'Épico', '', '', '', 'Porsche 911 GT3']);
    expect(errors).toContain('Porsche, linha 3: ID inválido: "Porsche 911 GT3" (versão)');
    expect(errors.every((error) => error.startsWith('Porsche, linha 3: '))).toBe(true);
  });

  test('ID que não dá para montar a partir do nome da versão', () => {
    expect(porsche(['911', '+', '2021–hoje', 'Épico']).errors).toEqual(['Porsche, linha 2: ID inválido: "porsche-911-" (versão)']);
  });

  test('modelo com nome que não vira ID', () => {
    const { errors } = porsche(the993, ['???', 'GT3', '2021–hoje', 'Épico']);
    expect(errors).toContain('Porsche, linha 3: ID inválido: "porsche-" (modelo)');
    expect(errors.every((error) => error.startsWith('Porsche, linha 3: '))).toBe(true);
  });

  test('país fora do formato em "Marcas"', () => {
    const plan = planImport({
      tabs: tabs({ Marcas: [BRANDS_HEADER, ['ferrari', 'Ferrari', 'IT'], ['porsche', 'Porsche', 'Alemanha']], Ferrari: FERRARI_ROWS, Porsche: PORSCHE_ROWS }),
      existing: empty,
    });
    expect(plan.errors).toEqual([
      'Marcas, linha 3: Marca "porsche": país "ALEMANHA" precisa ser a sigla de 2 letras maiúsculas (ex.: DE)',
    ]);
  });

  test('coleção com versão ou etiqueta que não existe', () => {
    const plan = planImport({
      tabs: tabs({
        Marcas: ONLY_PORSCHE,
        Porsche: PORSCHE_ROWS,
        Coleções: [COLLECTIONS_HEADER, ['', 'Anos 90', 'anos-90', ''], ['', 'Sonhos', '', 'porsche-959'], [], ['', 'Anos 10', 'anos-10', '']],
      }),
      existing: empty,
    });
    expect(plan.errors).toEqual([
      'Coleções, linha 3: Coleção "sonhos": versão "porsche-959" não existe',
      'Coleções, linha 5: Coleção "anos-10": etiqueta "anos-10" não existe em nenhuma versão',
    ]);
  });
});

describe('brandIndexSource', () => {
  test('marcas em ordem de ID, com nomes de import em camelCase', () => {
    const source = brandIndexSource(['porsche', 'aston-martin', 'bmw-m']);
    const lines = source.split('\n');
    expect(lines.indexOf("import astonMartin from './brands/aston-martin.json';")).toBeGreaterThan(0);
    expect(lines.indexOf("import bmwM from './brands/bmw-m.json';")).toBeGreaterThan(lines.indexOf("import astonMartin from './brands/aston-martin.json';"));
    expect(lines.indexOf("import porsche from './brands/porsche.json';")).toBeGreaterThan(lines.indexOf("import bmwM from './brands/bmw-m.json';"));
    expect(source).toContain('export const brandFiles = [astonMartin, bmwM, porsche] as BrandFile[];');
  });

  test('gera exatamente o index.ts que está no projeto', () => {
    const current = readFileSync(join(__dirname, '..', 'data', 'index.ts'), 'utf8').replace(/\r\n/g, '\n');
    expect(brandIndexSource(realBrandFiles.map((file) => file.brand.id))).toBe(current);
  });
});
