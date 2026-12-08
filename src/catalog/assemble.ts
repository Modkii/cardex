import type { BrandFile, Catalog, CollectionsFile } from '../domain/types';

/** Junta os arquivos das marcas e o das coleções num catálogo, na ordem recebida. */
export function assembleCatalog(brandFiles: BrandFile[], collectionsFile: CollectionsFile): Catalog {
  return {
    brands: brandFiles.map((file) => file.brand),
    models: brandFiles.flatMap((file) => file.models),
    collections: collectionsFile.collections,
  };
}
