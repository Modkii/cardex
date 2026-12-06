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
}

/** Mesmas regras do Supabase: e-mail com formato válido e senha com no mínimo 6 caracteres. */
export const MIN_PASSWORD_LENGTH = 6;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
