import { parseSupabaseConfig } from './config';

/** JWT de mentira com o payload dado (só o payload importa para o teste). */
function fakeJwt(payload: object): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${part({ alg: 'HS256', typ: 'JWT' })}.${part(payload)}.assinatura`;
}

describe('parseSupabaseConfig', () => {
  test('sem URL ou sem chave não há configuração', () => {
    expect(parseSupabaseConfig(undefined, 'sb_publishable_x')).toBeNull();
    expect(parseSupabaseConfig('https://abc.supabase.co', undefined)).toBeNull();
    expect(parseSupabaseConfig('  ', '  ')).toBeNull();
  });

  test('apara espaços e tira a barra final da URL', () => {
    expect(parseSupabaseConfig(' https://abc.supabase.co/ ', ' sb_publishable_x ')).toEqual({
      url: 'https://abc.supabase.co',
      publishableKey: 'sb_publishable_x',
    });
  });

  test('URL que não é https é recusada', () => {
    expect(() => parseSupabaseConfig('abc.supabase.co', 'sb_publishable_x')).toThrow('EXPO_PUBLIC_SUPABASE_URL');
  });

  test('chave secreta é recusada', () => {
    expect(() => parseSupabaseConfig('https://abc.supabase.co', 'sb_secret_x')).toThrow('chave secreta');
  });

  test('JWT antigo de service_role é recusado, mas o de anon é aceito', () => {
    expect(() => parseSupabaseConfig('https://abc.supabase.co', fakeJwt({ role: 'service_role' }))).toThrow('chave secreta');
    const anon = fakeJwt({ role: 'anon' });
    expect(parseSupabaseConfig('https://abc.supabase.co', anon)?.publishableKey).toBe(anon);
  });
});
