import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User } from '../../domain/types';
import {
  AuthError,
  isValidEmail,
  isValidName,
  MIN_PASSWORD_LENGTH,
  normalizeEmail,
  normalizeName,
  type AuthErrorCode,
  type AuthService,
} from '../AuthService';

/** O que o serviço usa de um erro do Supabase Auth. */
export interface AuthGatewayError {
  name?: string;
  code?: string;
  status?: number;
  message?: string;
}

export interface AuthGatewayUser {
  id: string;
  email?: string | null;
  identities?: unknown[] | null;
  /** Dados livres do usuário no Supabase Auth; o app guarda ali o nome (`name`). */
  user_metadata?: Record<string, unknown> | null;
}

/** A parte de `client.auth` (supabase-js) que o serviço usa; nos testes entra um fake. */
export interface AuthGateway {
  getSession(): Promise<{ data: { session: { user: AuthGatewayUser } | null }; error: AuthGatewayError | null }>;
  signUp(credentials: { email: string; password: string }): Promise<{
    data: { user: AuthGatewayUser | null; session: unknown | null };
    error: AuthGatewayError | null;
  }>;
  signInWithPassword(credentials: { email: string; password: string }): Promise<{
    data: { user: AuthGatewayUser | null };
    error: AuthGatewayError | null;
  }>;
  signOut(options: { scope: 'local' }): Promise<{ error: AuthGatewayError | null }>;
  /** Junta `data` aos dados do usuário logado (as chaves que não vierem ficam como estão). */
  updateUser(attributes: { data: Record<string, unknown> }): Promise<{
    data: { user: AuthGatewayUser | null };
    error: AuthGatewayError | null;
  }>;
}

/** Último usuário que entrou neste aparelho; mantém o app logado quando abre sem internet. */
export const LAST_USER_KEY = 'cardex.auth.lastUser';
/**
 * Quanto o app espera a sessão antes de abrir com o último usuário. Sem internet e com o token
 * vencido, o supabase-js insiste em renovar por uns 25 s antes de responder ao `getSession`.
 */
export const SESSION_WAIT_MS = 2500;

const CODES: Record<string, AuthErrorCode> = {
  invalid_credentials: 'invalid_credentials',
  email_not_confirmed: 'email_not_confirmed',
  user_already_exists: 'email_taken',
  email_exists: 'email_taken',
  weak_password: 'weak_password',
  email_address_invalid: 'invalid_email',
  validation_failed: 'invalid_email',
  over_email_send_rate_limit: 'rate_limited',
  over_request_rate_limit: 'rate_limited',
};

export function mapAuthError(error: AuthGatewayError): AuthErrorCode {
  if (error.name === 'AuthRetryableFetchError') return 'network';
  return (error.code !== undefined ? CODES[error.code] : undefined) ?? 'unknown';
}

/** Chamada que nem chegou a responder: `fetch` sem rede lança TypeError. */
function thrownToAuthError(error: unknown): AuthError {
  if (error instanceof AuthError) return error;
  return new AuthError(error instanceof TypeError ? 'network' : 'unknown');
}

function toUser(remote: AuthGatewayUser): User {
  const name = remote.user_metadata?.name;
  const user: User = { id: remote.id, email: remote.email ?? '' };
  if (typeof name === 'string' && normalizeName(name) !== '') user.name = normalizeName(name);
  return user;
}

/** Login com Supabase Auth (e-mail e senha). A sessão em si fica com o supabase-js. */
export class SupabaseAuthService implements AuthService {
  constructor(private readonly auth: AuthGateway) {}

  async getCurrentUser(): Promise<User | null> {
    const saved = await this.lastUser();
    const session = this.sessionUser(saved);
    // Sem ninguém salvo não há o que mostrar antes da resposta: espera o tempo que for.
    if (saved === null) return session;
    // Se o limite ganhar, a resposta atrasada não tem mais quem a espere.
    session.catch(() => undefined);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const limit = new Promise<User>((resolve) => {
      timer = setTimeout(() => resolve(saved), SESSION_WAIT_MS);
    });
    try {
      return await Promise.race([session, limit]);
    } finally {
      clearTimeout(timer);
    }
  }

  /** O usuário da sessão guardada pelo supabase-js; sem rede para conferir, vale o último que entrou. */
  private async sessionUser(saved: User | null): Promise<User | null> {
    let result: Awaited<ReturnType<AuthGateway['getSession']>>;
    try {
      result = await this.auth.getSession();
    } catch {
      return saved;
    }
    if (result.data.session) return this.remember(toUser(result.data.session.user));
    // Token vencido e sem rede para renovar: a sessão continua guardada, então a pessoa continua logada.
    if (result.error && mapAuthError(result.error) === 'network') return saved;
    await AsyncStorage.removeItem(LAST_USER_KEY);
    return null;
  }

  async signUp(email: string, password: string): Promise<User> {
    const normalized = normalizeEmail(email);
    if (!isValidEmail(normalized)) throw new AuthError('invalid_email');
    if (password.length < MIN_PASSWORD_LENGTH) throw new AuthError('weak_password');
    const { data, error } = await this.call(() => this.auth.signUp({ email: normalized, password }));
    if (error) throw new AuthError(mapAuthError(error));
    if (!data.user) throw new AuthError('unknown');
    if (!data.session) {
      // Com a confirmação ligada, o Supabase esconde que o e-mail já existe: devolve um usuário sem identidades.
      throw new AuthError(data.user.identities?.length === 0 ? 'email_taken' : 'confirmation_required');
    }
    return this.remember(toUser(data.user));
  }

  async signIn(email: string, password: string): Promise<User> {
    const { data, error } = await this.call(() =>
      this.auth.signInWithPassword({ email: normalizeEmail(email), password }),
    );
    if (error) throw new AuthError(mapAuthError(error));
    if (!data.user) throw new AuthError('unknown');
    return this.remember(toUser(data.user));
  }

  async updateName(name: string): Promise<User> {
    if (!isValidName(name)) throw new AuthError('invalid_name');
    const { data, error } = await this.call(() => this.auth.updateUser({ data: { name: normalizeName(name) } }));
    if (error) throw new AuthError(mapAuthError(error));
    if (!data.user) throw new AuthError('unknown');
    return this.remember(toUser(data.user));
  }

  async signOut(): Promise<void> {
    // Com `scope: 'local'` o supabase-js apaga a sessão do aparelho antes de falar com o servidor.
    // Se ele respondeu, mesmo com erro de rede, a pessoa já saiu; só uma chamada que lança deixa tudo como estava.
    await this.call(() => this.auth.signOut({ scope: 'local' }));
    await AsyncStorage.removeItem(LAST_USER_KEY);
  }

  private async call<T>(request: () => Promise<T>): Promise<T> {
    try {
      return await request();
    } catch (error) {
      throw thrownToAuthError(error);
    }
  }

  private async remember(user: User): Promise<User> {
    await AsyncStorage.setItem(LAST_USER_KEY, JSON.stringify(user));
    return user;
  }

  private async lastUser(): Promise<User | null> {
    const raw = await AsyncStorage.getItem(LAST_USER_KEY);
    if (raw === null) return null;
    try {
      const saved = JSON.parse(raw) as Partial<User> | null;
      if (typeof saved?.id !== 'string' || typeof saved.email !== 'string') return null;
      const user: User = { id: saved.id, email: saved.email };
      if (typeof saved.name === 'string' && saved.name !== '') user.name = saved.name;
      return user;
    } catch {
      return null;
    }
  }
}
