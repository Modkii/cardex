import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import type { NewSighting, Sighting } from '../../domain/types';
import { preparePhoto } from '../photo';
import type { SightingsRepository } from '../SightingsRepository';

export const SIGHTINGS_DIR = 'sightings';

const keyFor = (userId: string) => `cardex.sightings.${userId}`;

/** Reduz a foto e move o resultado para `<documentDirectory>/sightings/<id>.jpg`. Devolve a URI final. */
export async function storePhotoLocally(sourceUri: string, id: string): Promise<string> {
  const prepared = await preparePhoto(sourceUri);
  const directory = new Directory(Paths.document, SIGHTINGS_DIR);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  const destination = new File(directory, `${id}.jpg`);
  await new File(prepared.uri).move(destination, { overwrite: true });
  return destination.uri;
}

export interface LocalSightingsDeps {
  storePhoto?: (sourceUri: string, id: string) => Promise<string>;
  now?: () => Date;
  newId?: () => string;
}

/** Capturas guardadas no aparelho (AsyncStorage + arquivos). A Fase 2 troca por Supabase. */
export class LocalSightingsRepository implements SightingsRepository {
  private readonly storePhoto: (sourceUri: string, id: string) => Promise<string>;
  private readonly now: () => Date;
  private readonly newId: () => string;

  constructor(deps: LocalSightingsDeps = {}) {
    this.storePhoto = deps.storePhoto ?? storePhotoLocally;
    this.now = deps.now ?? (() => new Date());
    this.newId = deps.newId ?? (() => Crypto.randomUUID());
  }

  async list(userId: string): Promise<Sighting[]> {
    const raw = await AsyncStorage.getItem(keyFor(userId));
    if (raw === null) return [];
    let stored: Sighting[];
    try {
      stored = JSON.parse(raw) as Sighting[];
    } catch {
      return [];
    }
    return [...stored].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
  }

  async add(userId: string, input: NewSighting): Promise<Sighting> {
    const id = this.newId();
    const photoUri = await this.storePhoto(input.sourcePhotoUri, id);
    const sighting: Sighting = {
      id,
      userId,
      generationId: input.generationId,
      customName: input.customName,
      photoUri,
      takenAt: input.takenAt,
      source: input.source,
      lat: input.lat,
      lng: input.lng,
      createdAt: this.now().toISOString(),
    };
    const current = await this.list(userId);
    await AsyncStorage.setItem(keyFor(userId), JSON.stringify([sighting, ...current]));
    return sighting;
  }
}
