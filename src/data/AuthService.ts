import type { User } from '../domain/types';

export type AuthErrorCode =
  | 'invalid_email'
  | 'weak_password'
  | 'email_taken'
  | 'invalid_credentials'
  /** Entrar antes de confirmar o e-mail (só com a confirmação ligada no Supabase). */
  | 'email_not_confirmed'
  /** Conta criada, mas falta confirmar pelo e-mail antes de entrar. */
  | 'confirmation_required'
  | 'network'
  | 'rate_limited'
  /** Nome vazio ou com mais de `MAX_NAME_LENGTH` caracteres. */
  | 'invalid_name'
  | 'unknown';

export class AuthError extends Error {
  constructor(public readonly code: AuthErrorCode) {
    super(code);
    this.name = 'AuthError';
  }
}

export interface AuthService {
  getCurrentUser(): Promise<User | null>;
  signUp(email: string, password: string): Promise<User>;
  signIn(email: string, password: string): Promise<User>;
  signOut(): Promise<void>;
  /** Troca o nome do usuário logado (normalizado com `normalizeName`) e devolve o usuário atualizado. */
  updateName(name: string): Promise<User>;
}

/** Mesmas regras do Supabase: e-mail com formato válido e senha com no mínimo 6 caracteres. */
export const MIN_PASSWORD_LENGTH = 6;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/** Tamanho máximo do nome: cabe numa linha do perfil. */
export const MAX_NAME_LENGTH = 40;

/** Tira os espaços das pontas e junta os repetidos (inclusive quebras de linha). */
export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export function isValidName(name: string): boolean {
  const normalized = normalizeName(name);
  return normalized.length > 0 && normalized.length <= MAX_NAME_LENGTH;
}

/** Como o app chama o usuário: pelo nome e, sem nome, pelo e-mail. */
export function displayName(user: User | null): string {
  if (user === null) return '';
  const name = user.name === undefined ? '' : normalizeName(user.name);
  return name === '' ? user.email : name;
}
