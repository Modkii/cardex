/**
 * Tinta suminagashi em volta do card, por raridade.
 *
 * É a tinta do portfólio, já marmorizada: uma chapa por raridade
 * (`npm run ink:build`), desenhada nas cores dela por `InkField`. A raridade
 * decide a quantidade de tinta (está na chapa), a cor e a vida do balanço;
 * cada card vira a chapa de um jeito, para a grade não repetir o desenho.
 * Com `animated=false` a tinta fica parada onde estava.
 */
import { View } from 'react-native';

import { rarityMeta } from '@/domain/rarity';
import type { Rarity } from '@/domain/types';

import { cardPlateId, cardPlateKind, cardSway, inkOrientation, inkPhase, inkSpeed } from './cardInk';
import { InkField } from './InkField';
import type { InkPlate } from './plate';
import { INK_PLATES } from './plates';
import { ringPlateId } from './ringInk';

export interface SuminagashiProps {
  rarity: Rarity;
  width: number;
  height: number;
  animated: boolean;
  seed?: number;
  /** A tinta da borda do nível: a chapa feita para um círculo (`ringPlateId`), no lugar da do card. */
  ring?: boolean;
}

const PLATES: Record<string, InkPlate> = INK_PLATES;

export function Suminagashi({ rarity, width, height, animated, seed = 1, ring = false }: SuminagashiProps) {
  const { intensity, colors } = rarityMeta(rarity);
  const plate = PLATES[ring ? ringPlateId(rarity) : cardPlateId(cardPlateKind(width), rarity)];
  if (plate === undefined) return null;
  const { quarters, mirrored } = inkOrientation(seed, width === height);

  return (
    <View style={{ width, height, transform: [{ rotate: `${quarters * 90}deg` }, { scaleX: mirrored ? -1 : 1 }] }}>
      <InkField
        plate={plate}
        width={width}
        height={height}
        active={animated}
        opacity={1}
        colors={colors}
        sway={cardSway(intensity, width, height)}
        noiseSpeed={inkSpeed(intensity)}
        phase={inkPhase(seed)}
        cover
        crisp
      />
    </View>
  );
}
