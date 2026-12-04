import { compareRarity, RARITY_ORDER, rarityMeta } from './rarity';

test('ordem das raridades', () => {
  expect(RARITY_ORDER).toEqual(['comum', 'raro', 'epico', 'lendario', 'exotico', 'mitico']);
});

test('meta do lendário', () => {
  expect(rarityMeta('lendario')).toEqual({
    id: 'lendario',
    label: 'Lendário',
    colors: ['#E8B23A'],
    intensity: 0.7,
  });
});

test('mítico multicolor', () => {
  expect(rarityMeta('mitico').colors).toHaveLength(4);
});

test('nomes, cores e intensidades seguem o spec 6.4', () => {
  expect(RARITY_ORDER.map((r) => rarityMeta(r))).toEqual([
    { id: 'comum', label: 'Comum', colors: ['#8C8C8C'], intensity: 0.15 },
    { id: 'raro', label: 'Raro', colors: ['#3D7BFF'], intensity: 0.3 },
    { id: 'epico', label: 'Épico', colors: ['#9B5CFF'], intensity: 0.5 },
    { id: 'lendario', label: 'Lendário', colors: ['#E8B23A'], intensity: 0.7 },
    { id: 'exotico', label: 'Exótico', colors: ['#D7263D'], intensity: 0.85 },
    { id: 'mitico', label: 'Mítico', colors: ['#3D7BFF', '#9B5CFF', '#E8B23A', '#D7263D'], intensity: 1 },
  ]);
});

test('compareRarity: negativo se a primeira é mais comum', () => {
  expect(compareRarity('comum', 'mitico')).toBeLessThan(0);
});

test('compareRarity: positivo se a primeira é mais rara, zero se iguais', () => {
  expect(compareRarity('exotico', 'raro')).toBeGreaterThan(0);
  expect(compareRarity('epico', 'epico')).toBe(0);
});
