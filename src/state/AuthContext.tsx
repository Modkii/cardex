import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { AuthError, type AuthErrorCode } from '../data/AuthService';
import { useServices } from '../data/services';
import type { User } from '../domain/types';

export interface AuthContextValue {
  user: User | null;
  /** true enquanto a sessão salva ainda não foi lida */
  loading: boolean;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Troca o nome do usuário logado; lança AuthError (ver `authErrorMessage`). */
  updateName(name: string): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }): ReactElement {
  const { auth } = useServices();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    auth
      .getCurrentUser()
      .then((saved) => {
        if (active) setUser(saved);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [auth]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      setUser(await auth.signIn(email, password));
    },
    [auth],
  );
  const signUp = useCallback(
    async (email: string, password: string) => {
      setUser(await auth.signUp(email, password));
    },
    [auth],
  );
  const signOut = useCallback(async () => {
    await auth.signOut();
    setUser(null);
  }, [auth]);

  const updateName = useCallback(
    async (name: string) => {
      setUser(await auth.updateName(name));
    },
    [auth],
  );

  const value = useMemo(
    () => ({ user, loading, signIn, signUp, signOut, updateName }),
    [user, loading, signIn, signUp, signOut, updateName],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth precisa ser usado dentro de um AuthProvider.');
  return value;
}

const MESSAGES: Record<AuthErrorCode, string> = {
  invalid_email: 'E-mail inválido.',
  weak_password: 'A senha precisa ter pelo menos 6 caracteres.',
  email_taken: 'Já existe uma conta com esse e-mail.',
  invalid_credentials: 'E-mail ou senha incorretos.',
  email_not_confirmed: 'Confirme seu e-mail pelo link que enviamos e depois entre.',
  confirmation_required: 'Conta criada. Confirme pelo link que enviamos ao seu e-mail e depois entre.',
  network: 'Sem conexão. Verifique a internet e tente de novo.',
  rate_limited: 'Muitas tentativas. Espere um pouco e tente de novo.',
  invalid_name: 'Escreva um nome de 1 a 40 caracteres.',
  unknown: 'Não foi possível concluir. Tente de novo.',
};

export function authErrorMessage(error: unknown): string {
  return MESSAGES[error instanceof AuthError ? error.code : 'unknown'];
}
