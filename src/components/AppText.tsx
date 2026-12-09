import { Text, type TextProps } from 'react-native';

import { useTheme } from '../theme/theme';
import { tokens, type FontWeight, type TypeVariant } from '../theme/tokens';

export interface AppTextProps extends TextProps {
  variant?: TypeVariant;
  weight?: FontWeight;
  muted?: boolean;
  /** Caixa alta feita no texto (não só no estilo), para leitores de tela e testes verem o mesmo. */
  uppercase?: boolean;
}

const DEFAULT_WEIGHT: Record<TypeVariant, FontWeight> = {
  caption: 'regular',
  label: 'medium',
  body: 'regular',
  lead: 'medium',
  title: 'medium',
  display: 'bold',
};

export function AppText({
  variant = 'body',
  weight,
  muted = false,
  uppercase = false,
  style,
  children,
  ...rest
}: AppTextProps) {
  const theme = useTheme();
  const content = uppercase && typeof children === 'string' ? children.toUpperCase() : children;
  return (
    <Text
      {...rest}
      style={[
        {
          color: muted ? theme.colors.muted : theme.colors.text,
          fontFamily: tokens.font[weight ?? DEFAULT_WEIGHT[variant]],
          ...tokens.type[variant],
        },
        style,
      ]}
    >
      {content}
    </Text>
  );
}
