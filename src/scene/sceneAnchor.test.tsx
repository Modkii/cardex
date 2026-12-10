import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { SceneAnchorProvider, useSceneAnchor } from './sceneAnchor';

describe('useSceneAnchor', () => {
  test('a posição que a cena informa chega a quem lê', async () => {
    const wrapper = ({ children }: { children: ReactNode }) => <SceneAnchorProvider>{children}</SceneAnchorProvider>;
    const view = await renderHook(() => useSceneAnchor(), { wrapper });
    expect(view.result.current.anchor).toBeNull();
    await act(async () => view.result.current.report({ x: 0, y: 120, scale: 1.1 }));
    expect(view.result.current.anchor).toEqual({ x: 0, y: 120, scale: 1.1 });
  });

  test('sem provider, informar não faz nada e não quebra', async () => {
    const view = await renderHook(() => useSceneAnchor());
    await act(async () => view.result.current.report({ x: 0, y: 120, scale: 1.1 }));
    expect(view.result.current.anchor).toBeNull();
  });
});
