import { COMPANION_SCALE, HERO_SCALE, MAX_CHAIN, inkChain } from './chain';
import { dropRadius } from './marbling';

/** Uma tela de celular vista a 0,45: 390 × 844 pontos viram esta caixa em px do portfólio. */
const box = { width: 390 / 0.45, height: 844 / 0.45, seed: 7 };

describe('inkChain', () => {
  test('a mesma semente dá a mesma corrente; outra semente, outra corrente', () => {
    expect(inkChain(box)).toEqual(inkChain(box));
    expect(inkChain(box)).not.toEqual(inkChain({ ...box, seed: 8 }));
  });

  test('a gota principal fica a 66% da largura, com 1,3 do tamanho, e abre por último', () => {
    const chain = inkChain(box);
    expect(chain?.hero.x).toBeCloseTo(box.width * 0.66);
    expect(chain?.hero.y).toBeCloseTo(box.height * 0.28);
    expect(chain?.hero.scale).toBe(HERO_SCALE);
    expect(inkChain({ ...box, heroAt: 0.5 })?.hero.y).toBeCloseTo(box.height * 0.5);
  });

  test('a companheira cai primeiro, 320 px para o lado e 220 px abaixo da principal', () => {
    const chain = inkChain(box);
    const companion = chain?.settled[0];
    expect(companion).toEqual({
      x: (chain?.hero.x ?? 0) - 320,
      y: (chain?.hero.y ?? 0) + 220,
      scale: COMPANION_SCALE,
      delay: 0,
    });
    // Numa caixa estreita ela não passa de 15% da largura.
    const narrow = inkChain({ width: 390, height: 844, seed: 7 });
    expect(narrow?.settled[0]?.x).toBeCloseTo(390 * 0.15);
  });

  test('daí para baixo cada gota nasce perto da anterior, um pouco depois, até a caixa acabar', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const chain = inkChain({ ...box, seed });
      if (chain === null) throw new Error('corrente vazia');
      expect(chain.settled.length).toBeGreaterThanOrEqual(3);
      expect(chain.settled.length).toBeLessThanOrEqual(MAX_CHAIN - 1);
      for (let i = 1; i < chain.settled.length; i++) {
        const drop = chain.settled[i];
        const previous = chain.settled[i - 1];
        if (!drop || !previous) throw new Error('gota faltando');
        expect(drop.y - previous.y).toBeGreaterThanOrEqual(140);
        expect(drop.y - previous.y).toBeLessThanOrEqual(380);
        expect(drop.x).toBeGreaterThanOrEqual(box.width * 0.12);
        expect(drop.x).toBeLessThanOrEqual(box.width * 0.88);
        expect(drop.scale).toBeGreaterThanOrEqual(0.8);
        expect(drop.scale).toBeLessThanOrEqual(1.15);
        expect(drop.delay).toBeCloseTo(0.2 + 0.25 * (i - 1));
        // Nenhuma gota fica inteira fora da caixa.
        expect(drop.y - dropRadius(drop.scale) * 0.5).toBeLessThanOrEqual(box.height);
      }
    }
  });

  test('caixa sem tamanho não tem corrente', () => {
    expect(inkChain({ width: 0, height: 0, seed: 1 })).toBeNull();
  });
});
