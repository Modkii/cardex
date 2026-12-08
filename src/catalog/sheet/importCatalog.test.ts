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

const BRANDS_HEADER = ['ID', 'Nome', 'País'];
const HEADER = ['Modelo', 'Versão', 'Anos', 'Raridade', 'Etiquetas', 'Potência (cv)', 'ID'];
const PORSCHE_ROWS = [HEADER, ['911', '993', '1994–1998', 'Lendário'], ['911', '992 Carrera', '2019–hoje', 'Comum']];
const FERRARI_ROWS = [HEADER, ['F40', 'F40', '1987–1992', 'Lendário', '', '478']];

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

test('marca com aba vem da aba; marca sem aba mantém o arquivo', () => {
  const plan = planImport({
    tabs: tabs({ Marcas: [BRANDS_HEADER, ['porsche', 'Porsche', 'DE'], ['ferrari', 'Ferrari', 'IT']], Ferrari: FERRARI_ROWS }),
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
  const plan = planImport({
    tabs: tabs({ Marcas: [BRANDS_HEADER, ['porsche', 'Porsche', 'DE']], Porsche: PORSCHE_ROWS }),
    existing,
  });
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
    }),
    existing,
  });
  expect(plan.errors).toEqual([]);
  expect(plan.updatedBrandIds).toEqual(['bmw-m', 'mercedes-amg']);
  expect(plan.ignoredTabs).toEqual([]);
});

test('Review Focus 5: marca sem aba e sem arquivo é erro', () => {
  const plan = planImport({
    tabs: tabs({ Marcas: [BRANDS_HEADER, ['porsche', 'Porsche', 'DE'], ['audi', 'Audi', 'DE']] }),
    existing,
  });
  expect(plan.errors).toEqual(['Marca "Audi": falta a aba e não há arquivo']);
});

test('aba que não é de nenhuma marca é avisada; "Como editar" não', () => {
  const plan = planImport({
    tabs: tabs({ Marcas: [BRANDS_HEADER, ['porsche', 'Porsche', 'DE']], Porshe: PORSCHE_ROWS, 'Como editar': [['texto']] }),
    existing,
  });
  expect(plan.ignoredTabs).toEqual(['porshe']);
  expect(plan.updatedBrandIds).toEqual([]);
});

test('Review Focus 1: versão que some da planilha aparece em removedIds', () => {
  const plan = planImport({
    tabs: tabs({ Marcas: [BRANDS_HEADER, ['porsche', 'Porsche', 'DE']], Porsche: [HEADER, PORSCHE_ROWS[2]!] }),
    existing,
  });
  expect(plan.errors).toEqual([]);
  expect(plan.removedIds).toEqual(['porsche-911-993']);
  expect(plan.updatedBrandIds).toEqual(['porsche']);
});

test('marca que some da aba "Marcas" sai do catálogo', () => {
  const plan = planImport({
    tabs: tabs({
      Marcas: [BRANDS_HEADER, ['ferrari', 'Ferrari', 'IT']],
      Ferrari: FERRARI_ROWS,
      Coleções: [['ID', 'Nome', 'Etiqueta', 'Versões (IDs)'], ['', 'Anos 80', 'anos-80', '']],
    }),
    existing,
  });
  expect(plan.errors).toEqual([]);
  expect(plan.removedBrandIds).toEqual(['porsche']);
  expect(plan.removedIds).toEqual(['porsche-911-992-carrera', 'porsche-911-993']);
  expect(plan.brandFiles.map((file) => file.brand.id)).toEqual(['ferrari']);
});

test('Review Focus 4: versão repetida na aba vira erro do plano', () => {
  const plan = planImport({
    tabs: tabs({ Marcas: [BRANDS_HEADER, ['porsche', 'Porsche', 'DE']], Porsche: [...PORSCHE_ROWS, PORSCHE_ROWS[1]!] }),
    existing,
  });
  expect(plan.errors).toEqual(['Porsche, linhas 2 e 4: o ID "porsche-911-993" se repete']);
});

test('com erro numa aba, a lista só tem os erros da planilha, sem erros em cascata', () => {
  const plan = planImport({
    tabs: tabs({ Marcas: [BRANDS_HEADER, ['porsche', 'Porsche', 'DE']], Porsche: [HEADER, ['911', '993', '1994–1998', 'Super']] }),
    existing,
  });
  expect(plan.errors).toEqual(['Porsche, linha 2: raridade "Super" não existe']);
});

test('aba "Coleções" substitui as coleções', () => {
  const plan = planImport({
    tabs: tabs({
      Marcas: [BRANDS_HEADER, ['porsche', 'Porsche', 'DE']],
      Coleções: [['ID', 'Nome', 'Etiqueta', 'Versões (IDs)'], ['', 'Anos 90', 'anos-90', '']],
    }),
    existing,
  });
  expect(plan.errors).toEqual([]);
  expect(plan.collectionsUpdated).toBe(true);
  expect(plan.collectionsFile).toEqual({ collections: [{ id: 'anos-90', name: 'Anos 90', rule: { tag: 'anos-90' } }] });
});

test('coleção com versão que não existe é erro da validação', () => {
  const plan = planImport({
    tabs: tabs({
      Marcas: [BRANDS_HEADER, ['porsche', 'Porsche', 'DE']],
      Coleções: [['ID', 'Nome', 'Etiqueta', 'Versões (IDs)'], ['', 'Sonhos', '', 'porsche-959']],
    }),
    existing,
  });
  expect(plan.errors.join('\n')).toContain('"porsche-959" não existe');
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
