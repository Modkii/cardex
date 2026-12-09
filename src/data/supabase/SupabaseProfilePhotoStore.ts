import { File } from 'expo-file-system';
import { preparePhoto } from '../photo';
import { AVATAR_EDGE, type ProfilePhotoStore } from '../ProfilePhotoStore';

/** O que a foto de perfil precisa do Supabase. O adaptador real está em `profilePhotoGateway.ts`. */
export interface ProfilePhotoGateway {
  /** Caminho da foto guardado nos dados do usuário logado no Supabase Auth, ou null. */
  readAvatarPath(): Promise<string | null>;
  /** Guarda (ou, com null, tira) o caminho da foto nos dados do usuário logado. */
  saveAvatarPath(path: string | null): Promise<void>;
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
 * usuário, no mesmo bucket privado das capturas, e o caminho dele nos dados do
 * usuário no Supabase Auth (`avatar_path`). As políticas do bucket já deixam
 * cada usuário ler, enviar e apagar dentro da própria pasta, mas não
 * sobrescrever; por isso cada troca envia um arquivo novo e apaga os antigos.
 *
 * Até 2026-12-09 o app achava a foto listando a pasta, e o Gabriel via a foto
 * sumir ao reabrir o app; a listagem fica só para achar as fotos dessa época.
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
    const saved = await this.gateway.readAvatarPath();
    if (saved !== null && ownedBy(userId, saved)) return this.gateway.signUrl(saved, AVATAR_URL_TTL_SECONDS);
    const names = await this.gateway.list(userId, PREFIX);
    // O momento tem 13 dígitos, então a ordem de texto é a ordem do tempo.
    const latest = [...names].sort().pop();
    if (latest === undefined) return null;
    const path = `${userId}/${latest}`;
    // Foto de antes do caminho nos dados do usuário: guarda agora, para a próxima vez não depender da pasta.
    await this.gateway.saveAvatarPath(path).catch(() => undefined);
    return this.gateway.signUrl(path, AVATAR_URL_TTL_SECONDS);
  }

  async set(userId: string, sourceUri: string): Promise<string> {
    const prepared = await this.preparePhoto(sourceUri);
    const name = `${PREFIX}${String(this.now().getTime()).padStart(13, '0')}.jpg`;
    const path = `${userId}/${name}`;
    const previous = await this.gateway.readAvatarPath().catch(() => null);
    const older = await this.gateway.list(userId, PREFIX).catch(() => []);
    await this.gateway.upload(path, await this.readPhoto(prepared.uri));
    try {
      await this.gateway.saveAvatarPath(path);
    } catch (error) {
      // Sem o caminho nos dados do usuário, a foto nova não seria achada: ela sai e a anterior continua.
      await this.gateway.remove([path]).catch(() => undefined);
      throw error;
    }
    const stale = new Set(older.map((file) => `${userId}/${file}`));
    if (previous !== null && ownedBy(userId, previous)) stale.add(previous);
    stale.delete(path);
    // A foto nova já vale; um avatar antigo que sobrar só ocupa espaço e sai na próxima troca.
    if (stale.size > 0) await this.gateway.remove([...stale]).catch(() => undefined);
    return prepared.uri;
  }

  async remove(userId: string): Promise<void> {
    const saved = await this.gateway.readAvatarPath();
    if (saved !== null) await this.gateway.saveAvatarPath(null);
    const paths = new Set((await this.gateway.list(userId, PREFIX)).map((name) => `${userId}/${name}`));
    if (saved !== null && ownedBy(userId, saved)) paths.add(saved);
    if (paths.size === 0) return;
    await this.gateway.remove([...paths]);
  }
}

/** O caminho fica na pasta do usuário (as políticas do bucket só deixam ler a própria pasta). */
function ownedBy(userId: string, path: string): boolean {
  return path.startsWith(`${userId}/`);
}
