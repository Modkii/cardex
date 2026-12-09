import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthError, type AuthErrorCode } from '../AuthService';
import { LAST_USER_KEY, SESSION_WAIT_MS, SupabaseAuthService, mapAuthError, type AuthGateway } from './SupabaseAuthService';

const remoteUser = { id: 'u1', email: 'gabriel@example.com', identities: [{}] };
const user = { id: 'u1', email: 'gabriel@example.com' };
const networkError = { name: 'AuthRetryableFetchError', message: 'Network request failed', status: 0 };

function makeGateway(overrides: Partial<AuthGateway> = {}) {
  const gateway = {
    getSession: jest.fn<ReturnType<AuthGateway['getSession']>, []>(async () => ({ data: { session: null }, error: null })),
    signUp: jest.fn<ReturnType<AuthGateway['signUp']>, Parameters<AuthGateway['signUp']>>(async () => ({
      data: { user: remoteUser, session: {} },
      error: null,
    })),
    signInWithPassword: jest.fn<ReturnType<AuthGateway['signInWithPassword']>, Parameters<AuthGateway['signInWithPassword']>>(
      async () => ({ data: { user: remoteUser }, error: null }),
    ),
    signOut: jest.fn<ReturnType<AuthGateway['signOut']>, Parameters<AuthGateway['signOut']>>(async () => ({ error: null })),
    updateUser: jest.fn<ReturnType<AuthGateway['updateUser']>, Parameters<AuthGateway['updateUser']>>(async () => ({
      data: { user: remoteUser },
      error: null,
    })),
    ...overrides,
  };
  return gateway;
}

async function codeOf(promise: Promise<unknown>): Promise<AuthErrorCode | 'no-error'> {
  try {
    await promise;
    return 'no-error';
  } catch (e) {
    if (e instanceof AuthError) return e.code;
    throw e;
  }
}

async function savedUser(): Promise<unknown> {
  const raw = await AsyncStorage.getItem(LAST_USER_KEY);
  return raw === null ? null : JSON.parse(raw);
}

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('mapAuthError', () => {
  test('traduz os códigos do Supabase', () => {
    expect(mapAuthError({ code: 'invalid_credentials' })).toBe('invalid_credentials');
    expect(mapAuthError({ code: 'email_not_confirmed' })).toBe('email_not_confirmed');
    expect(mapAuthError({ code: 'user_already_exists' })).toBe('email_taken');
    expect(mapAuthError({ code: 'email_exists' })).toBe('email_taken');
    expect(mapAuthError({ code: 'weak_password' })).toBe('weak_password');
    expect(mapAuthError({ code: 'email_address_invalid' })).toBe('invalid_email');
    expect(mapAuthError({ code: 'validation_failed' })).toBe('invalid_email');
    expect(mapAuthError({ code: 'over_email_send_rate_limit' })).toBe('rate_limited');
    expect(mapAuthError({ code: 'over_request_rate_limit' })).toBe('rate_limited');
  });

  test('falha de rede vira network e o resto vira unknown', () => {
    expect(mapAuthError(networkError)).toBe('network');
    expect(mapAuthError({ code: 'unexpected_failure' })).toBe('unknown');
    expect(mapAuthError({})).toBe('unknown');
  });
});

describe('SupabaseAuthService.signIn', () => {
  test('normaliza o e-mail, devolve o usuário e guarda o último usuário', async () => {
    const gateway = makeGateway();
    const service = new SupabaseAuthService(gateway);
    await expect(service.signIn('  Gabriel@Example.com ', 'segredo')).resolves.toEqual(user);
    expect(gateway.signInWithPassword).toHaveBeenCalledWith({ email: 'gabriel@example.com', password: 'segredo' });
    expect(await savedUser()).toEqual(user);
  });

  test.each([
    [{ code: 'invalid_credentials' }, 'invalid_credentials'],
    [{ code: 'email_not_confirmed' }, 'email_not_confirmed'],
    [networkError, 'network'],
  ])('erro %j vira AuthError %s', async (error, expected) => {
    const gateway = makeGateway({ signInWithPassword: jest.fn(async () => ({ data: { user: null }, error })) });
    expect(await codeOf(new SupabaseAuthService(gateway).signIn('gabriel@example.com', 'segredo'))).toBe(expected);
    expect(await savedUser()).toBeNull();
  });

  test('gateway que rejeita (sem resposta) vira network', async () => {
    const gateway = makeGateway({ signInWithPassword: jest.fn(async () => { throw new TypeError('Network request failed'); }) });
    expect(await codeOf(new SupabaseAuthService(gateway).signIn('gabriel@example.com', 'segredo'))).toBe('network');
  });
});

describe('SupabaseAuthService.signUp', () => {
  test('e-mail inválido e senha curta param antes da rede', async () => {
    const gateway = makeGateway();
    const service = new SupabaseAuthService(gateway);
    expect(await codeOf(service.signUp('sem-arroba', 'segredo'))).toBe('invalid_email');
    expect(await codeOf(service.signUp('gabriel@example.com', '12345'))).toBe('weak_password');
    expect(gateway.signUp).not.toHaveBeenCalled();
  });

  test('com sessão na resposta, devolve o usuário e guarda o último usuário', async () => {
    const gateway = makeGateway();
    await expect(new SupabaseAuthService(gateway).signUp(' Gabriel@Example.com', 'segredo')).resolves.toEqual(user);
    expect(gateway.signUp).toHaveBeenCalledWith({ email: 'gabriel@example.com', password: 'segredo' });
    expect(await savedUser()).toEqual(user);
  });

  test('sem sessão (confirmação de e-mail ligada) pede a confirmação', async () => {
    const gateway = makeGateway({ signUp: jest.fn(async () => ({ data: { user: remoteUser, session: null }, error: null })) });
    expect(await codeOf(new SupabaseAuthService(gateway).signUp('gabriel@example.com', 'segredo'))).toBe('confirmation_required');
    expect(await savedUser()).toBeNull();
  });

  test('sem sessão e sem identidades é e-mail já cadastrado (resposta disfarçada)', async () => {
    const gateway = makeGateway({
      signUp: jest.fn(async () => ({ data: { user: { ...remoteUser, identities: [] }, session: null }, error: null })),
    });
    expect(await codeOf(new SupabaseAuthService(gateway).signUp('gabriel@example.com', 'segredo'))).toBe('email_taken');
  });

  test.each([
    [{ code: 'user_already_exists' }, 'email_taken'],
    [{ code: 'over_email_send_rate_limit' }, 'rate_limited'],
    [{ code: 'email_address_not_authorized' }, 'unknown'],
    [networkError, 'network'],
  ])('erro %j vira AuthError %s', async (error, expected) => {
    const gateway = makeGateway({ signUp: jest.fn(async () => ({ data: { user: null, session: null }, error })) });
    expect(await codeOf(new SupabaseAuthService(gateway).signUp('gabriel@example.com', 'segredo'))).toBe(expected);
  });
});

describe('SupabaseAuthService.getCurrentUser', () => {
  test('com sessão devolve o usuário e atualiza o último usuário', async () => {
    const gateway = makeGateway({ getSession: jest.fn(async () => ({ data: { session: { user: remoteUser } }, error: null })) });
    await expect(new SupabaseAuthService(gateway).getCurrentUser()).resolves.toEqual(user);
    expect(await savedUser()).toEqual(user);
  });

  test('sem sessão e sem erro devolve null e esquece o último usuário', async () => {
    await AsyncStorage.setItem(LAST_USER_KEY, JSON.stringify(user));
    await expect(new SupabaseAuthService(makeGateway()).getCurrentUser()).resolves.toBeNull();
    expect(await savedUser()).toBeNull();
  });

  test('sem internet e com token vencido, quem já entrou continua logado', async () => {
    await AsyncStorage.setItem(LAST_USER_KEY, JSON.stringify(user));
    const gateway = makeGateway({ getSession: jest.fn(async () => ({ data: { session: null }, error: networkError })) });
    await expect(new SupabaseAuthService(gateway).getCurrentUser()).resolves.toEqual(user);
    expect(await savedUser()).toEqual(user);
  });

  test('renovação que não responde (sem internet o supabase-js insiste por ~25 s): com usuário salvo, responde em SESSION_WAIT_MS', async () => {
    await AsyncStorage.setItem(LAST_USER_KEY, JSON.stringify(user));
    const gateway = makeGateway({ getSession: jest.fn(() => new Promise<never>(() => undefined)) });
    jest.useFakeTimers();
    try {
      let outcome: unknown = 'pendente';
      void new SupabaseAuthService(gateway).getCurrentUser().then((value) => { outcome = value; });
      await jest.advanceTimersByTimeAsync(SESSION_WAIT_MS - 1);
      expect(outcome).toBe('pendente');
      await jest.advanceTimersByTimeAsync(1);
      expect(outcome).toEqual(user);
      expect(SESSION_WAIT_MS).toBeLessThanOrEqual(3000);
    } finally {
      jest.useRealTimers();
    }
  });

  test('sessão que chega antes do limite vale mais do que o usuário salvo', async () => {
    await AsyncStorage.setItem(LAST_USER_KEY, JSON.stringify({ id: 'antigo', email: 'antigo@example.com' }));
    const gateway = makeGateway({ getSession: jest.fn(async () => ({ data: { session: { user: remoteUser } }, error: null })) });
    await expect(new SupabaseAuthService(gateway).getCurrentUser()).resolves.toEqual(user);
    expect(await savedUser()).toEqual(user);
  });

  test('sem usuário salvo não há o que mostrar antes: espera o getSession o tempo que for', async () => {
    const gateway = makeGateway({
      getSession: jest.fn(
        () =>
          new Promise<Awaited<ReturnType<AuthGateway['getSession']>>>((resolve) => {
            setTimeout(() => resolve({ data: { session: { user: remoteUser } }, error: null }), SESSION_WAIT_MS * 4);
          }),
      ),
    });
    jest.useFakeTimers();
    try {
      let outcome: unknown = 'pendente';
      void new SupabaseAuthService(gateway).getCurrentUser().then((value) => { outcome = value; });
      await jest.advanceTimersByTimeAsync(SESSION_WAIT_MS * 2);
      expect(outcome).toBe('pendente');
      await jest.advanceTimersByTimeAsync(SESSION_WAIT_MS * 2);
      expect(outcome).toEqual(user);
    } finally {
      jest.useRealTimers();
    }
  });

  test('getSession que rejeita também cai no último usuário', async () => {
    await AsyncStorage.setItem(LAST_USER_KEY, JSON.stringify(user));
    const gateway = makeGateway({ getSession: jest.fn(async () => { throw new TypeError('Network request failed'); }) });
    await expect(new SupabaseAuthService(gateway).getCurrentUser()).resolves.toEqual(user);
  });

  test('sem internet e sem último usuário devolve null', async () => {
    const gateway = makeGateway({ getSession: jest.fn(async () => ({ data: { session: null }, error: networkError })) });
    await expect(new SupabaseAuthService(gateway).getCurrentUser()).resolves.toBeNull();
  });

  test('erro que não é de rede (sessão recusada) devolve null e esquece o último usuário', async () => {
    await AsyncStorage.setItem(LAST_USER_KEY, JSON.stringify(user));
    const gateway = makeGateway({
      getSession: jest.fn(async () => ({ data: { session: null }, error: { name: 'AuthApiError', code: 'refresh_token_not_found', status: 400 } })),
    });
    await expect(new SupabaseAuthService(gateway).getCurrentUser()).resolves.toBeNull();
    expect(await savedUser()).toBeNull();
  });

  test('último usuário corrompido é ignorado', async () => {
    await AsyncStorage.setItem(LAST_USER_KEY, '{não é json');
    const gateway = makeGateway({ getSession: jest.fn(async () => ({ data: { session: null }, error: networkError })) });
    await expect(new SupabaseAuthService(gateway).getCurrentUser()).resolves.toBeNull();
  });
});

describe('SupabaseAuthService.signOut', () => {
  test('sai só deste aparelho e esquece o último usuário', async () => {
    await AsyncStorage.setItem(LAST_USER_KEY, JSON.stringify(user));
    const gateway = makeGateway();
    await new SupabaseAuthService(gateway).signOut();
    expect(gateway.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(await savedUser()).toBeNull();
  });

  test('sem internet sair vale do mesmo jeito: o supabase-js já apagou a sessão do aparelho', async () => {
    await AsyncStorage.setItem(LAST_USER_KEY, JSON.stringify(user));
    const gateway = makeGateway({ signOut: jest.fn(async () => ({ error: networkError })) });
    await expect(new SupabaseAuthService(gateway).signOut()).resolves.toBeUndefined();
    expect(await savedUser()).toBeNull();
  });

  test('se a chamada de sair lança (nem chegou a responder), avisa e mantém o último usuário', async () => {
    await AsyncStorage.setItem(LAST_USER_KEY, JSON.stringify(user));
    const gateway = makeGateway({ signOut: jest.fn(async () => { throw new Error('boom'); }) });
    expect(await codeOf(new SupabaseAuthService(gateway).signOut())).toBe('unknown');
    expect(await savedUser()).toEqual(user);
  });
});

describe('SupabaseAuthService: nome', () => {
  const named = { ...remoteUser, user_metadata: { name: 'Gabriel Coelho' } };

  function withUpdateUser(result: Awaited<ReturnType<AuthGateway['updateUser']>>) {
    return jest.fn<ReturnType<AuthGateway['updateUser']>, Parameters<AuthGateway['updateUser']>>(async () => result);
  }

  test('o nome vem dos dados do usuário no Supabase e é guardado com o último usuário', async () => {
    const gateway = makeGateway({ signInWithPassword: jest.fn(async () => ({ data: { user: named }, error: null })) });
    const service = new SupabaseAuthService(gateway);
    await expect(service.signIn('gabriel@example.com', 'segredo')).resolves.toEqual({ ...user, name: 'Gabriel Coelho' });
    expect(await savedUser()).toEqual({ ...user, name: 'Gabriel Coelho' });
  });

  test('sem nome nos dados, o usuário fica sem nome; um nome que não é texto é ignorado', async () => {
    const odd = { ...remoteUser, user_metadata: { name: 42 } };
    const gateway = makeGateway({ signInWithPassword: jest.fn(async () => ({ data: { user: odd }, error: null })) });
    await expect(new SupabaseAuthService(gateway).signIn('gabriel@example.com', 'segredo')).resolves.toEqual(user);
  });

  test('sem rede, o app abre com o nome do último usuário', async () => {
    await AsyncStorage.setItem(LAST_USER_KEY, JSON.stringify({ ...user, name: 'Gabriel' }));
    const gateway = makeGateway({ getSession: jest.fn(async () => ({ data: { session: null }, error: networkError })) });
    await expect(new SupabaseAuthService(gateway).getCurrentUser()).resolves.toEqual({ ...user, name: 'Gabriel' });
  });

  test('updateName grava o nome normalizado no Supabase e devolve o usuário atualizado', async () => {
    const updateUser = withUpdateUser({ data: { user: named }, error: null });
    const service = new SupabaseAuthService(makeGateway({ updateUser }));
    await expect(service.updateName('  Gabriel   Coelho ')).resolves.toEqual({ ...user, name: 'Gabriel Coelho' });
    expect(updateUser).toHaveBeenCalledWith({ data: { name: 'Gabriel Coelho' } });
    expect(await savedUser()).toEqual({ ...user, name: 'Gabriel Coelho' });
  });

  test('nome vazio ou longo demais nem chega ao Supabase', async () => {
    const updateUser = withUpdateUser({ data: { user: named }, error: null });
    const service = new SupabaseAuthService(makeGateway({ updateUser }));
    expect(await codeOf(service.updateName('   '))).toBe('invalid_name');
    expect(await codeOf(service.updateName('a'.repeat(41)))).toBe('invalid_name');
    expect(updateUser).not.toHaveBeenCalled();
  });

  test('sem rede, updateName falha com network', async () => {
    const updateUser = withUpdateUser({ data: { user: null }, error: networkError });
    expect(await codeOf(new SupabaseAuthService(makeGateway({ updateUser })).updateName('Gabriel'))).toBe('network');
    const throwing = jest.fn(async () => {
      throw new TypeError('Network request failed');
    });
    expect(await codeOf(new SupabaseAuthService(makeGateway({ updateUser: throwing })).updateName('Gabriel'))).toBe('network');
  });
});
