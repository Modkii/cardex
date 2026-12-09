import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import type { User } from '../../domain/types';
import {
  AuthError,
  isValidEmail,
  isValidName,
  MIN_PASSWORD_LENGTH,
  normalizeEmail,
  normalizeName,
  type AuthService,
} from '../AuthService';

const USERS_KEY = 'cardex.users';
const SESSION_KEY = 'cardex.session';

interface StoredUser {
  id: string;
  email: string;
  passwordHash: string;
  name?: string;
}

interface Session {
  userId: string;
}

async function readJson<T>(key: string, fallback: T): Promise<T> {
  const raw = await AsyncStorage.getItem(key);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function hashPassword(password: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, password);
}

function toUser(stored: StoredUser): User {
  const user: User = { id: stored.id, email: stored.email };
  if (stored.name) user.name = stored.name;
  return user;
}

/**
 * Login local da Fase 1: um substituto para desenvolvimento, não é segurança de verdade.
 * Guarda os usuários e um SHA-256 da senha no aparelho. A Fase 2 troca por Supabase Auth.
 */
export class LocalAuthService implements AuthService {
  async getCurrentUser(): Promise<User | null> {
    const session = await readJson<Session | null>(SESSION_KEY, null);
    if (!session) return null;
    const user = (await this.users()).find((u) => u.id === session.userId);
    if (!user) {
      await AsyncStorage.removeItem(SESSION_KEY);
      return null;
    }
    return toUser(user);
  }

  async signUp(email: string, password: string): Promise<User> {
    const normalized = normalizeEmail(email);
    if (!isValidEmail(normalized)) throw new AuthError('invalid_email');
    if (password.length < MIN_PASSWORD_LENGTH) throw new AuthError('weak_password');

    const users = await this.users();
    if (users.some((u) => u.email === normalized)) throw new AuthError('email_taken');

    const stored: StoredUser = {
      id: Crypto.randomUUID(),
      email: normalized,
      passwordHash: await hashPassword(password),
    };
    await AsyncStorage.setItem(USERS_KEY, JSON.stringify([...users, stored]));
    await this.startSession(stored);
    return toUser(stored);
  }

  async signIn(email: string, password: string): Promise<User> {
    const normalized = normalizeEmail(email);
    if (!isValidEmail(normalized)) throw new AuthError('invalid_email');

    const user = (await this.users()).find((u) => u.email === normalized);
    if (!user || user.passwordHash !== (await hashPassword(password))) {
      throw new AuthError('invalid_credentials');
    }
    await this.startSession(user);
    return toUser(user);
  }

  async signOut(): Promise<void> {
    await AsyncStorage.removeItem(SESSION_KEY);
  }

  async updateName(name: string): Promise<User> {
    const session = await readJson<Session | null>(SESSION_KEY, null);
    const users = await this.users();
    const index = session ? users.findIndex((u) => u.id === session.userId) : -1;
    if (index === -1) throw new AuthError('unknown');
    if (!isValidName(name)) throw new AuthError('invalid_name');
    const updated: StoredUser = { ...users[index], name: normalizeName(name) };
    await AsyncStorage.setItem(USERS_KEY, JSON.stringify(users.map((u, i) => (i === index ? updated : u))));
    return toUser(updated);
  }

  private users(): Promise<StoredUser[]> {
    return readJson<StoredUser[]>(USERS_KEY, []);
  }

  private async startSession(user: StoredUser): Promise<void> {
    const session: Session = { userId: user.id };
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
}
