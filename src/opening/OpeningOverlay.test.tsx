import { act, render, screen } from '@testing-library/react-native';

import { OPENING_MAX_MS } from './openingConfig';
import { OpeningOverlay } from './OpeningOverlay';

let mockReducedMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...(jest.requireActual('react-native-reanimated') as typeof import('react-native-reanimated')),
  useReducedMotion: () => mockReducedMotion,
}));

beforeEach(() => {
  jest.useFakeTimers();
  mockReducedMotion = false;
});
afterEach(() => jest.useRealTimers());

// No Jest o Skia não dá a superfície do sprite (jest.setup.ts): a camada fica sem pontos,
// como num aparelho que recusasse, e tem que terminar mesmo assim.
describe('OpeningOverlay', () => {
  test('cobre a tela e chama onDone no máximo em OPENING_MAX_MS', async () => {
    const onDone = jest.fn();
    await render(<OpeningOverlay firstVehicle={null} sessionReady={false} signedIn onDone={onDone} />);
    expect(screen.getByTestId('opening-backdrop')).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime(OPENING_MAX_MS - 1);
    });
    expect(onDone).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  test('desmontar antes do fim não chama onDone', async () => {
    const onDone = jest.fn();
    const view = await render(<OpeningOverlay firstVehicle={null} sessionReady={false} signedIn onDone={onDone} />);
    await view.unmount();
    await act(async () => {
      jest.advanceTimersByTime(OPENING_MAX_MS);
    });
    expect(onDone).not.toHaveBeenCalled();
  });

  test('com reduzir movimento também termina', async () => {
    mockReducedMotion = true;
    const onDone = jest.fn();
    await render(<OpeningOverlay firstVehicle={null} sessionReady signedIn={false} onDone={onDone} />);
    await act(async () => {
      jest.advanceTimersByTime(OPENING_MAX_MS);
    });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  test('a camada é lida pelo VoiceOver como a abertura do Cardex, sem esconder nada atrás para sempre', async () => {
    const onDone = jest.fn();
    await render(<OpeningOverlay firstVehicle={null} sessionReady={false} signedIn onDone={onDone} />);
    expect(screen.getByLabelText('Cardex')).toBeTruthy();
  });
});
