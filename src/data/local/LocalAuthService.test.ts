import AsyncStorage from '@react-native-async-storage/async-storage';
import { createHash } from 'crypto';
import { AuthError, type AuthErrorCode } from '../AuthService';
import { LocalAuthService } from './LocalAuthService';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

beforeEach(async () => {
  await AsyncStorage.clear();
});

async function expectAuthError(promise: Promise<unknown>, code: AuthErrorCode) {
  await expect(promise).rejects.toBeInstanceOf(AuthError);
  await expect(promise).rejects.toMatchObject({ code });
}

test('signUp + signIn + sessão persistida', async () => {
  const auth = new LocalAuthService();

  const user = await auth.signUp('  Gabriel@Exemplo.com ', 'segredo1');
  expect(user.email).toBe('gabriel@exemplo.com');
  expect(user.id).toMatch(UUID);
  expect(await auth.getCurrentUser()).toEqual(user);

  await auth.signOut();
  expect(await auth.signIn('GABRIEL@exemplo.com', 'segredo1')).toEqual(user);

  // Outra instância (como ao reabrir o app) encontra a mesma sessão.
  expect(await new LocalAuthService().getCurrentUser()).toEqual(user);
});

test('e-mail inválido → invalid_email', async () => {
  const auth = new LocalAuthService();
  await expectAuthError(auth.signUp('sem-arroba', 'segredo1'), 'invalid_email');
  await expectAuthError(auth.signUp('a@b', 'segredo1'), 'invalid_email');
  await expectAuthError(auth.signIn('', 'segredo1'), 'invalid_email');
});

test('senha de 5 caracteres → weak_password', async () => {
  const auth = new LocalAuthService();
  await expectAuthError(auth.signUp('a@b.co', '12345'), 'weak_password');
  expect(await auth.getCurrentUser()).toBeNull();
});

test('e-mail repetido (caixa diferente) → email_taken', async () => {
  const auth = new LocalAuthService();
  await auth.signUp('a@b.co', 'segredo1');
  await expectAuthError(auth.signUp(' A@B.CO ', 'outra123'), 'email_taken');
});

test('senha errada ou usuário desconhecido → invalid_credentials', async () => {
  const auth = new LocalAuthService();
  await auth.signUp('a@b.co', 'segredo1');
  await auth.signOut();
  await expectAuthError(auth.signIn('a@b.co', 'errada1'), 'invalid_credentials');
  await expectAuthError(auth.signIn('ninguem@b.co', 'segredo1'), 'invalid_credentials');
  expect(await auth.getCurrentUser()).toBeNull();
});

test('signOut → getCurrentUser null', async () => {
  const auth = new LocalAuthService();
  await auth.signUp('a@b.co', 'segredo1');
  await auth.signOut();
  expect(await auth.getCurrentUser()).toBeNull();
});

test('a senha é guardada como SHA-256, nunca em texto puro', async () => {
  await new LocalAuthService().signUp('a@b.co', 'segredo1');
  const stored = (await AsyncStorage.getItem('cardex.users')) ?? '';
  expect(stored).not.toContain('segredo1');
  expect(stored).toContain(createHash('sha256').update('segredo1').digest('hex'));
});

test('updateName guarda o nome normalizado e ele volta ao reabrir o app e ao entrar de novo', async () => {
  const auth = new LocalAuthService();
  const user = await auth.signUp('gabriel@exemplo.com', 'segredo1');
  expect(await auth.updateName('  Gabriel   Coelho ')).toEqual({ ...user, name: 'Gabriel Coelho' });
  expect(await new LocalAuthService().getCurrentUser()).toEqual({ ...user, name: 'Gabriel Coelho' });
  await auth.signOut();
  expect(await auth.signIn('gabriel@exemplo.com', 'segredo1')).toEqual({ ...user, name: 'Gabriel Coelho' });
});

test('updateName recusa nome vazio ou longo e não funciona sem ninguém logado', async () => {
  const auth = new LocalAuthService();
  await expectAuthError(auth.updateName('Gabriel'), 'unknown');
  await auth.signUp('gabriel@exemplo.com', 'segredo1');
  await expectAuthError(auth.updateName('  '), 'invalid_name');
  await expectAuthError(auth.updateName('a'.repeat(41)), 'invalid_name');
  expect((await auth.getCurrentUser())?.name).toBeUndefined();
});
