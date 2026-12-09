import { View, type ViewProps } from 'react-native';

import { themedStyles } from '../theme/theme';
import { tokens } from '../theme/tokens';

/**
 * Superfície de vidro: o material dos painéis e da barra de abas.
 * Único lugar que decide como o vidro é feito (spec, seção 11.3).
 */
export function Glass({ style, children, ...rest }: ViewProps) {
  const styles = useStyles();
  return (
    <View {...rest} style={[styles.glass, style]}>
      {children}
    </View>
  );
}

const useStyles = themedStyles((theme) => ({
  glass: {
    overflow: 'hidden',
    borderRadius: tokens.radii.lg,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.block,
  },
}));
