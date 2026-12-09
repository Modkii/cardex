import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import type { NewSighting, Sighting } from '../../domain/types';
import { preparePhoto } from '../photo';
import { DeleteRefusedError, type SightingsRepository } from '../SightingsRepository';
import { photoPathFor, rowToSighting, type NewSightingRow, type SightingRow } from './sightingRow';

/** O que o repositório precisa do Supabase. O adaptador real está em `sightingsGateway.ts`; nos testes entra um fake. */
export interface SightingsGateway {
  /** Capturas do usuário, da mais nova para a mais antiga, das posições `from` a `to` (inclusive). */
  selectPage(userId: string, from: number, to: number): Promise<SightingRow[]>;
  insert(row: NewSightingRow): Promise<SightingRow>;
  /** A captura com esse id, ou `null` se o banco confirmar que ela não existe. */
  findById(id: string): Promise<SightingRow | null>;
  /**
   * Apaga a linha; true se o banco apagou uma. Sem o `grant delete` na tabela, lança `DeleteRefusedError`;
   * com ele mas sem a política, o RLS só não apaga nada (false).
   */
  deleteRow(id: string): Promise<boolean>;
  upload(path: string, bytes: ArrayBuffer): Promise<void>;
  remove(path: string): Promise<void>;
  /** Caminho → URL assinada. Caminho sem arquivo fica de fora do mapa. */
  signUrls(paths: string[], expiresInSeconds: number): Promise<Map<string, string>>;
}

/** Validade da URL de cada foto. Depois de baixada, a foto vem do cache do aparelho (ver `photoSource`). */
export const SIGNED_URL_TTL_SECONDS = 60 * 60 * 24;
/** O Supabase devolve no máximo 1000 linhas por pedido. */
export const PAGE_SIZE = 1000;
/** Depois disso a leitura desiste, para a tela avisar e oferecer "Tentar de novo" em vez de carregar para sempre. */
export const LIST_TIMEOUT_MS = 10_000;

export interface SupabaseSightingsDeps {
  preparePhoto?: (uri: string) => Promise<{ uri: string }>;
  readPhoto?: (uri: string) => Promise<ArrayBuffer>;
  newId?: () => string;
  pageSize?: number;
}

/** Capturas no Supabase: linha em `public.sightings` e foto no bucket privado `sightings`. */
export class SupabaseSightingsRepository implements SightingsRepository {
  private readonly preparePhoto: (uri: string) => Promise<{ uri: string }>;
  private readonly readPhoto: (uri: string) => Promise<ArrayBuffer>;
  private readonly newId: () => string;
  private readonly pageSize: number;

  constructor(
    private readonly gateway: SightingsGateway,
    deps: SupabaseSightingsDeps = {},
  ) {
    this.preparePhoto = deps.preparePhoto ?? preparePhoto;
    this.readPhoto = deps.readPhoto ?? ((uri) => new File(uri).arrayBuffer());
    this.newId = deps.newId ?? (() => Crypto.randomUUID());
    this.pageSize = deps.pageSize ?? PAGE_SIZE;
  }

  async list(userId: string): Promise<Sighting[]> {
    const loading = this.loadAll(userId);
    // Se o limite ganhar, o erro atrasado da leitura não tem mais quem o espere.
    loading.catch(() => undefined);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const limit = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Supabase: ler as capturas demorou demais')), LIST_TIMEOUT_MS);
    });
    try {
      return await Promise.race([loading, limit]);
    } finally {
      clearTimeout(timer);
    }
  }

  private async loadAll(userId: string): Promise<Sighting[]> {
    const sightings: Sighting[] = [];
    for (let from = 0; ; from += this.pageSize) {
      const rows = await this.gateway.selectPage(userId, from, from + this.pageSize - 1);
      if (rows.length > 0) {
        const urls = await this.gateway.signUrls(
          rows.map((row) => row.photo_path),
          SIGNED_URL_TTL_SECONDS,
        );
        for (const row of rows) sightings.push(rowToSighting(row, urls.get(row.photo_path) ?? ''));
      }
      if (rows.length < this.pageSize) return sightings;
    }
  }

  async add(userId: string, input: NewSighting): Promise<Sighting> {
    const id = this.newId();
    const path = photoPathFor(userId, id);
    const prepared = await this.preparePhoto(input.sourcePhotoUri);
    // Foto primeiro: uma linha sem foto apareceria quebrada na Cardex; uma foto sem linha só ocupa espaço.
    await this.gateway.upload(path, await this.readPhoto(prepared.uri));
    let row: SightingRow;
    try {
      row = await this.gateway.insert({
        id,
        user_id: userId,
        generation_id: input.generationId,
        custom_name: input.customName,
        photo_path: path,
        taken_at: input.takenAt,
        source: input.source,
        lat: input.lat,
        lng: input.lng,
      });
    } catch (error) {
      // A resposta pode ter se perdido com a linha já gravada. Só o banco dizendo que ela não existe
      // libera apagar a foto; sem conseguir conferir, a foto fica (pode ser de uma captura salva).
      const saved = await this.gateway.findById(id).catch(() => undefined);
      if (saved === null) await this.gateway.remove(path).catch(() => undefined);
      if (!saved) throw error;
      row = saved;
    }
    // A foto preparada ainda está no aparelho: mostrar ela evita baixar o que acabou de subir.
    return rowToSighting(row, prepared.uri);
  }

  async remove(userId: string, id: string): Promise<void> {
    // Linha primeiro: uma foto sem linha só ocupa espaço; uma linha sem foto apareceria quebrada.
    const deleted = await this.gateway.deleteRow(id);
    // Nada apagado: ou ela já não existia (apagada em outro aparelho), ou o banco recusou.
    if (!deleted && (await this.gateway.findById(id)) !== null) throw new DeleteRefusedError();
    await this.gateway.remove(photoPathFor(userId, id)).catch(() => undefined);
  }
}
