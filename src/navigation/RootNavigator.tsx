import { Stack } from 'expo-router';

import { AppText } from '@/components/AppText';
import { Screen } from '@/components/Screen';
import { useOpening } from '@/opening/OpeningProvider';
import { useAuth } from '@/state/AuthContext';
import { useTheme } from '@/theme/theme';

/**
 * Sem usuário só existe o login; com usuário, as abas. O router redireciona quando a guarda muda.
 * Fica fora de `src/app` porque lá todo arquivo vira rota.
 */
export function RootNavigator() {
  const theme = useTheme();
  const { user, loading } = useAuth();
  const { opening } = useOpening();
  if (loading) {
    // Ler a sessão pode levar alguns segundos sem internet. Com a abertura na tela, a logo cobre a espera;
    // se ela já saiu e a sessão ainda não chegou, tela preta pareceria app travado.
    if (opening) return null;
    return (
      <Screen eyebrow="Cardex">
        <AppText muted>Carregando…</AppText>
      </Screen>
    );
  }
  const signedIn = user !== null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.bg } }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="camera" />
        <Stack.Screen name="register" />
        <Stack.Screen name="brand/[id]" />
        <Stack.Screen name="collection/[id]" />
        <Stack.Screen name="card/[generationId]" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)/login" />
      </Stack.Protected>
    </Stack>
  );
}
