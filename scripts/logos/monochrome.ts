/**
 * Logotipo de uma cor só, para a aba Coleção (spec, seção 11.2, item 14).
 *
 * O app desenha o logotipo com a cor cinza do tema (o `tintColor` do expo-image:
 * só a transparência de cada pixel conta). Por isso a imagem gerada é branca e
 * o desenho fica todo na transparência: as partes escuras do original ficam
 * cheias e as claras ficam vazadas, mas sem sumir, para o desenho continuar
 * legível. Assim o cavalo preto da Ferrari aparece sobre a placa amarela, e as
 * letras brancas da Bugatti aparecem dentro do oval vermelho.
 */
import type { RgbaImage } from '../scene/png';

/** Quanto a parte mais clara de um logotipo de várias cores ainda aparece (0 a 1). */
export const FLOOR = 0.22;

/** Diferença mínima de brilho para o logotipo contar como de várias cores. */
const MIN_SPREAD = 0.2;

/** Abaixo disso o pixel conta como vazio (resto de antisserrilhado). */
const EMPTY_ALPHA = 8;

function luma(data: Uint8Array, i: number): number {
  return (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
}

function percentile(sorted: number[], q: number): number {
  return sorted[Math.round(q * (sorted.length - 1))];
}

/**
 * Branco, com o desenho na transparência. O brilho é medido nos pixels quase
 * opacos e esticado entre o 2º e o 98º percentil, para um logotipo de tons
 * próximos (o dourado da Chevrolet) também ganhar contraste.
 */
export function toMonochrome(image: RgbaImage): RgbaImage {
  const { width, height, data } = image;
  const out = new Uint8Array(data.length);
  const lumas: number[] = [];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] >= 128) lumas.push(luma(data, i));
  lumas.sort((a, b) => a - b);
  const low = lumas.length > 0 ? percentile(lumas, 0.02) : 0;
  const high = lumas.length > 0 ? percentile(lumas, 0.98) : 0;
  const spread = high - low;

  for (let i = 0; i < data.length; i += 4) {
    let keep = 1;
    if (spread >= MIN_SPREAD) {
      const t = Math.min(1, Math.max(0, (luma(data, i) - low) / spread));
      keep = 1 - (1 - FLOOR) * t;
    }
    out[i] = 255;
    out[i + 1] = 255;
    out[i + 2] = 255;
    out[i + 3] = Math.round(data[i + 3] * keep);
  }
  return { width, height, data: out };
}

function rowIsEmpty(image: RgbaImage, y: number): boolean {
  for (let x = 0; x < image.width; x++) if (image.data[(y * image.width + x) * 4 + 3] > EMPTY_ALPHA) return false;
  return true;
}

function crop(image: RgbaImage, left: number, top: number, width: number, height: number): RgbaImage {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const from = ((top + y) * image.width + left) * 4;
    data.set(image.data.subarray(from, from + width * 4), y * width * 4);
  }
  return { width, height, data };
}

/** Corta a sobra transparente em volta do desenho, deixando `padding` pixels de margem (sem passar da imagem). */
export function trim(image: RgbaImage, padding: number): RgbaImage {
  let left = image.width;
  let right = -1;
  let top = image.height;
  let bottom = -1;
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      if (image.data[(y * image.width + x) * 4 + 3] <= EMPTY_ALPHA) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) return image;
  left = Math.max(0, left - padding);
  top = Math.max(0, top - padding);
  right = Math.min(image.width - 1, right + padding);
  bottom = Math.min(image.height - 1, bottom + padding);
  return crop(image, left, top, right - left + 1, bottom - top + 1);
}

/**
 * Fica só com o primeiro bloco de desenho, de cima até a primeira linha vazia.
 * Serve para tirar o nome que vem embaixo do símbolo (a estrela da Mercedes).
 */
export function keepFirstBlock(image: RgbaImage): RgbaImage {
  let y = 0;
  while (y < image.height && rowIsEmpty(image, y)) y++;
  while (y < image.height && !rowIsEmpty(image, y)) y++;
  if (y >= image.height) return image;
  return crop(image, 0, 0, image.width, y);
}

/** Reduz para caber em `maxWidth` × `maxHeight`, mantendo a proporção. Nunca aumenta. */
export function fitWithin(image: RgbaImage, maxWidth: number, maxHeight: number): RgbaImage {
  const scale = Math.min(maxWidth / image.width, maxHeight / image.height);
  if (scale >= 1) return image;
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const data = new Uint8Array(width * height * 4);
  for (let oy = 0; oy < height; oy++) {
    const y0 = Math.floor((oy * image.height) / height);
    const y1 = Math.max(y0 + 1, Math.floor(((oy + 1) * image.height) / height));
    for (let ox = 0; ox < width; ox++) {
      const x0 = Math.floor((ox * image.width) / width);
      const x1 = Math.max(x0 + 1, Math.floor(((ox + 1) * image.width) / width));
      // A cor é sempre branca: basta a média da transparência.
      let sum = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) sum += image.data[(y * image.width + x) * 4 + 3];
      const o = (oy * width + ox) * 4;
      data[o] = 255;
      data[o + 1] = 255;
      data[o + 2] = 255;
      data[o + 3] = Math.round(sum / ((x1 - x0) * (y1 - y0)));
    }
  }
  return { width, height, data };
}
