import { badgeGrid } from './BadgeSlots';

describe('badgeGrid', () => {
  test('no celular: cinco por linha, ocupando a largura toda', () => {
    // iPhone de 390 pt, com 16 de margem de cada lado.
    expect(badgeGrid(358)).toEqual({ columns: 5, size: 65 });
  });

  test('em tela larga entram mais colunas e o espaço não passa de 84', () => {
    const wide = badgeGrid(1200);
    expect(wide.columns).toBeGreaterThan(5);
    expect(wide.size).toBeLessThanOrEqual(84);
    expect(wide.columns * wide.size + (wide.columns - 1) * 8).toBeLessThanOrEqual(1200);
  });

  test('largura zero não dá tamanho negativo', () => {
    expect(badgeGrid(0).size).toBe(0);
  });
});
