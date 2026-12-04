import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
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
        placeholderTextColor={tokens.colors.muted}
        selectionColor={tokens.colors.text}
        cursorColor={tokens.colors.text}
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

const styles = StyleSheet.create({
  wrap: { gap: tokens.space.sm },
  input: {
    minHeight: 48,
    paddingHorizontal: tokens.space.md,
    paddingVertical: tokens.space.md,
    borderWidth: tokens.border,
    borderColor: tokens.colors.grid,
    borderRadius: tokens.radius,
    color: tokens.colors.text,
    fontFamily: tokens.font.regular,
    fontSize: tokens.type.body.fontSize,
  },
  focused: { borderColor: tokens.colors.line },
});
