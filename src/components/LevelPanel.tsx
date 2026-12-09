import { View } from 'react-native';

import type { LevelSummary } from '../progress/level';
import { borderName, goalText, xpBarText } from '../progress/levelText';
import { themedStyles } from '../theme/theme';
import { tokens } from '../theme/tokens';
import { AppText } from './AppText';

/**
 * O bloco do nível no perfil: o nível, a borda, a barra de XP dentro do nível e
 * o que falta para as bordas acima (spec, 12.4). Sem resumo, o nível mostra "—".
 */
export function LevelPanel({ summary }: { summary: LevelSummary | null }) {
  const styles = useStyles();

  if (summary === null) {
    return (
      <View style={styles.block}>
        <AppText variant="display" muted>
          Nível —
        </AppText>
      </View>
    );
  }

  const span = summary.nextLevelXp - summary.levelStartXp;
  const inLevel = summary.xp - summary.levelStartXp;
  const bar = xpBarText(summary.xp);

  return (
    <View style={styles.block}>
      <View style={styles.heading}>
        <AppText variant="display">{`Nível ${summary.level}`}</AppText>
        <AppText variant="caption" muted>{`Borda ${borderName(summary.border)}`}</AppText>
      </View>
      {/* A barra fica na cor do texto: a cor aparece só na tinta da borda. */}
      <View
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityLabel="XP do nível"
        accessibilityValue={{ min: 0, max: span, now: inLevel }}
      >
        <View style={[styles.fill, { width: `${(inLevel / span) * 100}%` }]} />
      </View>
      <View style={styles.barText}>
        <AppText variant="caption">{bar.progress}</AppText>
        <AppText variant="caption" muted>
          {bar.remaining}
        </AppText>
      </View>
      {summary.goals.map((goal) => (
        <AppText key={goal.rarity} variant="caption" muted>
          {goalText(goal)}
        </AppText>
      ))}
    </View>
  );
}

const useStyles = themedStyles((theme) => ({
  block: { gap: tokens.space.sm },
  heading: { gap: tokens.space.xs },
  track: { height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: theme.colors.hairline },
  fill: { height: '100%', borderRadius: 3, backgroundColor: theme.colors.text },
  barText: { flexDirection: 'row', justifyContent: 'space-between', gap: tokens.space.md },
}));
