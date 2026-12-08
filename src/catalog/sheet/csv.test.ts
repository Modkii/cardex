import { detectDelimiter, formatCsv, parseCsv } from './csv';

test('linhas e colunas simples, com CRLF', () => {
  expect(parseCsv('a,b\r\n1,2\r\n')).toEqual([
    ['a', 'b'],
    ['1', '2'],
  ]);
});

test('vírgula dentro de aspas fica na mesma célula', () => {
  expect(parseCsv('n,f\n911,"Último, a ar"\n')).toEqual([
    ['n', 'f'],
    ['911', 'Último, a ar'],
  ]);
});

test('aspas dobradas e quebra de linha dentro de aspas', () => {
  expect(parseCsv('x\n"diz ""oi""\nlinha 2"\n')).toEqual([['x'], ['diz "oi"\nlinha 2']]);
});

test('ignora o BOM no começo do arquivo', () => {
  expect(parseCsv('\uFEFFa,b\n')).toEqual([['a', 'b']]);
});

test('última linha sem quebra no fim', () => {
  expect(parseCsv('a,b')).toEqual([['a', 'b']]);
});

test('células vazias são mantidas', () => {
  expect(parseCsv('a,,c')).toEqual([['a', '', 'c']]);
  expect(parseCsv('a,b,\n')).toEqual([['a', 'b', '']]);
});

test('linha vazia no meio é mantida (quem lê a aba é que pula)', () => {
  expect(parseCsv('a\n\nb\n')).toEqual([['a'], [''], ['b']]);
});

test('texto vazio não tem linhas', () => {
  expect(parseCsv('')).toEqual([]);
});

describe('CSV do Excel em português (ponto e vírgula)', () => {
  test('descobre o separador pela primeira linha', () => {
    expect(detectDelimiter('Modelo;Versão;Anos\r\n911;993;1994-1998\r\n')).toBe(';');
    expect(detectDelimiter('Modelo,Versão,Anos\n')).toBe(',');
    expect(detectDelimiter('Modelo\tVersão\n')).toBe('\t');
    expect(detectDelimiter('Modelo\n')).toBe(',');
    expect(detectDelimiter('')).toBe(',');
  });

  test('separador dentro de aspas não conta', () => {
    expect(detectDelimiter('Modelo;"Vel. máx., em km/h, de fábrica";Anos\n')).toBe(';');
    expect(detectDelimiter('Modelo,"a;b;c;d",Anos\n')).toBe(',');
  });

  test('lê colunas com ponto e vírgula e mantém a vírgula decimal na célula', () => {
    expect(parseCsv('\uFEFFModelo;0–100 km/h (s);Curiosidade\r\n911;5,6;"Leve; rápido, raro"\r\n')).toEqual([
      ['Modelo', '0–100 km/h (s)', 'Curiosidade'],
      ['911', '5,6', 'Leve; rápido, raro'],
    ]);
  });

  test('o separador pode ser informado', () => {
    expect(parseCsv('a,b;c', ';')).toEqual([['a,b', 'c']]);
  });
});

describe('formatCsv', () => {
  test('grava com BOM, ponto e vírgula e CRLF, do jeito que o Excel em português abre', () => {
    expect(formatCsv([['Modelo', 'Versão'], ['911', '993']])).toBe('\uFEFFModelo;Versão\r\n911;993\r\n');
  });

  test('põe aspas no que precisa: separador, aspas, quebra de linha e espaço nas pontas', () => {
    expect(formatCsv([['a;b', 'diz "oi"', 'l1\nl2', ' x ', 'c,d']])).toBe('\uFEFF"a;b";"diz ""oi""";"l1\nl2";" x ";c,d\r\n');
  });

  test('o que formatCsv grava, parseCsv lê igual', () => {
    const rows = [
      ['Modelo', 'Versão', '0–100 km/h (s)', 'Curiosidade'],
      ['Huracán', 'EVO', '2,9', 'Aerodinâmica ativa; motor V10, "aspirado".'],
      ['', '', '', ''],
      ['911', '993', '', 'Linha 1\nLinha 2'],
    ];
    expect(parseCsv(formatCsv(rows))).toEqual(rows);
    expect(parseCsv(formatCsv(rows, ','))).toEqual(rows);
  });
});
