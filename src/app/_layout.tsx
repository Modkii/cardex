import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { ServicesProvider } from '@/data/services';
import { AuthProvider, useAuth } from '@/state/AuthContext';
import { SightingsProvider } from '@/state/SightingsContext';
import { useAppFonts } from '@/theme/fonts';
import { tokens } from '@/theme/tokens';

export default function RootLayout() {
  const fontsReady = useAppFonts();
  if (!fontsReady) return null;

  return (
    <ServicesProvider>
      <AuthProvider>
        <SightingsProvider>
          <StatusBar style="light" />
          <RootNavigator />
        </SightingsProvider>
      </AuthProvider>
    </ServicesProvider>
  );
}

/** Sem usuário só existe o login; com usuário, as abas. O router redireciona quando a guarda muda. */
function RootNavigator() {
  const { user, loading } = useAuth();
  if (loading) return null;
  const signedIn = user !== null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tokens.colors.bg } }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="camera" />
        <Stack.Screen name="register" />
        <Stack.Screen name="brand/[id]" />
        <Stack.Screen name="collection/[id]" />
        <Stack.Screen name="card/[generationId]" />
        <Stack.Screen name="ink-lab" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)/login" />
      </Stack.Protected>
    </Stack>
  );
}
