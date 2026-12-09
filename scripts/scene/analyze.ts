/**
 * Lê uma imagem de carro recortado e tira dela o que o pontilhado precisa:
 * onde está o carro (máscara), quão claro é cada pixel, onde há bordas por
 * dentro (vincos, vidros, rodas) e onde passa o contorno do recorte.
 */
import type { RgbaImage } from './png';

export interface ImageAnalysis {
  width: number;
  height: number;
  /** A imagem tem fundo transparente; senão o fundo é a cor lisa da borda, ligada a ela. */
  hasAlpha: boolean;
  /** Luminância 0–1, composta sobre branco. */
  lum: Float32Array;
  /** 1 onde é carro. */
  mask: Uint8Array;
  /** Força das bordas internas (Sobel da luminância), 0 fora do carro. */
  edge: Float32Array;
  /** Força do contorno do recorte (Sobel da máscara). */
  rim: Float32Array;
  /** Caixa do carro, em pixels, inclusiva. */
  box: { x0: number; y0: number; x1: number; y1: number };
  /** Percentis 8 e 96 da luminância dentro do carro: o preto e o branco desta imagem. */
  black: number;
  white: number;
}

/**
 * Quanto um pixel pode se afastar da cor do fundo, em cada canal (0–255), e
 * ainda ser fundo. As fotos de catálogo têm o fundo liso (ex.: 247, 247, 247)
 * com um pouco de ruído de compressão perto do carro.
 */
const BACKGROUND_TOLERANCE = 8;
/** Pedaços da máscara menores que esta fração do maior são ruído, não carro. */
const SPECK_FRACTION = 0.001;

/** A cor do fundo: a mediana de cada canal nos pixels da borda da imagem. */
function borderColor(image: RgbaImage): [number, number, number] {
  const { width, height, data } = image;
  const channels: number[][] = [[], [], []];
  const add = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    for (let c = 0; c < 3; c++) channels[c].push(data[i + c]);
  };
  for (let x = 0; x < width; x++) {
    add(x, 0);
    add(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    add(0, y);
    add(width - 1, y);
  }
  const median = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1];
  return [median(channels[0]), median(channels[1]), median(channels[2])];
}

/** Os pedaços da máscara (4 vizinhos), cada um como a lista dos seus pixels. */
function maskPieces(mask: Uint8Array, width: number, height: number): number[][] {
  const seen = new Uint8Array(mask.length);
  const pieces: number[][] = [];
  for (let start = 0; start < mask.length; start++) {
    if (mask[start] === 0 || seen[start] === 1) continue;
    seen[start] = 1;
    const piece = [start];
    for (let k = 0; k < piece.length; k++) {
      const i = piece[k];
      const x = i % width;
      const near = [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width];
      for (const j of near) {
        if (j < 0 || j >= mask.length || mask[j] === 0 || seen[j] === 1) continue;
        seen[j] = 1;
        piece.push(j);
      }
    }
    pieces.push(piece);
  }
  return pieces;
}

function blur3(src: Float32Array, width: number, height: number): Float32Array {
  const out = new Float32Array(src.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= width) continue;
          sum += src[yy * width + xx];
          n++;
        }
      }
      out[y * width + x] = sum / n;
    }
  }
  return out;
}

function sobel(src: Float32Array, width: number, height: number, x: number, y: number): number {
  const xl = Math.max(0, x - 1);
  const xr = Math.min(width - 1, x + 1);
  const yu = Math.max(0, y - 1) * width;
  const yd = Math.min(height - 1, y + 1) * width;
  const yc = y * width;
  const gx = src[yu + xr] + 2 * src[yc + xr] + src[yd + xr] - src[yu + xl] - 2 * src[yc + xl] - src[yd + xl];
  const gy = src[yd + xl] + 2 * src[yd + x] + src[yd + xr] - src[yu + xl] - 2 * src[yu + x] - src[yu + xr];
  return Math.hypot(gx, gy);
}

export function analyzeImage(image: RgbaImage): ImageAnalysis {
  const { width, height, data } = image;
  const n = width * height;
  const lum = new Float32Array(n);
  const mask = new Uint8Array(n);

  let transparent = 0;
  for (let i = 0; i < n; i++) if (data[i * 4 + 3] < 128) transparent++;
  const hasAlpha = transparent > n * 0.02;

  for (let i = 0; i < n; i++) {
    const alpha = data[i * 4 + 3] / 255;
    const l = (0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]) / 255;
    lum[i] = l * alpha + (1 - alpha);
    mask[i] = hasAlpha ? (data[i * 4 + 3] >= 128 ? 1 : 0) : 1;
  }

  if (!hasAlpha) {
    // Fundo = a cor lisa da borda, ligada à borda da imagem (4 vizinhos). O que tem a cor do
    // fundo mas fica cercado pelo carro (um detalhe branco, um reflexo) continua sendo carro.
    const [r0, g0, b0] = borderColor(image);
    const isBackground = (i: number) =>
      Math.abs(data[i * 4] - r0) <= BACKGROUND_TOLERANCE &&
      Math.abs(data[i * 4 + 1] - g0) <= BACKGROUND_TOLERANCE &&
      Math.abs(data[i * 4 + 2] - b0) <= BACKGROUND_TOLERANCE;
    const stack: number[] = [];
    const visit = (x: number, y: number) => {
      const i = y * width + x;
      if (mask[i] === 0 || !isBackground(i)) return;
      mask[i] = 0;
      stack.push(i);
    };
    for (let x = 0; x < width; x++) {
      visit(x, 0);
      visit(x, height - 1);
    }
    for (let y = 0; y < height; y++) {
      visit(0, y);
      visit(width - 1, y);
    }
    while (stack.length > 0) {
      const i = stack.pop() as number;
      const x = i % width;
      const y = (i - x) / width;
      if (x > 0) visit(x - 1, y);
      if (x < width - 1) visit(x + 1, y);
      if (y > 0) visit(x, y - 1);
      if (y < height - 1) visit(x, y + 1);
    }
  }

  if (!hasAlpha) {
    // Pontinhos soltos em volta do carro (ruído do fundo) saem; pedaços de verdade, como um
    // retrovisor, ficam. Um recorte transparente fica como veio: lá, um pedaço pequeno é de
    // propósito (a antena do Bronco é uma fileira de pixels soltos).
    const pieces = maskPieces(mask, width, height);
    const largest = pieces.reduce((max, piece) => Math.max(max, piece.length), 0);
    for (const piece of pieces) {
      if (piece.length >= largest * SPECK_FRACTION) continue;
      for (const i of piece) mask[i] = 0;
    }
  }

  const box = { x0: width, y0: height, x1: -1, y1: -1 };
  const inside: number[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (mask[i] === 0) continue;
      if (x < box.x0) box.x0 = x;
      if (x > box.x1) box.x1 = x;
      if (y < box.y0) box.y0 = y;
      if (y > box.y1) box.y1 = y;
      inside.push(lum[i]);
    }
  }
  if (inside.length === 0) {
    throw new Error('não encontrei o carro na imagem: ela precisa ter o carro recortado, com fundo transparente ou de uma cor lisa');
  }

  // Para as bordas internas o fundo vale cinza médio: o contorno entra pela máscara, não pelo branco.
  const inner = new Float32Array(n);
  for (let i = 0; i < n; i++) inner[i] = mask[i] === 1 ? lum[i] : 0.5;
  const soft = blur3(inner, width, height);
  const softMask = blur3(Float32Array.from(mask), width, height);
  const edge = new Float32Array(n);
  const rim = new Float32Array(n);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      edge[i] = mask[i] === 1 ? sobel(soft, width, height, x, y) : 0;
      rim[i] = sobel(softMask, width, height, x, y);
    }
  }

  inside.sort((a, b) => a - b);
  const percentile = (q: number) => inside[Math.min(inside.length - 1, Math.floor(q * inside.length))];
  return { width, height, hasAlpha, lum, mask, edge, rim, box, black: percentile(0.08), white: percentile(0.96) };
}
