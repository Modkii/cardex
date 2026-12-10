import { act, fireEvent, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { useAuth } from '@/state/AuthContext';
import { renderWithProviders, testUser } from '@/test/providers';

import { OPENING_MAX_MS } from './openingConfig';
import { OPENING_VEHICLE_ID, OpeningProvider, useOpening } from './OpeningProvider';

function Probe() {
  const { opening, firstVehicleId } = useOpening();
  const { signIn } = useAuth();
  return (
    <Pressable onPress={() => void signIn('a@b.c', 'senha')}>
      <Text>{`abertura:${opening ? 'sim' : 'não'} carro:${firstVehicleId ?? '—'}`}</Text>
    </Pressable>
  );
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

async function endOpening() {
  await act(async () => {
    jest.advanceTimersByTime(OPENING_MAX_MS);
  });
}

describe('OpeningProvider', () => {
  test('ao montar, a abertura está na tela e pede o One:1; ao terminar, sai', async () => {
    expect(OPENING_VEHICLE_ID).toBe('one-1');
    await renderWithProviders(
      <OpeningProvider>
        <Probe />
      </OpeningProvider>,
    );
    // Com a abertura por cima, a tela de trás fica fora do alcance do VoiceOver (accessibilityViewIsModal).
    expect(screen.queryByText('abertura:sim carro:one-1')).toBeNull();
    expect(screen.getByText('abertura:sim carro:one-1', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByTestId('opening-backdrop')).toBeTruthy();
    await endOpening();
    expect(screen.getByText('abertura:não carro:—')).toBeTruthy();
    expect(screen.queryByTestId('opening-backdrop')).toBeNull();
  });

  test('entrar depois de uma abertura sem usuário não traz a abertura de volta', async () => {
    const signIn = jest.fn(async () => testUser);
    await renderWithProviders(
      <OpeningProvider>
        <Probe />
      </OpeningProvider>,
      { user: null, auth: { signIn } },
    );
    await endOpening();
    await fireEvent.press(screen.getByText(/abertura:/));
    expect(signIn).toHaveBeenCalled();
    await endOpening();
    expect(screen.getByText('abertura:não carro:—')).toBeTruthy();
    expect(screen.queryByTestId('opening-backdrop')).toBeNull();
  });

  test('sem provider, não há abertura', async () => {
    await renderWithProviders(<Probe />);
    expect(screen.getByText('abertura:não carro:—')).toBeTruthy();
  });
});
