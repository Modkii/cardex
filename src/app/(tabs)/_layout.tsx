import { Tabs } from 'expo-router';

import { TabBar } from '@/components/TabBar';
import { TabSwipe } from '@/navigation/TabSwipe';
import { useTheme } from '@/theme/theme';

export default function TabsLayout() {
  const theme = useTheme();

  return (
    // Deslizar o dedo para os lados troca de aba, além do toque na barra.
    <TabSwipe>
      <Tabs
        // A barra flutua sobre as telas; cada tela reserva o espaço dela (ver Screen `tabs`).
        tabBar={(props) => <TabBar {...props} />}
        // `fade`: uma aba some enquanto a outra aparece, em vez do corte seco.
        screenOptions={{ headerShown: false, animation: 'fade', sceneStyle: { backgroundColor: theme.colors.bg } }}
      >
        <Tabs.Screen name="index" options={{ title: 'Cardex' }} />
        <Tabs.Screen name="catalog" options={{ title: 'Coleção' }} />
        <Tabs.Screen name="profile" options={{ title: 'Perfil' }} />
      </Tabs>
    </TabSwipe>
  );
}
