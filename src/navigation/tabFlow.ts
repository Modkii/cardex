import type { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Dimensions, Easing } from 'react-native';

import { FLOW } from './swipeRule';

/** As opções de uma aba, tiradas das props de `Tabs` (o expo-router não exporta o tipo). */
type TabOptions = Extract<NonNullable<ComponentProps<typeof Tabs>['screenOptions']>, { sceneStyleInterpolator?: unknown }>;
type SceneInterpolator = NonNullable<TabOptions['sceneStyleInterpolator']>;
type TransitionSpec = NonNullable<TabOptions['transitionSpec']>;

/**
 * Como as abas trocam (pelo dedo ou pela barra): a página que sai anda para o
 * lado, encolhe um pouco e some; a próxima vem do outro lado, crescendo até o
 * tamanho normal. As duas se cruzam com pouca sobreposição: cada uma já está
 * quase apagada quando está no meio do caminho.
 *
 * `progress` é a posição da aba em relação à da frente: 0 na frente, 1 à direita e -1 à esquerda.
 */
export const forFlow: SceneInterpolator = ({ current }) => {
  const shift = Dimensions.get('window').width * FLOW.shift;
  return {
    sceneStyle: {
      opacity: current.progress.interpolate({ inputRange: [-1, -0.5, 0, 0.5, 1], outputRange: [0, 0.3, 1, 0.3, 0] }),
      transform: [
        { translateX: current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [-shift, 0, shift] }) },
        { scale: current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [FLOW.scale, 1, FLOW.scale] }) },
      ],
    },
  };
};

/** O tempo da troca: o mesmo da página que segue o dedo e da pílula da barra. */
export const FLOW_TRANSITION: TransitionSpec = {
  animation: 'timing',
  config: { duration: FLOW.duration, easing: Easing.bezier(...FLOW.easing) },
};
