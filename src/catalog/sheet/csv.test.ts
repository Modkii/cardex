import { parseCsv } from './csv';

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
