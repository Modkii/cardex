import { join } from 'node:path';

import { brandFiles, collectionsFile } from '../../src/catalog/data';
import { planImport } from '../../src/catalog/sheet/importCatalog';
import { readTabs } from './runImport';

// A pasta catalogo/ é a fonte do catálogo: quem edita um CSV precisa rodar `npm run catalog:import`.
describe('pasta catalogo/', () => {
  const { tabs, fileNames } = readTabs(join(__dirname, '..', '..', 'catalogo'));
  const plan = planImport({ tabs, fileNames, existing: { brandFiles, collectionsFile } });

  test('tem a lista de marcas, as coleções e um arquivo para cada marca', () => {
    expect(tabs.has('marcas')).toBe(true);
    expect(tabs.has('colecoes')).toBe(true);
    for (const file of brandFiles) expect(tabs.has(file.brand.id)).toBe(true);
    expect(plan.ignoredTabs).toEqual([]);
  });

  test('não tem erros', () => {
    expect(plan.errors).toEqual([]);
  });

  test('está igual aos dados do app (se falhar, rode `npm run catalog:import`)', () => {
    expect(plan.updatedBrandIds).toEqual([]);
    expect(plan.removedBrandIds).toEqual([]);
    expect(plan.collectionsUpdated).toBe(false);
  });
});
