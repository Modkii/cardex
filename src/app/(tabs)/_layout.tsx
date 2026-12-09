import { Tabs } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';

import { TabBar } from '@/components/TabBar';
import { TabSwipe } from '@/navigation/TabSwipe';
import { FLOW_TRANSITION, forFlow } from '@/navigation/tabFlow';
import { useTheme } from '@/theme/theme';

export default function TabsLayout() {
  const theme = useTheme();
  const reduced = useReducedMotion();
  // A troca de aba: a página sai de lado e a próxima entra pelo outro (`tabFlow.ts`); com "reduzir movimento", só esmaece.
  const transition = reduced
    ? ({ animation: 'fade' } as const)
    : ({ animation: 'shift', sceneStyleInterpolator: forFlow, transitionSpec: FLOW_TRANSITION } as const);

  return (
    // Deslizar o dedo para os lados troca de aba, além do toque na barra; a página segue o dedo.
    <TabSwipe>
      <Tabs
        // A barra flutua sobre as telas; cada tela reserva o espaço dela (ver Screen `tabs`).
        tabBar={(props) => <TabBar {...props} />}
        screenOptions={{ headerShown: false, ...transition, sceneStyle: { backgroundColor: theme.colors.bg } }}
      >
        <Tabs.Screen name="index" options={{ title: 'Cardex' }} />
        <Tabs.Screen name="catalog" options={{ title: 'Coleção' }} />
        <Tabs.Screen name="profile" options={{ title: 'Perfil' }} />
      </Tabs>
    </TabSwipe>
  );
}
