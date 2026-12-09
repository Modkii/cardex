import { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { themedStyles, useTheme } from '../theme/theme';
import { tokens } from '../theme/tokens';
import { AppText } from './AppText';

export interface TextFieldProps extends Omit<TextInputProps, 'value' | 'onChangeText' | 'secureTextEntry'> {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  secureTextEntry?: boolean;
  error?: string;
}

export function TextField({ label, value, onChangeText, secureTextEntry, error, style, ...inputProps }: TextFieldProps) {
  const theme = useTheme();
  const styles = useStyles();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrap}>
      <AppText variant="label" uppercase muted>
        {label}
      </AppText>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor={theme.colors.muted}
        selectionColor={theme.colors.text}
        cursorColor={theme.colors.text}
        keyboardAppearance={theme.name}
        {...inputProps}
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={secureTextEntry}
        onFocus={(event) => {
          setFocused(true);
          inputProps.onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          inputProps.onBlur?.(event);
        }}
        style={[styles.input, focused && styles.focused, style]}
      />
      {error ? <AppText variant="caption">{error}</AppText> : null}
    </View>
  );
}

const useStyles = themedStyles((theme) => ({
  wrap: { gap: tokens.space.sm },
  input: {
    minHeight: 48,
    paddingHorizontal: tokens.space.lg,
    paddingVertical: tokens.space.md,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    borderRadius: tokens.radii.md,
    backgroundColor: theme.colors.surface,
    color: theme.colors.text,
    fontFamily: tokens.font.regular,
    fontSize: tokens.type.body.fontSize,
  },
  focused: { borderColor: theme.colors.muted },
}));
