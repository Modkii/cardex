import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { preparePhoto } from '../photo';
import { AVATAR_EDGE, type ProfilePhotoStore } from '../ProfilePhotoStore';

export const AVATARS_DIR = 'avatars';

const keyFor = (userId: string) => `cardex.avatar.${userId}`;

/** Reduz a foto e move o resultado para `<documentDirectory>/avatars/<nome>`. Devolve o caminho relativo. */
async function storeAvatarLocally(sourceUri: string, fileName: string): Promise<string> {
  const prepared = await preparePhoto(sourceUri, AVATAR_EDGE);
  const directory = new Directory(Paths.document, AVATARS_DIR);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  await new File(prepared.uri).move(new File(directory, fileName), { overwrite: true });
  return `${AVATARS_DIR}/${fileName}`;
}

async function deleteAvatarLocally(relativePath: string): Promise<void> {
  const file = new File(Paths.document, relativePath);
  if (file.exists) file.delete();
}

export interface LocalProfilePhotoDeps {
  /** Guarda a foto com esse nome e devolve o caminho relativo à pasta de documentos. */
  storePhoto?: (sourceUri: string, fileName: string) => Promise<string>;
  deletePhoto?: (relativePath: string) => Promise<void>;
  /** URI da pasta de documentos atual (muda entre versões do app no iOS). */
  documentUri?: () => string;
  now?: () => Date;
}

/**
 * Foto de perfil guardada no aparelho: o arquivo na pasta do app e o caminho
 * relativo no AsyncStorage (a pasta muda quando o app é atualizado no iOS).
 * Cada troca ganha um nome novo, senão o cache de imagem mostraria a foto antiga.
 */
export class LocalProfilePhotoStore implements ProfilePhotoStore {
  private readonly storePhoto: (sourceUri: string, fileName: string) => Promise<string>;
  private readonly deletePhoto: (relativePath: string) => Promise<void>;
  private readonly documentUri: () => string;
  private readonly now: () => Date;

  constructor(deps: LocalProfilePhotoDeps = {}) {
    this.storePhoto = deps.storePhoto ?? storeAvatarLocally;
    this.deletePhoto = deps.deletePhoto ?? deleteAvatarLocally;
    this.documentUri = deps.documentUri ?? (() => Paths.document.uri);
    this.now = deps.now ?? (() => new Date());
  }

  async get(userId: string): Promise<string | null> {
    const path = await AsyncStorage.getItem(keyFor(userId));
    return path ? this.resolve(path) : null;
  }

  async set(userId: string, sourceUri: string): Promise<string> {
    const previous = await AsyncStorage.getItem(keyFor(userId));
    const path = await this.storePhoto(sourceUri, `${userId}-${this.now().getTime()}.jpg`);
    await AsyncStorage.setItem(keyFor(userId), path);
    // A foto nova já vale; o arquivo antigo que sobrar só ocupa espaço.
    if (previous && previous !== path) await this.deletePhoto(previous).catch(() => undefined);
    return this.resolve(path);
  }

  async remove(userId: string): Promise<void> {
    const path = await AsyncStorage.getItem(keyFor(userId));
    await AsyncStorage.removeItem(keyFor(userId));
    if (path) await this.deletePhoto(path).catch(() => undefined);
  }

  private resolve(relativePath: string): string {
    const base = this.documentUri();
    return base.endsWith('/') ? `${base}${relativePath}` : `${base}/${relativePath}`;
  }
}
