import { RARITY_ORDER } from '../domain/rarity';
import { borderName, captureNotice, goalText, xpBarText } from './levelText';

test('nomes das bordas', () => {
  expect(RARITY_ORDER.map(borderName)).toEqual(['Comum', 'Rara', 'Épica', 'Lendária', 'Exótica', 'Mítica']);
});

test('o que falta para uma borda', () => {
  expect(goalText({ rarity: 'epico', minLevel: 21, levelReached: true, have: 2, need: 4 })).toBe('Borda Épica: 2 de 4 Épicas');
  expect(goalText({ rarity: 'lendario', minLevel: 31, levelReached: false, have: 0, need: 3 })).toBe(
    'Borda Lendária: nível 31 e 0 de 3 Lendárias',
  );
  expect(goalText({ rarity: 'mitico', minLevel: 51, levelReached: false, have: 1, need: 1 })).toBe('Borda Mítica: nível 51');
  expect(goalText({ rarity: 'mitico', minLevel: 51, levelReached: true, have: 0, need: 1 })).toBe('Borda Mítica: 0 de 1 Mítica');
});

test('barra de XP dentro do nível', () => {
  expect(xpBarText(558)).toEqual({ progress: '30 de 70 XP', remaining: 'faltam 40 para o nível 13' });
  expect(xpBarText(0)).toEqual({ progress: '0 de 22 XP', remaining: 'faltam 22 para o nível 1' });
});

test('aviso do card', () => {
  const base = { alreadyCaptured: false, borderBefore: 'comum', borderAfter: 'comum' } as const;
  expect(captureNotice({ ...base, xp: 40, levelBefore: 12, levelAfter: 12 })).toBe('+40 XP · Nível 12');
  expect(captureNotice({ ...base, xp: 80, levelBefore: 0, levelAfter: 6 })).toBe('+80 XP · Subiu para o nível 6');
  expect(captureNotice({ ...base, xp: 20, levelBefore: 13, levelAfter: 14, borderAfter: 'raro' })).toBe(
    '+20 XP · Subiu para o nível 14\nNova borda: Rara',
  );
  expect(captureNotice({ ...base, alreadyCaptured: true, xp: 0, levelBefore: 6, levelAfter: 6 })).toBe(
    'Já estava na sua Cardex: sem XP novo',
  );
});
