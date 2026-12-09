import { StatusBar } from 'expo-status-bar';

import { ServicesProvider } from '@/data/services';
import { RootNavigator } from '@/navigation/RootNavigator';
import { AuthProvider } from '@/state/AuthContext';
import { SightingsProvider } from '@/state/SightingsContext';
import { useAppFonts } from '@/theme/fonts';
import { ThemeProvider, useTheme } from '@/theme/theme';

/** Os ícones da barra de status acompanham o tema: claros no escuro, escuros no claro. */
function ThemedStatusBar() {
  const theme = useTheme();
  return <StatusBar style={theme.statusBar} />;
}

export default function RootLayout() {
  const fontsReady = useAppFonts();
  if (!fontsReady) return null;

  return (
    <ThemeProvider>
      <ServicesProvider>
        <AuthProvider>
          <SightingsProvider>
            <ThemedStatusBar />
            <RootNavigator />
          </SightingsProvider>
        </AuthProvider>
      </ServicesProvider>
    </ThemeProvider>
  );
}
