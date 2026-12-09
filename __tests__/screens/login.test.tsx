import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { testCatalog } from '../../src/catalog/fixture';
import LoginScreen from '../../src/app/(auth)/login';
import { AuthError, type AuthService } from '../../src/data/AuthService';
import { ServicesProvider, type Services } from '../../src/data/services';
import type { SightingsRepository } from '../../src/data/SightingsRepository';
import { AuthProvider } from '../../src/state/AuthContext';
import { noProfilePhoto } from '../../src/data/ProfilePhotoStore';
import { noShowroom } from '../../src/data/ShowroomStore';

const user = { id: 'u1', email: 'gabriel@example.com' };
const sightings: SightingsRepository = { list: jest.fn(async () => []), add: jest.fn(), remove: jest.fn(async () => undefined) };

function makeAuth(overrides: Partial<AuthService> = {}): AuthService {
  return {
    getCurrentUser: jest.fn(async () => null),
    signUp: jest.fn(async () => user),
    signIn: jest.fn(async () => user),
    signOut: jest.fn(async () => undefined),
    updateName: jest.fn(),
    ...overrides,
  };
}

async function renderLogin(auth: AuthService) {
  const services: Services = { auth, sightings, catalog: testCatalog, storage: 'local', profilePhoto: noProfilePhoto, showroom: noShowroom };
  await render(
    <ServicesProvider services={services}>
      <AuthProvider>
        <LoginScreen />
      </AuthProvider>
    </ServicesProvider>,
  );
  await screen.findByText('ENTRAR');
}

async function fillForm(email: string, password: string) {
  await fireEvent.changeText(screen.getByLabelText('E-mail'), email);
  await fireEvent.changeText(screen.getByLabelText('Senha'), password);
}

describe('LoginScreen', () => {
  test('entrar chama signIn com e-mail e senha', async () => {
    const auth = makeAuth();
    await renderLogin(auth);
    await fillForm('gabriel@example.com', 'segredo');
    await fireEvent.press(screen.getByText('ENTRAR'));
    await waitFor(() => expect(auth.signIn).toHaveBeenCalledWith('gabriel@example.com', 'segredo'));
    expect(auth.signUp).not.toHaveBeenCalled();
  });

  test('alternar para "Criar conta" e cadastrar chama signUp', async () => {
    const auth = makeAuth();
    await renderLogin(auth);
    await fireEvent.press(screen.getByText('Não tem conta? Criar conta'));
    await fillForm('novo@example.com', 'segredo');
    await fireEvent.press(screen.getByText('CRIAR CONTA'));
    await waitFor(() => expect(auth.signUp).toHaveBeenCalledWith('novo@example.com', 'segredo'));
    expect(auth.signIn).not.toHaveBeenCalled();
  });

  test('erro weak_password mostra a mensagem exata', async () => {
    const auth = makeAuth({ signUp: jest.fn(async () => { throw new AuthError('weak_password'); }) });
    await renderLogin(auth);
    await fireEvent.press(screen.getByText('Não tem conta? Criar conta'));
    await fillForm('novo@example.com', '123');
    await fireEvent.press(screen.getByText('CRIAR CONTA'));
    expect(await screen.findByText('A senha precisa ter pelo menos 6 caracteres.')).toBeTruthy();
  });

  test('erro invalid_credentials mostra a mensagem exata', async () => {
    const auth = makeAuth({ signIn: jest.fn(async () => { throw new AuthError('invalid_credentials'); }) });
    await renderLogin(auth);
    await fillForm('gabriel@example.com', 'errada');
    await fireEvent.press(screen.getByText('ENTRAR'));
    expect(await screen.findByText('E-mail ou senha incorretos.')).toBeTruthy();
  });

  test('conta criada que pede confirmação mostra o aviso e volta para "Entrar"', async () => {
    const auth = makeAuth({ signUp: jest.fn(async () => { throw new AuthError('confirmation_required'); }) });
    await renderLogin(auth);
    await fireEvent.press(screen.getByText('Não tem conta? Criar conta'));
    await fillForm('novo@example.com', 'segredo');
    await fireEvent.press(screen.getByText('CRIAR CONTA'));
    expect(await screen.findByText('Conta criada. Confirme pelo link que enviamos ao seu e-mail e depois entre.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'ENTRAR' })).toBeTruthy();
    expect(screen.queryByText('CRIAR CONTA')).toBeNull();
  });

  test('o botão fica desabilitado enquanto envia', async () => {
    let finish: (() => void) | undefined;
    const pending = new Promise<typeof user>((resolve) => { finish = () => resolve(user); });
    const auth = makeAuth({ signIn: jest.fn(() => pending) });
    await renderLogin(auth);
    await fillForm('gabriel@example.com', 'segredo');
    await fireEvent.press(screen.getByText('ENTRAR'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'ENTRAR' })).toBeDisabled());
    finish?.();
    await waitFor(() => expect(screen.getByRole('button', { name: 'ENTRAR' })).toBeEnabled());
  });
});
