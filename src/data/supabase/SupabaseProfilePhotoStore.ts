import { File } from 'expo-file-system';
import { preparePhoto } from '../photo';
import { AVATAR_EDGE, type ProfilePhotoStore } from '../ProfilePhotoStore';

/** O que a foto de perfil precisa do Supabase. O adaptador real está em `profilePhotoGateway.ts`. */
export interface ProfilePhotoGateway {
  /** Nomes dos arquivos da pasta que começam com o prefixo. */
  list(folder: string, prefix: string): Promise<string[]>;
  upload(path: string, bytes: ArrayBuffer): Promise<void>;
  remove(paths: string[]): Promise<void>;
  signUrl(path: string, expiresInSeconds: number): Promise<string>;
}

const PREFIX = 'avatar-';
/** Validade da URL da foto. Depois de baixada, ela vem do cache do aparelho (ver `photoSource`). */
export const AVATAR_URL_TTL_SECONDS = 60 * 60 * 24;

export interface SupabaseProfilePhotoDeps {
  preparePhoto?: (uri: string) => Promise<{ uri: string }>;
  readPhoto?: (uri: string) => Promise<ArrayBuffer>;
  now?: () => Date;
}

/**
 * Foto de perfil no Supabase: um arquivo `avatar-<momento>.jpg` na pasta do
 * usuário, no mesmo bucket privado das capturas. As políticas do bucket já
 * deixam cada usuário ler, enviar e apagar dentro da própria pasta, mas não
 * sobrescrever; por isso cada troca envia um arquivo novo e apaga os antigos.
 */
export class SupabaseProfilePhotoStore implements ProfilePhotoStore {
  private readonly preparePhoto: (uri: string) => Promise<{ uri: string }>;
  private readonly readPhoto: (uri: string) => Promise<ArrayBuffer>;
  private readonly now: () => Date;

  constructor(
    private readonly gateway: ProfilePhotoGateway,
    deps: SupabaseProfilePhotoDeps = {},
  ) {
    this.preparePhoto = deps.preparePhoto ?? ((uri) => preparePhoto(uri, AVATAR_EDGE));
    this.readPhoto = deps.readPhoto ?? ((uri) => new File(uri).arrayBuffer());
    this.now = deps.now ?? (() => new Date());
  }

  async get(userId: string): Promise<string | null> {
    const names = await this.gateway.list(userId, PREFIX);
    // O momento tem 13 dígitos, então a ordem de texto é a ordem do tempo.
    const latest = [...names].sort().pop();
    if (latest === undefined) return null;
    return this.gateway.signUrl(`${userId}/${latest}`, AVATAR_URL_TTL_SECONDS);
  }

  async set(userId: string, sourceUri: string): Promise<string> {
    const prepared = await this.preparePhoto(sourceUri);
    const name = `${PREFIX}${String(this.now().getTime()).padStart(13, '0')}.jpg`;
    const older = await this.gateway.list(userId, PREFIX).catch(() => []);
    await this.gateway.upload(`${userId}/${name}`, await this.readPhoto(prepared.uri));
    const stale = older.filter((file) => file !== name).map((file) => `${userId}/${file}`);
    // A foto nova já vale; um avatar antigo que sobrar só ocupa espaço e sai na próxima troca.
    if (stale.length > 0) await this.gateway.remove(stale).catch(() => undefined);
    return prepared.uri;
  }

  async remove(userId: string): Promise<void> {
    const names = await this.gateway.list(userId, PREFIX);
    if (names.length === 0) return;
    await this.gateway.remove(names.map((name) => `${userId}/${name}`));
  }
}
