import type { BrandFile, CollectionsFile } from '../domain/types';
import { assembleCatalog } from './assemble';

const porsche: BrandFile = {
  brand: { id: 'porsche', name: 'Porsche', country: 'DE' },
  models: [
    { id: 'porsche-911', brandId: 'porsche', name: '911', generations: [] },
    { id: 'porsche-cayman', brandId: 'porsche', name: 'Cayman', generations: [] },
  ],
};
const ferrari: BrandFile = {
  brand: { id: 'ferrari', name: 'Ferrari', country: 'IT' },
  models: [{ id: 'ferrari-f40', brandId: 'ferrari', name: 'F40', generations: [] }],
};
const collections: CollectionsFile = { collections: [{ id: 'anos-90', name: 'Anos 90', rule: { tag: 'anos-90' } }] };

test('junta marcas e modelos na ordem dos arquivos, e as coleções', () => {
  const catalog = assembleCatalog([porsche, ferrari], collections);
  expect(catalog.brands.map((b) => b.id)).toEqual(['porsche', 'ferrari']);
  expect(catalog.models.map((m) => m.id)).toEqual(['porsche-911', 'porsche-cayman', 'ferrari-f40']);
  expect(catalog.collections).toEqual(collections.collections);
});

test('sem arquivos, o catálogo fica vazio', () => {
  expect(assembleCatalog([], { collections: [] })).toEqual({ brands: [], models: [], collections: [] });
});
