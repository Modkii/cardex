import { View } from 'react-native';

import { themedStyles } from '../theme/theme';

/**
 * Divisor entre blocos: um traço curto e discreto, alinhado ao texto.
 * Substitui as linhas brancas de borda a borda (spec, seção 11).
 */
export function Divider() {
  const styles = useStyles();
  return <View style={styles.line} accessibilityElementsHidden importantForAccessibility="no" />;
}

const useStyles = themedStyles((theme) => ({
  line: { width: 56, height: 1, borderRadius: 1, backgroundColor: theme.colors.hairline },
}));
