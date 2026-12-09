import { testCatalog } from '../catalog/fixture';
import { RARITY_ORDER } from '../domain/rarity';
import type { Catalog, Generation } from '../domain/types';
import {
  XP_BY_RARITY,
  borderFor,
  borderGoals,
  captureGain,
  levelForXp,
  levelSummary,
  rarityCounts,
  totalXp,
  xpForLevel,
  type RarityCounts,
} from './level';

const zero: RarityCounts = { comum: 0, raro: 0, epico: 0, lendario: 0, exotico: 0, mitico: 0 };
const counts = (c: Partial<RarityCounts>): RarityCounts => ({ ...zero, ...c });
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Uma marca, um modelo e 60 versões de cada raridade, com IDs `${raridade}-${i}`. */
function bigCatalog(): Catalog {
  const generations: Generation[] = RARITY_ORDER.flatMap((rarity) =>
    range(60).map((i) => ({ id: `${rarity}-${i}`, name: `${rarity} ${i}`, years: '2020', rarity, tags: [], specs: {} })),
  );
  return {
    brands: [{ id: 'marca', name: 'Marca', country: 'BR' }],
    models: [{ id: 'modelo', brandId: 'marca', name: 'Modelo', generations }],
    collections: [],
  };
}

test('XP por raridade: cada uma vale o dobro da anterior', () => {
  expect(XP_BY_RARITY).toEqual({ comum: 10, raro: 20, epico: 40, lendario: 80, exotico: 160, mitico: 320 });
});

test('o nível n pede 2 × n² + 20 × n XP: o começo mais lento que o Gabriel escolheu (12.2, item 7)', () => {
  expect([0, 1, 11, 21, 31, 41, 51].map(xpForLevel)).toEqual([0, 22, 462, 1302, 2542, 4182, 6222]);
});

test('nível pelo XP, nos limites exatos', () => {
  expect([0, 21, 22, 461, 462, 6221, 6222, 119060].map(levelForXp)).toEqual([0, 0, 1, 10, 11, 50, 51, 239]);
  for (let n = 1; n <= 400; n++) {
    expect(levelForXp(xpForLevel(n))).toBe(n);
    expect(levelForXp(xpForLevel(n) - 1)).toBe(n - 1);
  }
});

test('borda Comum sem carro nenhum', () => {
  expect(borderFor(80, zero)).toBe('comum');
});

test('a borda pede o nível e os carros', () => {
  expect(borderFor(11, counts({ raro: 5 }))).toBe('raro');
  expect(borderFor(11, counts({ raro: 4 }))).toBe('comum');
  expect(borderFor(10, counts({ raro: 5 }))).toBe('comum');
});

test('o exemplo do Gabriel: no 51, sem os Exóticos, o Mítico libera a Mítica; sem ele, fica a Lendária', () => {
  expect(borderFor(51, counts({ lendario: 3, exotico: 1, mitico: 1 }))).toBe('mitico');
  expect(borderFor(51, counts({ lendario: 3, exotico: 1 }))).toBe('lendario');
});

test('um Mítico não conta como Exótico', () => {
  expect(borderFor(45, counts({ raro: 5, epico: 4, mitico: 1 }))).toBe('epico');
});

test('o que falta: as bordas acima cuja faixa já chegou, e a próxima pela faixa', () => {
  expect(borderGoals(25, counts({ raro: 5, epico: 2 }))).toEqual([
    { rarity: 'epico', minLevel: 21, levelReached: true, have: 2, need: 4 },
    { rarity: 'lendario', minLevel: 31, levelReached: false, have: 0, need: 3 },
  ]);
  expect(borderGoals(5, zero)).toEqual([{ rarity: 'raro', minLevel: 11, levelReached: false, have: 0, need: 5 }]);
  expect(borderGoals(60, counts({ mitico: 1 }))).toEqual([]);
});

test('conta versões por raridade; ID fora do catálogo não entra', () => {
  const captured = new Set(['porsche-911-993', 'lamborghini-diablo-vt', 'porsche-911-992', 'ferrari-laferrari-laferrari', 'nao-existe']);
  expect(rarityCounts(testCatalog, captured)).toEqual(counts({ comum: 1, lendario: 2, mitico: 1 }));
  expect(totalXp(counts({ comum: 1, lendario: 2, mitico: 1 }))).toBe(490);
});

test('resumo: XP, nível, começo e fim do nível, borda e o que falta', () => {
  const s = levelSummary(testCatalog, new Set(['porsche-911-993', 'lamborghini-diablo-vt', 'porsche-911-992', 'ferrari-laferrari-laferrari']));
  expect(s).toMatchObject({ xp: 490, level: 11, levelStartXp: 462, nextLevelXp: 528, border: 'comum' });
  expect(s.goals[0]).toEqual({ rarity: 'raro', minLevel: 11, levelReached: true, have: 0, need: 5 });
});

test('ganho de uma versão nova', () => {
  expect(captureGain(testCatalog, new Set(), 'porsche-911-993')).toEqual({
    alreadyCaptured: false,
    xp: 80,
    levelBefore: 0,
    levelAfter: 3,
    borderBefore: 'comum',
    borderAfter: 'comum',
  });
});

test('versão que já estava capturada não dá XP', () => {
  expect(captureGain(testCatalog, new Set(['porsche-911-993']), 'porsche-911-993')).toEqual({
    alreadyCaptured: true,
    xp: 0,
    levelBefore: 3,
    levelAfter: 3,
    borderBefore: 'comum',
    borderAfter: 'comum',
  });
});

test('ID fora do catálogo: sem ganho', () => {
  expect(captureGain(testCatalog, new Set(), 'nao-existe')).toBeNull();
});

test('a quinta Rara no nível certo libera a borda Rara', () => {
  // 38 Comuns e 4 Raras: 460 XP, nível 10; a quinta Rara leva a 480 XP, o nível 11.
  const captured = new Set([...range(38).map((i) => `comum-${i}`), ...range(4).map((i) => `raro-${i}`)]);
  expect(captureGain(bigCatalog(), captured, 'raro-4')).toEqual({
    alreadyCaptured: false,
    xp: 20,
    levelBefore: 10,
    levelAfter: 11,
    borderBefore: 'comum',
    borderAfter: 'raro',
  });
});
