import { useIsFocused } from 'expo-router';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { InkField } from './InkField';
import type { InkPlate } from './plate';

/** A tinta do portfólio atrás de uma tela inteira. Para quando a tela sai de foco. */
export function InkBackdrop({ plate }: { plate: InkPlate }) {
  const { width, height } = useWindowDimensions();
  const focused = useIsFocused();

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <InkField plate={plate} width={width} height={height} active={focused} />
    </View>
  );
}
