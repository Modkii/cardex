// Gerado por `npm run catalog:import`. Não edite à mão.
import type { BrandFile, CollectionsFile } from '../../domain/types';
import astonMartin from './brands/aston-martin.json';
import audi from './brands/audi.json';
import bmwM from './brands/bmw-m.json';
import bugatti from './brands/bugatti.json';
import ferrari from './brands/ferrari.json';
import koenigsegg from './brands/koenigsegg.json';
import lamborghini from './brands/lamborghini.json';
import mclaren from './brands/mclaren.json';
import mercedesAmg from './brands/mercedes-amg.json';
import pagani from './brands/pagani.json';
import porsche from './brands/porsche.json';
import collections from './collections.json';

export const brandFiles = [astonMartin, audi, bmwM, bugatti, ferrari, koenigsegg, lamborghini, mclaren, mercedesAmg, pagani, porsche] as BrandFile[];
export const collectionsFile = collections as CollectionsFile;
