import { DOT_COUNT } from '@/scene/sceneConfig';

import { LOGO, loadLogo } from './logoDots';
import { LOGO_BOX } from './openingConfig';

describe('LOGO', () => {
  test('tem os mesmos pontos da cena, dentro da caixa da logo', () => {
    expect(LOGO.dots).toHaveLength(DOT_COUNT * 3);
    for (let i = 0; i < DOT_COUNT; i++) {
      expect(LOGO.dots[i * 3]).toBeGreaterThanOrEqual(0);
      expect(LOGO.dots[i * 3]).toBeLessThanOrEqual(LOGO_BOX.width);
      expect(LOGO.dots[i * 3 + 1]).toBeGreaterThanOrEqual(0);
      expect(LOGO.dots[i * 3 + 1]).toBeLessThanOrEqual(LOGO.height);
      expect(LOGO.dots[i * 3 + 2]).toBeGreaterThan(0);
    }
  });

  test('dados com outra contagem são erro', () => {
    expect(() => loadLogo({ count: 10, height: 1, dots: [] })).toThrow(
      'Abertura: a logo deveria ter 5000 pontos. Rode npm run logo:build.',
    );
  });
});
