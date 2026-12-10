import { act, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { OPENING_MAX_MS } from '../opening/openingConfig';
import { OpeningProvider } from '../opening/OpeningProvider';
import { renderWithProviders } from '../test/providers';
import { RootNavigator } from './RootNavigator';

jest.mock('expo-router', () => {
  const { Text } = require('react-native') as typeof import('react-native');
  const Stack = ({ children }: { children: ReactNode }) => <>{children}</>;
  Stack.Screen = ({ name }: { name: string }) => <Text>{`rota:${name}`}</Text>;
  Stack.Protected = ({ guard, children }: { guard: boolean; children: ReactNode }) => (guard ? <>{children}</> : null);
  return { Stack };
});

describe('RootNavigator', () => {
  test('com a abertura na tela, enquanto a sessão é lida, não mostra "Carregando…": a logo cobre a espera', async () => {
    jest.useFakeTimers();
    try {
      const getCurrentUser = jest.fn(() => new Promise<never>(() => undefined));
      await renderWithProviders(
        <OpeningProvider>
          <RootNavigator />
        </OpeningProvider>,
        { auth: { getCurrentUser } },
      );
      expect(screen.queryByText('Carregando…')).toBeNull();
      expect(screen.getByTestId('opening-backdrop')).toBeTruthy();
      // A sessão demora mais que a abertura (sem internet): o "Carregando…" volta, e não uma tela preta.
      await act(async () => {
        jest.advanceTimersByTime(OPENING_MAX_MS);
      });
      expect(screen.getByText('Carregando…')).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });

  test('enquanto a sessão salva é lida, mostra "Carregando…" em vez de tela preta', async () => {
    const getCurrentUser = jest.fn(() => new Promise<never>(() => undefined));
    await renderWithProviders(<RootNavigator />, { auth: { getCurrentUser } });
    expect(await screen.findByText('Carregando…')).toBeTruthy();
    expect(screen.queryByText('rota:(tabs)')).toBeNull();
    expect(screen.queryByText('rota:(auth)/login')).toBeNull();
  });

  test('com usuário, só as rotas protegidas; sem usuário, só o login', async () => {
    const signedIn = await renderWithProviders(<RootNavigator />);
    expect(await screen.findByText('rota:(tabs)')).toBeTruthy();
    expect(screen.queryByText('rota:(auth)/login')).toBeNull();
    await signedIn.unmount();
    await renderWithProviders(<RootNavigator />, { user: null });
    expect(await screen.findByText('rota:(auth)/login')).toBeTruthy();
    expect(screen.queryByText('rota:(tabs)')).toBeNull();
  });
});
