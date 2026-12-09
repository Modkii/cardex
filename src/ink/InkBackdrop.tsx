import { useIsFocused } from 'expo-router';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { InkField } from './InkField';

/** A tinta do portfólio atrás de uma tela inteira. Para quando a tela sai de foco. */
export function InkBackdrop({ seed }: { seed: number }) {
  const { width, height } = useWindowDimensions();
  const focused = useIsFocused();

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <InkField width={width} height={height} seed={seed} active={focused} />
    </View>
  );
}
