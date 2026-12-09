import { useMemo } from 'react';

import { levelSummary, type LevelSummary } from '../progress/level';
import { useCardexData } from './useCardexData';

/**
 * Nível, XP e borda das capturas do usuário (spec, seção 12). `null` enquanto
 * nada carregou (carregando ou com erro): a mesma regra do "Total de capturas".
 */
export function useLevel(): LevelSummary | null {
  const { catalog, captured, loading, error } = useCardexData();
  const summary = useMemo(() => levelSummary(catalog, captured), [catalog, captured]);
  return captured.size === 0 && (loading || error) ? null : summary;
}
