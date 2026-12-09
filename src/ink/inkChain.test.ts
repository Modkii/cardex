import { BAND_WIDTH, HERO_DELAY, HERO_SECONDS, MAX_CHAIN, chainState, inkChain } from './inkChain';
import { INK_FRACTION, MAX_DROPS } from './inkDots';

const phone = { width: 390, height: 844, seed: 7 };

describe('inkChain', () => {
  test('a mesma semente dá a mesma corrente; outra semente, outra corrente', () => {
    expect(inkChain(phone)).toEqual(inkChain(phone));
    expect(inkChain(phone)).not.toEqual(inkChain({ ...phone, seed: 8 }));
  });

  test('a última gota é a principal: a 66% da largura, com 1,3 do raio do portfólio, e abre ao vivo', () => {
    const chain = inkChain(phone);
    const hero = chain[chain.length - 1];
    expect(hero?.x).toBeCloseTo(390 * 0.66);
    expect(hero?.y).toBeCloseTo(844 * 0.28);
    expect(hero?.radius).toBeCloseTo((BAND_WIDTH * 1.3) / Math.sqrt(INK_FRACTION));
    expect(hero?.settled).toBe(false);
    expect(chain.slice(0, -1).every((drop) => drop.settled)).toBe(true);
  });

  test('num celular cabem de 2 a 4 gotas, todas dentro das margens da tela', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const chain = inkChain({ ...phone, seed });
      expect(chain.length).toBeGreaterThanOrEqual(2);
      expect(chain.length).toBeLessThanOrEqual(MAX_CHAIN);
      for (const drop of chain) {
        expect(drop.x).toBeGreaterThanOrEqual(390 * 0.12);
        expect(drop.x).toBeLessThanOrEqual(390 * 0.88);
        // Nenhuma gota fica inteira fora da tela.
        expect(drop.y - drop.radius).toBeLessThan(844);
      }
    }
  });

  test('cada gota é empurrada pelas que caíram depois; a principal, por nenhuma', () => {
    const chain = inkChain(phone);
    const hero = chain[chain.length - 1];
    const first = chain[0];
    if (!hero || !first) throw new Error('corrente vazia');

    expect(hero.pusherLive.some(Boolean)).toBe(false);
    for (const drop of chain) {
      expect(drop.pushers.length).toBeLessThanOrEqual(MAX_DROPS);
      expect(drop.pusherLive).toHaveLength(drop.pushers.length);
    }

    // A gota principal é quem empurra por último, e na posição dela, medida no raio da gota empurrada.
    const last = first.pushers[first.pushers.length - 1];
    expect(first.pusherLive[first.pushers.length - 1]).toBe(true);
    expect(last?.x).toBeCloseTo((hero.x - first.x) / first.radius);
    expect(last?.y).toBeCloseTo((hero.y - first.y) / first.radius);
    expect(last?.r).toBeCloseTo(hero.radius / first.radius);
  });

  test('scale encolhe a corrente inteira (para caixas menores que a tela)', () => {
    const full = inkChain(phone);
    const half = inkChain({ ...phone, scale: 0.5 });
    const fullHero = full[full.length - 1];
    const halfHero = half[half.length - 1];
    expect(halfHero?.radius).toBeCloseTo((fullHero?.radius ?? 0) / 2);
  });

  test('tela sem tamanho não tem gotas', () => {
    expect(inkChain({ width: 0, height: 0, seed: 1 })).toEqual([]);
  });
});

describe('chainState', () => {
  const chain = inkChain(phone);
  const hero = chain[chain.length - 1];
  const first = chain[0];
  if (!hero || !first) throw new Error('corrente vazia');
  const liveIndex = first.pusherLive.indexOf(true);

  test('no começo a gota principal ainda não abriu e não empurra ninguém', () => {
    expect(chainState(hero, 0).spread).toBe(0);
    const state = chainState(first, 0);
    expect(state.spread).toBe(1);
    expect(state.dropRadii).toHaveLength(MAX_DROPS);
    expect(state.dropRadii[liveIndex]).toBe(0);
  });

  test('a gota principal só começa depois do atraso e abre aos poucos', () => {
    expect(chainState(hero, HERO_DELAY).spread).toBe(0);
    const middle = chainState(hero, HERO_DELAY + HERO_SECONDS / 2).spread;
    expect(middle).toBeGreaterThan(0);
    expect(middle).toBeLessThan(1);
    // Quem é empurrado acompanha a abertura.
    const pushed = chainState(first, HERO_DELAY + HERO_SECONDS / 2).dropRadii[liveIndex] ?? 0;
    expect(pushed).toBeCloseTo((first.pushers[liveIndex]?.r ?? 0) * middle);
  });

  test('no fim (ou com movimento reduzido: tempo infinito) tudo está aberto', () => {
    for (const t of [60, Number.POSITIVE_INFINITY]) {
      expect(chainState(hero, t).spread).toBe(1);
      const state = chainState(first, t);
      first.pushers.forEach((pusher, k) => expect(state.dropRadii[k]).toBeCloseTo(pusher.r));
      const own = chainState(hero, t);
      hero.pushers.forEach((pusher, k) => expect(own.dropRadii[k]).toBeCloseTo(pusher.r));
    }
  });
});
