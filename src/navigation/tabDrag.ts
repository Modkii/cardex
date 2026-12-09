import { createContext, useContext } from 'react';
import type { SharedValue } from 'react-native-reanimated';

/**
 * O arrasto entre as abas, que `TabSwipe` escreve junto com o dedo e a página
 * da aba (`TabPage`) e a pílula da barra leem. Fica fora de `TabSwipe.tsx`
 * para quem só lê não carregar o gesto nativo.
 */
export interface TabDrag {
  /** Quanto a página da aba arrastada está deslocada, em pontos. */
  offset: SharedValue<number>;
  /** O nome da rota da aba arrastada; vazio quando nenhuma. */
  route: SharedValue<string>;
  /** Onde a pílula da barra está: o índice da aba, fracionário durante o arrasto e a troca. */
  position: SharedValue<number>;
}

/** Exportado para `TabSwipe` e para os testes darem um arrasto de mentira à barra e às páginas. */
export const TabDragContext = createContext<TabDrag | null>(null);

/** O arrasto das abas; null fora delas (telas empilhadas por cima, testes). */
export function useTabDrag(): TabDrag | null {
  return useContext(TabDragContext);
}
