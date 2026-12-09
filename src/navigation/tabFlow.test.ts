import { Animated, Dimensions } from 'react-native';

import { FLOW } from './swipeRule';
import { FLOW_TRANSITION, forFlow } from './tabFlow';

type Animatable = { __getValue: () => number };

/** O estilo de uma aba na posição `at` (0 na frente, 1 à direita, -1 à esquerda). */
function styleAt(at: number) {
  const progress = new Animated.Value(at);
  const { sceneStyle } = forFlow({ current: { progress } });
  const style = sceneStyle as unknown as { opacity: Animatable; transform: [{ translateX: Animatable }, { scale: Animatable }] };
  return {
    opacity: style.opacity.__getValue(),
    x: style.transform[0].translateX.__getValue(),
    scale: style.transform[1].scale.__getValue(),
  };
}

describe('a troca de aba', () => {
  const shift = Dimensions.get('window').width * FLOW.shift;

  test('a aba da frente fica no lugar, inteira e do tamanho normal', () => {
    expect(styleAt(0)).toEqual({ opacity: 1, x: 0, scale: 1 });
  });

  test('a que sai vai para o lado do dedo, encolhe e some; a que entra vem do outro lado', () => {
    expect(styleAt(-1)).toEqual({ opacity: 0, x: -shift, scale: FLOW.scale });
    expect(styleAt(1)).toEqual({ opacity: 0, x: shift, scale: FLOW.scale });
  });

  test('no meio do caminho as duas já estão quase apagadas, para os textos não se embolarem', () => {
    expect(styleAt(0.5).opacity).toBeCloseTo(0.3, 10);
    expect(styleAt(-0.5).opacity).toBeCloseTo(0.3, 10);
  });

  test('o tempo é o da página que segue o dedo e o da pílula da barra', () => {
    expect(FLOW_TRANSITION.animation).toBe('timing');
    expect(FLOW_TRANSITION.config).toMatchObject({ duration: FLOW.duration });
  });
});
