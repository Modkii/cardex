/**
 * Leitor e gravador de PNG para o gerador da cena, só com o `zlib` do Node.
 *
 * Lê PNG de 8 bits, RGB ou RGBA, sem entrelaçamento (o que os recortes de carro
 * costumam ser) e sempre devolve RGBA. Grava RGBA de 8 bits.
 */
import zlib from 'node:zlib';

export interface RgbaImage {
  width: number;
  height: number;
  /** RGBA, 4 bytes por pixel, linha a linha. */
  data: Uint8Array;
}

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const UNSUPPORTED = 'formato de PNG não suportado: salve a imagem como PNG de 8 bits, RGB ou RGBA, sem entrelaçamento';

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

export function decodePng(bytes: Uint8Array): RgbaImage {
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (buf.length < 8 || SIGNATURE.some((b, i) => buf[i] !== b)) throw new Error('o arquivo não é um PNG');

  let width = 0;
  let height = 0;
  let channels = 0;
  let ended = false;
  const idat: Buffer[] = [];
  let at = 8;
  while (at + 12 <= buf.length && !ended) {
    const length = buf.readUInt32BE(at);
    const type = buf.toString('ascii', at + 4, at + 8);
    const data = buf.subarray(at + 8, at + 8 + length);
    if (data.length < length) break;
    if (type === 'IHDR') {
      width = buf.readUInt32BE(at + 8);
      height = buf.readUInt32BE(at + 12);
      const bitDepth = data[8];
      const colorType = data[9];
      const interlace = data[12];
      if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6) || interlace !== 0) throw new Error(UNSUPPORTED);
      channels = colorType === 6 ? 4 : 3;
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      ended = true;
    }
    at += 12 + length;
  }
  if (channels === 0 || width === 0 || height === 0) throw new Error('PNG sem cabeçalho');
  if (!ended) throw new Error('PNG cortado: o arquivo termina antes do fim da imagem');

  let raw: Buffer;
  try {
    raw = zlib.inflateSync(Buffer.concat(idat));
  } catch {
    throw new Error('PNG com dados corrompidos');
  }
  const stride = width * channels;
  if (raw.length < (stride + 1) * height) throw new Error('PNG cortado: faltam linhas da imagem');

  // Desfaz o filtro de cada linha, no lugar.
  const lines = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? lines[dst + x - channels] : 0;
      const up = y > 0 ? lines[dst + x - stride] : 0;
      const upLeft = y > 0 && x >= channels ? lines[dst + x - stride - channels] : 0;
      let value = raw[src + x];
      if (filter === 1) value += left;
      else if (filter === 2) value += up;
      else if (filter === 3) value += (left + up) >> 1;
      else if (filter === 4) value += paeth(left, up, upLeft);
      else if (filter !== 0) throw new Error('PNG com filtro de linha desconhecido');
      lines[dst + x] = value & 0xff;
    }
  }

  const data = new Uint8Array(width * height * 4);
  if (channels === 4) {
    data.set(lines);
  } else {
    for (let i = 0; i < width * height; i++) {
      data[i * 4] = lines[i * 3];
      data[i * 4 + 1] = lines[i * 3 + 1];
      data[i * 4 + 2] = lines[i * 3 + 2];
      data[i * 4 + 3] = 255;
    }
  }
  return { width, height, data };
}

function chunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlib.crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

/** Grava RGBA de 8 bits, com o mesmo filtro em todas as linhas (0 = sem filtro). */
export function encodePng(image: RgbaImage, filter: 0 | 1 | 2 | 3 | 4 = 0): Buffer {
  const { width, height, data } = image;
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const dst = y * (stride + 1);
    raw[dst] = filter;
    for (let x = 0; x < stride; x++) {
      const left = x >= 4 ? data[y * stride + x - 4] : 0;
      const up = y > 0 ? data[(y - 1) * stride + x] : 0;
      const upLeft = y > 0 && x >= 4 ? data[(y - 1) * stride + x - 4] : 0;
      let value = data[y * stride + x];
      if (filter === 1) value -= left;
      else if (filter === 2) value -= up;
      else if (filter === 3) value -= (left + up) >> 1;
      else if (filter === 4) value -= paeth(left, up, upLeft);
      raw[dst + 1 + x] = value & 0xff;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from(SIGNATURE),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
