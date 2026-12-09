import type { ReactNode } from 'react';
import { Pressable, ScrollView, View, type ScrollViewProps } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabPage } from '../navigation/TabPage';
import { themedStyles } from '../theme/theme';
import { tokens } from '../theme/tokens';
import { AppText } from './AppText';
import { tabBarSpace } from './TabBar';

export interface ScreenProps {
  /** Rótulo pequeno em caixa alta acima do título (ex.: "CARDEX"). */
  eyebrow?: string;
  title?: string;
  /** Conteúdo rola quando true; senão ocupa a tela com flex. */
  scroll?: boolean;
  /** Sem padding lateral, para grades que encostam nas bordas. */
  bleed?: boolean;
  /** Mostra "← Voltar" no topo do cabeçalho e chama isto ao tocar. */
  onBack?: () => void;
  /** Conteúdo acima do cabeçalho, de borda a borda (ex.: a cena de pontos da tela Cardex). Rola junto quando `scroll`. */
  top?: ReactNode;
  /** Tela de uma aba: reserva no fim o espaço da barra de abas flutuante e segue o dedo ao deslizar entre as abas. */
  tabs?: boolean;
  /**
   * Com `scroll`: quando false, a página só rola se o conteúdo não couber. Com tudo à vista,
   * não há o "elástico" do iOS (a tela Cardex, que cabe inteira).
   */
  bounce?: boolean;
  /** Avisa a rolagem (só com `scroll`), para quem pausa animações fora da vista. */
  onScroll?: ScrollViewProps['onScroll'];
  children: ReactNode;
}

export function Screen({
  eyebrow,
  title,
  scroll = false,
  bleed = false,
  onBack,
  top,
  tabs = false,
  bounce = true,
  onScroll,
  children,
}: ScreenProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const bottomSpace = tabs ? tabBarSpace(insets.bottom) : 0;

  const header =
    eyebrow || title || onBack ? (
      <View style={styles.header}>
        {onBack ? (
          <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Voltar" hitSlop={8} style={styles.back}>
            <AppText variant="label" uppercase>
              ← Voltar
            </AppText>
          </Pressable>
        ) : null}
        {eyebrow ? (
          <AppText variant="label" uppercase muted>
            {eyebrow}
          </AppText>
        ) : null}
        {title ? <AppText variant="display">{title}</AppText> : null}
      </View>
    ) : null;

  const body = <View style={[styles.body, bleed && styles.bleed]}>{children}</View>;

  const page = (
    <View style={styles.root}>
      <SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
        {scroll ? (
          <ScrollView
            testID="screen-scroll"
            contentContainerStyle={[styles.scroll, { paddingBottom: bottomSpace }]}
            keyboardShouldPersistTaps="handled"
            // Com o teclado aberto, o fim da lista continua alcançável, e arrastar a página o recolhe.
            keyboardDismissMode="on-drag"
            automaticallyAdjustKeyboardInsets
            alwaysBounceVertical={bounce}
            onScroll={onScroll}
            scrollEventThrottle={onScroll ? 64 : undefined}
          >
            {top}
            {header}
            {body}
          </ScrollView>
        ) : (
          <View style={[styles.fill, { paddingBottom: bottomSpace }]}>
            {top}
            {header}
            {body}
          </View>
        )}
      </SafeAreaView>
    </View>
  );
  return tabs ? <TabPage>{page}</TabPage> : page;
}

const useStyles = themedStyles((theme) => ({
  root: { flex: 1, backgroundColor: theme.colors.bg },
  fill: { flex: 1 },
  scroll: { flexGrow: 1 },
  // Sem linha embaixo: o cabeçalho se separa do conteúdo só pelo espaço.
  header: {
    paddingHorizontal: tokens.space.lg,
    paddingTop: tokens.space.lg,
    paddingBottom: tokens.space.xs,
    gap: tokens.space.xs,
  },
  back: { alignSelf: 'flex-start', paddingBottom: tokens.space.sm },
  body: { flex: 1, padding: tokens.space.lg, gap: tokens.space.lg },
  bleed: { paddingHorizontal: 0 },
}));
