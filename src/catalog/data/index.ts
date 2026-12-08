// Gerado por `npm run catalog:import`. Não edite à mão.
import type { BrandFile, CollectionsFile } from '../../domain/types';
import ferrari from './brands/ferrari.json';
import lamborghini from './brands/lamborghini.json';
import porsche from './brands/porsche.json';
import collections from './collections.json';

export const brandFiles = [ferrari, lamborghini, porsche] as BrandFile[];
export const collectionsFile = collections as CollectionsFile;
