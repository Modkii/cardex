import { Pressable, View } from 'react-native';

import { themedStyles } from '../theme/theme';
import { tokens } from '../theme/tokens';
import { AppText } from './AppText';

export interface SegmentedProps<T extends string> {
  options: readonly { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
}

/** Seletor de categoria: uma cápsula com as opções lado a lado e a escolhida em destaque. */
export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  const styles = useStyles();
  return (
    <View style={styles.track} accessibilityRole="tablist">
      {options.map((option) => {
        const selected = option.key === value;
        return (
          <Pressable
            key={option.key}
            onPress={() => onChange(option.key)}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            style={[styles.option, selected && styles.selected]}
          >
            <AppText variant="caption" weight="medium" muted={!selected}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = themedStyles((theme) => ({
  track: {
    flexDirection: 'row',
    padding: tokens.space.xs,
    gap: tokens.space.xs,
    borderRadius: tokens.radii.pill,
    borderWidth: tokens.border,
    borderColor: theme.colors.hairline,
    backgroundColor: theme.colors.surface,
  },
  option: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.radii.pill,
  },
  selected: { backgroundColor: theme.colors.surfaceStrong },
}));
