import { StatusBar } from 'expo-status-bar';

import { ServicesProvider } from '@/data/services';
import { RootNavigator } from '@/navigation/RootNavigator';
import { AuthProvider } from '@/state/AuthContext';
import { SightingsProvider } from '@/state/SightingsContext';
import { useAppFonts } from '@/theme/fonts';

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
