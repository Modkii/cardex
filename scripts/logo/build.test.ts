import { DOT_COUNT } from '../../src/scene/sceneConfig';
import { LOGO_BOX, LOGO_DOT_SIZE } from '../../src/opening/openingConfig';

import { orderForMorph } from '../scene/buildVehicle';
import type { RgbaImage } from '../scene/png';
import { stipple } from '../scene/stipple';

import { LOGO, buildLogoData, fadeAt, insideOutline, logoDensity, redMask } from './build';

/**
 * 120 × 80: papel cinza, um retângulo vermelho vazado (2 px) de (10, 10) a (90, 70),
 * um traço a lápis dentro dele e um pingo vermelho solto de 3 × 3 em (105, 5).
 */
function sketch(): RgbaImage {
  const width = 120;
  const height = 80;
  const data = new Uint8Array(width * height * 4);
  const paint = (x: number, y: number, rgb: [number, number, number]) => data.set([...rgb, 255], (y * width + x) * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) paint(x, y, [200, 200, 200]);
  for (let y = 10; y <= 70; y++) {
    for (let x = 10; x <= 90; x++) {
      const border = x < 12 || x > 88 || y < 12 || y > 68;
      if (border) paint(x, y, [220, 30, 30]);
    }
  }
  for (let x = 20; x <= 80; x++) for (let y = 38; y <= 42; y++) paint(x, y, [40, 40, 40]);
  for (let y = 5; y < 8; y++) for (let x = 105; x < 108; x++) paint(x, y, [220, 30, 30]);
  return { width, height, data };
}

describe('logo', () => {
  test('insideOutline fica só com o maior pedaço fechado pelo vermelho', () => {
    const image = sketch();
    const inside = insideOutline(redMask(image), image.width, image.height);
    expect(inside[40 * image.width + 40]).toBe(1);
    expect(inside[6 * image.width + 106]).toBe(0);
    expect(inside[40 * image.width + 100]).toBe(0);
  });

  test('fadeAt é 1 até fadeStart e 0 na traseira', () => {
    expect(fadeAt(0)).toBe(1);
    expect(fadeAt(LOGO.fadeStart)).toBe(1);
    expect(fadeAt(1)).toBe(0);
    expect(fadeAt(0.6)).toBeGreaterThan(0);
    expect(fadeAt(0.6)).toBeLessThan(1);
  });

  test('buildLogoData tem DOT_COUNT trios, na caixa, na ordem da troca', () => {
    const density = logoDensity(sketch());
    const data = buildLogoData(density, stipple(density, DOT_COUNT, 1, 2));
    expect(data.count).toBe(DOT_COUNT);
    expect(data.dots).toHaveLength(DOT_COUNT * 3);
    const left = ((LOGO_BOX.width - LOGO_BOX.carWidth) / 2) * 20;
    const right = ((LOGO_BOX.width + LOGO_BOX.carWidth) / 2) * 20;
    for (let i = 0; i < DOT_COUNT; i++) {
      const [x, y, size] = data.dots.slice(i * 3, i * 3 + 3);
      expect(x).toBeGreaterThanOrEqual(left - 1);
      expect(x).toBeLessThanOrEqual(right + 1);
      expect(y).toBeGreaterThanOrEqual(-1);
      expect(y).toBeLessThanOrEqual(data.height * 20 + 1);
      expect(size).toBeGreaterThanOrEqual(0.75 * LOGO_DOT_SIZE * 100 - 1);
      expect(size).toBeLessThanOrEqual(LOGO_DOT_SIZE * 100 + 1);
    }
    expect(orderForMorph(data.dots)).toEqual(data.dots);
  });
});
