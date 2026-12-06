export interface SupabaseConfig {
  url: string;
  /** Chave pública do projeto (`sb_publishable_…`). Nunca a chave secreta. */
  publishableKey: string;
}

/** Papel (`role`) dentro de uma chave antiga em formato JWT; null se a chave não for um JWT legível. */
function jwtRole(key: string): string | null {
  const payload = key.split('.')[1];
  if (!payload) return null;
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const role: unknown = (JSON.parse(globalThis.atob(base64)) as { role?: unknown }).role;
    return typeof role === 'string' ? role : null;
  } catch {
    return null;
  }
}

function isSecretKey(key: string): boolean {
  return key.startsWith('sb_secret_') || jwtRole(key) === 'service_role';
}

/**
 * Valida os dois valores do `.env`. Sem um deles não há configuração (o app usa os dados locais).
 * Valor errado lança erro: é melhor parar na abertura do que mandar uma chave secreta no app.
 */
export function parseSupabaseConfig(url: string | undefined, key: string | undefined): SupabaseConfig | null {
  const cleanUrl = (url ?? '').trim().replace(/\/+$/, '');
  const cleanKey = (key ?? '').trim();
  if (cleanUrl === '' || cleanKey === '') return null;
  if (!/^https:\/\/[^\s/]+$/.test(cleanUrl)) {
    throw new Error('EXPO_PUBLIC_SUPABASE_URL precisa ser a URL do projeto, como https://abc.supabase.co.');
  }
  if (isSecretKey(cleanKey)) {
    throw new Error('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY recebeu uma chave secreta. Use a chave publishable do projeto.');
  }
  return { url: cleanUrl, publishableKey: cleanKey };
}

/** Lê o `.env`. O acesso tem de ser literal: é assim que o Expo embute as variáveis no app. */
export function getSupabaseConfig(): SupabaseConfig | null {
  return parseSupabaseConfig(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}
