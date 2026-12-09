import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import type { NewSighting, Sighting } from '../../domain/types';
import { preparePhoto } from '../photo';
import type { SightingsRepository } from '../SightingsRepository';

export const SIGHTINGS_DIR = 'sightings';

const keyFor = (userId: string) => `cardex.sightings.${userId}`;

/**
 * Reduz a foto e move o resultado para `<documentDirectory>/sightings/<id>.jpg`.
 * Devolve o caminho relativo (`sightings/<id>.jpg`): no iOS a pasta do app muda quando ele é
 * atualizado, então uma URI absoluta salva deixaria de apontar para a foto.
 */
export async function storePhotoLocally(sourceUri: string, id: string): Promise<string> {
  const prepared = await preparePhoto(sourceUri);
  const directory = new Directory(Paths.document, SIGHTINGS_DIR);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  const destination = new File(directory, `${id}.jpg`);
  await new File(prepared.uri).move(destination, { overwrite: true });
  return `${SIGHTINGS_DIR}/${id}.jpg`;
}

const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/**
 * Caminho guardado → URI para exibir. Relativo: dentro da pasta de documentos atual.
 * `file://…/sightings/x.jpg` (registros antigos, de antes do caminho relativo): reapontado para a
 * pasta atual. Qualquer outra URI fica como está.
 */
export function resolvePhotoUri(stored: string, documentUri: string): string {
  let relative: string | null = null;
  if (!HAS_SCHEME.test(stored)) {
    relative = stored;
  } else if (stored.startsWith('file://')) {
    const marker = `/${SIGHTINGS_DIR}/`;
    const at = stored.lastIndexOf(marker);
    if (at >= 0) relative = stored.slice(at + 1);
  }
  if (relative === null) return stored;
  return documentUri.endsWith('/') ? `${documentUri}${relative}` : `${documentUri}/${relative}`;
}

/** Inverso de resolvePhotoUri para o que vai ao disco: registros antigos passam a guardar o caminho relativo. */
function toStoredPath(photoUri: string): string {
  if (!photoUri.startsWith('file://')) return photoUri;
  const marker = `/${SIGHTINGS_DIR}/`;
  const at = photoUri.lastIndexOf(marker);
  return at >= 0 ? photoUri.slice(at + 1) : photoUri;
}

export interface LocalSightingsDeps {
  /** Guarda a foto e devolve o caminho relativo à pasta de documentos. */
  storePhoto?: (sourceUri: string, id: string) => Promise<string>;
  /** URI da pasta de documentos atual (muda entre versões do app no iOS). */
  documentUri?: () => string;
  now?: () => Date;
  newId?: () => string;
  /** Apaga a foto de uma captura, pela URI já resolvida. */
  deletePhoto?: (uri: string) => void;
}

function deletePhotoFile(uri: string): void {
  const file = new File(uri);
  if (file.exists) file.delete();
}

/** Capturas guardadas no aparelho (AsyncStorage + arquivos). A Fase 2 troca por Supabase. */
export class LocalSightingsRepository implements SightingsRepository {
  private readonly storePhoto: (sourceUri: string, id: string) => Promise<string>;
  private readonly documentUri: () => string;
  private readonly now: () => Date;
  private readonly newId: () => string;
  private readonly deletePhoto: (uri: string) => void;

  constructor(deps: LocalSightingsDeps = {}) {
    this.storePhoto = deps.storePhoto ?? storePhotoLocally;
    this.documentUri = deps.documentUri ?? (() => Paths.document.uri);
    this.now = deps.now ?? (() => new Date());
    this.newId = deps.newId ?? (() => Crypto.randomUUID());
    this.deletePhoto = deps.deletePhoto ?? deletePhotoFile;
  }

  async list(userId: string): Promise<Sighting[]> {
    const stored = await this.readStored(userId);
    const documentUri = this.documentUri();
    return stored
      .map((s) => ({ ...s, photoUri: resolvePhotoUri(s.photoUri, documentUri) }))
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
  }

  async add(userId: string, input: NewSighting): Promise<Sighting> {
    const id = this.newId();
    const photoPath = await this.storePhoto(input.sourcePhotoUri, id);
    const record: Sighting = {
      id,
      userId,
      generationId: input.generationId,
      customName: input.customName,
      photoUri: photoPath,
      takenAt: input.takenAt,
      source: input.source,
      lat: input.lat,
      lng: input.lng,
      createdAt: this.now().toISOString(),
    };
    const current = (await this.readStored(userId)).map((s) => ({ ...s, photoUri: toStoredPath(s.photoUri) }));
    await AsyncStorage.setItem(keyFor(userId), JSON.stringify([record, ...current]));
    return { ...record, photoUri: resolvePhotoUri(photoPath, this.documentUri()) };
  }

  async remove(userId: string, id: string): Promise<void> {
    const stored = await this.readStored(userId);
    const gone = stored.find((s) => s.id === id);
    if (gone === undefined) return;
    const kept = stored.filter((s) => s.id !== id).map((s) => ({ ...s, photoUri: toStoredPath(s.photoUri) }));
    await AsyncStorage.setItem(keyFor(userId), JSON.stringify(kept));
    try {
      this.deletePhoto(resolvePhotoUri(gone.photoUri, this.documentUri()));
    } catch {
      // A captura já saiu; uma foto que sobrar só ocupa espaço.
    }
  }

  /** Registros como estão no disco (photoUri ainda não resolvida). */
  private async readStored(userId: string): Promise<Sighting[]> {
    const raw = await AsyncStorage.getItem(keyFor(userId));
    if (raw === null) return [];
    try {
      return JSON.parse(raw) as Sighting[];
    } catch {
      return [];
    }
  }
}
