import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { testCatalog } from '../catalog/fixture';
import { AuthError, type AuthService } from '../data/AuthService';
import { ServicesProvider, type Services } from '../data/services';
import type { SightingsRepository } from '../data/SightingsRepository';
import { AuthProvider, authErrorMessage, useAuth } from './AuthContext';
import { noProfilePhoto } from '../data/ProfilePhotoStore';
import { noShowroom } from '../data/ShowroomStore';

const user = { id: 'u1', email: 'gabriel@example.com' };
const sightings: SightingsRepository = { list: jest.fn(async () => []), add: jest.fn(), remove: jest.fn(async () => undefined) };

function makeWrapper(auth: AuthService) {
  const services: Services = { auth, sightings, catalog: testCatalog, storage: 'local', profilePhoto: noProfilePhoto, showroom: noShowroom };
  return ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <AuthProvider>{children}</AuthProvider>
    </ServicesProvider>
  );
}

describe('AuthProvider', () => {
  test('começa carregando e depois entrega o usuário da sessão salva', async () => {
    const auth: AuthService = {
      getCurrentUser: jest.fn(async () => user),
      signUp: jest.fn(),
      signIn: jest.fn(),
      signOut: jest.fn(),
      updateName: jest.fn(),
    };
    const { result } = await renderHook(() => useAuth(), { wrapper: makeWrapper(auth) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.user).toEqual(user);
  });

  test('sem sessão, user é null; signIn preenche e signOut limpa', async () => {
    const auth: AuthService = {
      getCurrentUser: jest.fn(async () => null),
      signUp: jest.fn(),
      signIn: jest.fn(async () => user),
      signOut: jest.fn(async () => undefined),
      updateName: jest.fn(),
    };
    const { result } = await renderHook(() => useAuth(), { wrapper: makeWrapper(auth) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.user).toBeNull();
    await act(() => result.current.signIn('Gabriel@Example.com', 'segredo'));
    expect(auth.signIn).toHaveBeenCalledWith('Gabriel@Example.com', 'segredo');
    expect(result.current.user).toEqual(user);
    await act(() => result.current.signOut());
    expect(auth.signOut).toHaveBeenCalled();
    expect(result.current.user).toBeNull();
  });

  test('useAuth fora do AuthProvider lança erro', async () => {
    const silence = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(renderHook(() => useAuth())).rejects.toThrow('AuthProvider');
    silence.mockRestore();
  });
});

describe('AuthProvider: nome', () => {
  test('updateName troca o usuário pelo que o serviço devolveu', async () => {
    const auth: AuthService = {
      getCurrentUser: jest.fn(async () => user),
      signUp: jest.fn(),
      signIn: jest.fn(),
      signOut: jest.fn(),
      updateName: jest.fn(async () => ({ ...user, name: 'Gabriel' })),
    };
    const { result } = await renderHook(() => useAuth(), { wrapper: makeWrapper(auth) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.updateName('Gabriel');
    });
    expect(auth.updateName).toHaveBeenCalledWith('Gabriel');
    expect(result.current.user).toEqual({ ...user, name: 'Gabriel' });
  });

  test('nome inválido tem mensagem própria', () => {
    expect(authErrorMessage(new AuthError('invalid_name'))).toBe('Escreva um nome de 1 a 40 caracteres.');
  });
});

describe('authErrorMessage', () => {
  test('traduz cada código para pt-BR', () => {
    expect(authErrorMessage(new AuthError('invalid_email'))).toBe('E-mail inválido.');
    expect(authErrorMessage(new AuthError('weak_password'))).toBe('A senha precisa ter pelo menos 6 caracteres.');
    expect(authErrorMessage(new AuthError('email_taken'))).toBe('Já existe uma conta com esse e-mail.');
    expect(authErrorMessage(new AuthError('invalid_credentials'))).toBe('E-mail ou senha incorretos.');
  });

  test('traduz os códigos que vieram com o Supabase', () => {
    expect(authErrorMessage(new AuthError('email_not_confirmed'))).toBe('Confirme seu e-mail pelo link que enviamos e depois entre.');
    expect(authErrorMessage(new AuthError('confirmation_required'))).toBe(
      'Conta criada. Confirme pelo link que enviamos ao seu e-mail e depois entre.',
    );
    expect(authErrorMessage(new AuthError('network'))).toBe('Sem conexão. Verifique a internet e tente de novo.');
    expect(authErrorMessage(new AuthError('rate_limited'))).toBe('Muitas tentativas. Espere um pouco e tente de novo.');
    expect(authErrorMessage(new AuthError('unknown'))).toBe('Não foi possível concluir. Tente de novo.');
  });

  test('erro desconhecido vira mensagem genérica', () => {
    expect(authErrorMessage(new Error('boom'))).toBe('Não foi possível concluir. Tente de novo.');
  });
});
