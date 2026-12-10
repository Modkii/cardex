/**
 * Onde a cena de pontos está na tela, para a abertura (spec, 13.4) levar os
 * pontos da logo até o lugar exato do primeiro carro.
 */
import { createContext, useContext, useMemo, useState, type ReactElement, type ReactNode } from 'react';

/** O canto de cima e à esquerda da cena inteira (390 × 330) na janela, em pontos, e a escala dela. */
export interface SceneAnchor {
  x: number;
  y: number;
  scale: number;
}

interface SceneAnchorValue {
  anchor: SceneAnchor | null;
  report(anchor: SceneAnchor): void;
}

const NO_PROVIDER: SceneAnchorValue = { anchor: null, report: () => undefined };
const SceneAnchorContext = createContext<SceneAnchorValue>(NO_PROVIDER);

export function SceneAnchorProvider({ children }: { children: ReactNode }): ReactElement {
  const [anchor, setAnchor] = useState<SceneAnchor | null>(null);
  const value = useMemo(() => ({ anchor, report: setAnchor }), [anchor]);
  return <SceneAnchorContext.Provider value={value}>{children}</SceneAnchorContext.Provider>;
}

/** Sem provider, a posição é null e informar não faz nada. */
export function useSceneAnchor(): SceneAnchorValue {
  return useContext(SceneAnchorContext);
}
