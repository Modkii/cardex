import zlib from 'node:zlib';

import { decodePng, encodePng, type RgbaImage } from './png';

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function chunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlib.crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

/** PNG montado à mão, para os formatos que o gravador não produz. */
function rawPng(width: number, height: number, bitDepth: number, colorType: number, interlace: number, scanlines: Buffer): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = bitDepth;
  ihdr[9] = colorType;
  ihdr[12] = interlace;
  return Buffer.concat([SIGNATURE, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(scanlines)), chunk('IEND', Buffer.alloc(0))]);
}

function noiseImage(width: number, height: number): RgbaImage {
  const data = new Uint8Array(width * height * 4);
  let s = 12345;
  for (let i = 0; i < data.length; i++) {
    s = (s * 1103515245 + 12345) >>> 0;
    data[i] = (s >>> 16) & 0xff;
  }
  return { width, height, data };
}

describe('PNG', () => {
  test.each([0, 1, 2, 3, 4] as const)('ida e volta com o filtro %i', (filter) => {
    const image = noiseImage(7, 5);
    const back = decodePng(encodePng(image, filter));
    expect(back.width).toBe(7);
    expect(back.height).toBe(5);
    expect(Array.from(back.data)).toEqual(Array.from(image.data));
  });

  test('lê RGB sem alfa', () => {
    // 2 × 1: vermelho e azul, filtro 0.
    const png = rawPng(2, 1, 8, 2, 0, Buffer.from([0, 255, 0, 0, 0, 0, 255]));
    const image = decodePng(png);
    expect(Array.from(image.data)).toEqual([255, 0, 0, 255, 0, 0, 255, 255]);
  });

  test('junta vários blocos IDAT', () => {
    const image = noiseImage(9, 6);
    const whole = encodePng(image);
    // Reparte o IDAT único em dois.
    const idatAt = whole.indexOf('IDAT', 0, 'ascii') - 4;
    const length = whole.readUInt32BE(idatAt);
    const data = whole.subarray(idatAt + 8, idatAt + 8 + length);
    const half = Math.floor(length / 2);
    const split = Buffer.concat([
      whole.subarray(0, idatAt),
      chunk('IDAT', Buffer.from(data.subarray(0, half))),
      chunk('IDAT', Buffer.from(data.subarray(half))),
      whole.subarray(idatAt + 12 + length),
    ]);
    expect(Array.from(decodePng(split).data)).toEqual(Array.from(image.data));
  });

  test('recusa o que não é PNG', () => {
    expect(() => decodePng(Buffer.from('GIF89a não é PNG, é outra coisa'))).toThrow(/não é um PNG/);
    expect(() => decodePng(Buffer.alloc(0))).toThrow(/não é um PNG/);
  });

  test('recusa formatos não suportados, dizendo como salvar', () => {
    const line = Buffer.alloc(1 + 2 * 8);
    const message = /8 bits, RGB ou RGBA, sem entrelaçamento/;
    expect(() => decodePng(rawPng(2, 1, 8, 6, 1, line))).toThrow(message);
    expect(() => decodePng(rawPng(2, 1, 16, 6, 0, line))).toThrow(message);
    expect(() => decodePng(rawPng(2, 1, 8, 3, 0, line))).toThrow(message);
  });

  test('recusa PNG cortado', () => {
    const whole = encodePng(noiseImage(7, 5));
    expect(() => decodePng(whole.subarray(0, whole.length - 20))).toThrow(/PNG/);
  });
});
