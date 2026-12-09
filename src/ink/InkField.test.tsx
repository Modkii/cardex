import { render } from '@testing-library/react-native';

import { themes } from '@/theme/theme';

import { InkField } from './InkField';

describe('InkField', () => {
  test('cobre a caixa inteira, com a opacidade discreta do tema, e não recebe toques', async () => {
    const view = await render(<InkField width={390} height={844} seed={7} active />);
    const root = view.toJSON();
    if (root === null || Array.isArray(root)) throw new Error('esperava uma View só');
    expect(root.props.pointerEvents).toBe('none');
    // Canvas com metade do tamanho, ampliado 2× a partir do centro.
    expect(root.props.style).toMatchObject({
      width: 195,
      height: 422,
      left: 97.5,
      top: 211,
      opacity: themes.dark.inkOpacity,
      transform: [{ scale: 2 }],
    });
  });

  test('caixa sem tamanho não desenha nada', async () => {
    const view = await render(<InkField width={0} height={0} seed={7} active />);
    expect(view.toJSON()).toBeNull();
  });
});
