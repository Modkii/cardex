import type { InkPlate } from './plate';
import { INK_PLATES } from './plates';

const plates: InkPlate[] = Object.values(INK_PLATES);

/** Fração das células de 20 × 20 pontos de tela da caixa que têm tinta. */
function coverage(plate: InkPlate): number {
  const cell = 20;
  const cols = Math.ceil(plate.width / cell);
  const rows = Math.ceil(plate.height / cell);
  const inked = new Set<number>();
  for (let i = 0; i < plate.count; i++) {
    const x = (plate.dots[i * 2] ?? 0) / plate.unit;
    const y = (plate.dots[i * 2 + 1] ?? 0) / plate.unit;
    if (x < 0 || y < 0 || x >= plate.width || y >= plate.height) continue;
    inked.add(Math.floor(y / cell) * cols + Math.floor(x / cell));
  }
  return inked.size / (cols * rows);
}

describe('INK_PLATES (gerado por `npm run ink:build`)', () => {
  test('as três chapas do app: os fundos do Perfil e da Coleção e o céu da vitrine', () => {
    expect(Object.keys(INK_PLATES).sort()).toEqual(['ceu', 'colecao', 'perfil']);
    expect(INK_PLATES.perfil.id).toBe('perfil');
    expect(INK_PLATES.colecao.id).toBe('colecao');
    expect(INK_PLATES.ceu.id).toBe('ceu');
  });

  test.each(plates.map((plate) => [plate.id, plate] as const))('%s: pontos inteiros, dentro da caixa mais a margem do balanço', (_id, plate) => {
    expect(plate.dots).toHaveLength(plate.count * 2);
    const margin = (Math.ceil(18 * plate.scale + plate.dot) + 1) * plate.unit;
    let inside = true;
    let integers = true;
    for (let i = 0; i < plate.count; i++) {
      const x = plate.dots[i * 2] ?? NaN;
      const y = plate.dots[i * 2 + 1] ?? NaN;
      if (!Number.isInteger(x) || !Number.isInteger(y)) integers = false;
      if (x < -margin || y < -margin || x > plate.width * plate.unit + margin || y > plate.height * plate.unit + margin) inside = false;
    }
    expect(integers).toBe(true);
    expect(inside).toBe(true);
  });

  test('os fundos cobrem qualquer celular e a tinta atravessa a tela sem tomar conta dela', () => {
    for (const plate of [INK_PLATES.perfil, INK_PLATES.colecao]) {
      expect(plate.width).toBe(390);
      // Do iPhone SE ao Pro Max, a chapa escalada pela largura é mais alta que a tela.
      expect(plate.height / plate.width).toBeGreaterThan(932 / 430);
      expect(plate.count).toBeGreaterThan(8000);
      expect(plate.count).toBeLessThan(40000);
      expect(coverage(plate)).toBeGreaterThan(0.15);
      expect(coverage(plate)).toBeLessThan(0.6);
    }
  });

  test('as duas telas não têm a mesma tinta', () => {
    expect(INK_PLATES.perfil.dots.slice(0, 200)).not.toEqual(INK_PLATES.colecao.dots.slice(0, 200));
  });

  test('o céu tem tinta na parte de cima, que é a que aparece (embaixo ela some antes do chão)', () => {
    const sky = INK_PLATES.ceu;
    let upper = 0;
    for (let i = 0; i < sky.count; i++) {
      const y = (sky.dots[i * 2 + 1] ?? 0) / sky.unit;
      if (y >= 0 && y < sky.height * 0.58) upper++;
    }
    expect(upper).toBeGreaterThan(1500);
  });
});
