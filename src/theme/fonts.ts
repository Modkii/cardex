import {
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
  JetBrainsMono_700Bold,
} from '@expo-google-fonts/jetbrains-mono';
import { useFonts } from 'expo-font';

/**
 * Carrega a JetBrains Mono (a fonte do portfólio) e devolve true quando o app pode renderizar.
 * Se o carregamento falhar, devolve true mesmo assim: o app segue com a fonte do sistema em vez de travar.
 */
export function useAppFonts(): boolean {
  const [loaded, error] = useFonts({
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
    JetBrainsMono_700Bold,
  });
  return loaded || error !== null;
}
