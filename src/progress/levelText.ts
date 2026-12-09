/** Os textos do nível e da borda, em pt-BR (spec, 12.4). */
import type { Rarity } from '../domain/types';
import { levelForXp, xpForLevel, type BorderGoal, type CaptureGain } from './level';

const BORDER_NAME: Record<Rarity, string> = {
  comum: 'Comum',
  raro: 'Rara',
  epico: 'Épica',
  lendario: 'Lendária',
  exotico: 'Exótica',
  mitico: 'Mítica',
};

/** O nome da borda, no feminino ("Borda Rara"). */
export function borderName(rarity: Rarity): string {
  return BORDER_NAME[rarity];
}

/** "4 Épicas", "1 Mítica": versões daquela raridade. */
function cars(rarity: Rarity, need: number): string {
  return need === 1 ? borderName(rarity) : `${borderName(rarity)}s`;
}

/** "Borda Épica: 2 de 4 Épicas", "Borda Exótica: nível 41 e 1 de 2 Exóticas" ou "Borda Mítica: nível 51". */
export function goalText(goal: BorderGoal): string {
  const name = `Borda ${borderName(goal.rarity)}`;
  const count = `${goal.have} de ${goal.need} ${cars(goal.rarity, goal.need)}`;
  if (goal.levelReached) return `${name}: ${count}`;
  if (goal.have >= goal.need) return `${name}: nível ${goal.minLevel}`;
  return `${name}: nível ${goal.minLevel} e ${count}`;
}

/** As duas linhas da barra de XP: quanto do nível atual já foi e quanto falta para o próximo. */
export function xpBarText(xp: number): { progress: string; remaining: string } {
  const level = levelForXp(xp);
  const start = xpForLevel(level);
  const span = xpForLevel(level + 1) - start;
  const inLevel = xp - start;
  return { progress: `${inLevel} de ${span} XP`, remaining: `faltam ${span - inLevel} para o nível ${level + 1}` };
}

/** O aviso do card depois de registrar; uma linha por `\n`. */
export function captureNotice(gain: CaptureGain): string {
  if (gain.alreadyCaptured) return 'Já estava na sua Cardex: sem XP novo';
  const level = gain.levelAfter > gain.levelBefore ? `Subiu para o nível ${gain.levelAfter}` : `Nível ${gain.levelAfter}`;
  const lines = [`+${gain.xp} XP · ${level}`];
  if (gain.borderAfter !== gain.borderBefore) lines.push(`Nova borda: ${borderName(gain.borderAfter)}`);
  return lines.join('\n');
}
