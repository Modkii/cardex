/**
 * A tinta ao vivo (`liveInk.ts`) vira uma imagem de um canal só, a cobertura
 * de tinta em cada texel, que o shader das chapas balança e tinge.
 *
 * Cada ponto é um quadradinho, como no portfólio, de exatamente dois texels de
 * lado: a imagem tem quantos texels por ponto de tela forem precisos para isso.
 * O quadradinho cobre sempre a mesma área, repartida entre os texels que ele
 * toca; assim a tinta anda devagar sem pular de texel em texel e sem mudar de
 * tamanho no caminho.
 *
 * Escrever os bytes aqui, em vez de mandar milhares de pontos para o Skia, é
 * o que deixa a tinta ser redesenhada a cada quadro.
 */

/** Lado de cada ponto de tinta, em texels. */
export const DOT_TEXELS = 2;

export interface LiveRaster {
  /** Tamanho da imagem, em texels. */
  width: number;
  height: number;
  /** Folga em volta da tela, em pontos: a tinta que o balanço pode trazer para dentro. */
  margin: number;
  /** Texels por ponto de tela. */
  texels: number;
  /** Cobertura de 0 a 255, linha a linha. */
  pixels: Uint8ClampedArray;
}

/** A imagem de uma tela de `width` × `height` pontos, com pontos de tinta de `dot` pontos de lado. */
export function createLiveRaster(width: number, height: number, margin: number, dot: number): LiveRaster {
  const texels = DOT_TEXELS / (dot > 0 && Number.isFinite(dot) ? dot : 1);
  const w = Math.max(1, Math.ceil((Math.max(0, width) + margin * 2) * texels));
  const h = Math.max(1, Math.ceil((Math.max(0, height) + margin * 2) * texels));
  return { width: w, height: h, margin, texels, pixels: new Uint8ClampedArray(w * h) };
}

/** Desenha os `count` primeiros pontos de (x, y), em pontos de tela, numa imagem limpa. */
export function rasterize(raster: LiveRaster, x: ArrayLike<number>, y: ArrayLike<number>, count: number): void {
  const { pixels, width, height, texels } = raster;
  pixels.fill(0);
  // O canto do quadradinho, deslocado 4 texels para a conta `| 0` (que corta para o lado do zero) servir de piso.
  const offset = raster.margin * texels - DOT_TEXELS / 2 + 4;
  // Um quadradinho de dois texels toca três colunas e três linhas a partir do seu canto.
  const maxX = width - 3;
  const maxY = height - 3;
  for (let i = 0; i < count; i++) {
    const ax = x[i]! * texels + offset;
    const ay = y[i]! * texels + offset;
    const ix = (ax | 0) - 4;
    const iy = (ay | 0) - 4;
    // Fora da imagem (ou um número que não é número): a margem já cobre o que o balanço pode trazer.
    if (!(ix >= 0 && iy >= 0 && ix <= maxX && iy <= maxY)) continue;
    const fx = ax - 4 - ix;
    const fy = ay - 4 - iy;
    const gx = 1 - fx;
    let j = iy * width + ix;
    let k = (1 - fy) * 255;
    pixels[j] += gx * k;
    pixels[j + 1] += k;
    pixels[j + 2] += fx * k;
    j += width;
    pixels[j] += gx * 255;
    pixels[j + 1] += 255;
    pixels[j + 2] += fx * 255;
    j += width;
    k = fy * 255;
    pixels[j] += gx * k;
    pixels[j + 1] += k;
    pixels[j + 2] += fx * k;
  }
}
