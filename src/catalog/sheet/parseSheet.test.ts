import type { Brand } from '../../domain/types';
import {
  decadeTag,
  normalizeYears,
  parseBrandTab,
  parseBrandsTab,
  parseCollectionsTab,
  parseRarity,
  parseSheetNumber,
  slugify,
} from './parseSheet';

describe('slugify', () => {
  test.each([
    ['Huracán', 'huracan'],
    ['917/30', '917-30'],
    ['911 (992)', '911-992'],
    ['Mercedes-AMG', 'mercedes-amg'],
    ['  GT3  RS ', 'gt3-rs'],
    ['F12tdf', 'f12tdf'],
    ['Chiron Super Sport 300+', 'chiron-super-sport-300'],
  ])('%s → %s', (text, slug) => {
    expect(slugify(text)).toBe(slug);
  });
});

describe('normalizeYears', () => {
  test.each([
    ['1994 - 1998', '1994–1998'],
    ['1994–1998', '1994–1998'],
    ['2019-atual', '2019–hoje'],
    ['2019 – presente', '2019–hoje'],
    ['2019-Hoje', '2019–hoje'],
    ['1970', '1970'],
    [' 1970 ', '1970'],
  ])('%s → %s', (text, years) => {
    expect(normalizeYears(text)).toBe(years);
  });
});

describe('decadeTag', () => {
  test.each([
    ['1994–1998', 'anos-90'],
    ['1965', 'anos-60'],
    ['2000', 'anos-2000'],
    ['2003–2006', 'anos-2000'],
    ['2019–hoje', 'anos-2010'],
    ['2021–hoje', 'anos-2020'],
  ])('%s → %s', (years, tag) => {
    expect(decadeTag(years)).toBe(tag);
  });

  test('sem ano não tem etiqueta', () => {
    expect(decadeTag('abc')).toBeNull();
  });
});

describe('parseSheetNumber (Review Focus 2)', () => {
  test.each([
    ['5,6', 5.6],
    ['5.6', 5.6],
    ['1.270', 1270],
    ['68.881', 68881],
    ['1.234,5', 1234.5],
    [' 272 ', 272],
    ['3,0', 3],
  ])('%s → %s', (text, value) => {
    expect(parseSheetNumber(text)).toBe(value);
  });

  test('vazio não é número nem erro', () => {
    expect(parseSheetNumber('')).toBeUndefined();
    expect(parseSheetNumber('   ')).toBeUndefined();
  });

  test('texto com unidade é inválido', () => {
    expect(parseSheetNumber('640 cv')).toBeNaN();
    expect(parseSheetNumber('-5')).toBeNaN();
  });
});

describe('parseRarity', () => {
  test('aceita nome ou id, sem acento nem caixa', () => {
    expect(parseRarity('Lendário')).toBe('lendario');
    expect(parseRarity('lendario')).toBe('lendario');
    expect(parseRarity(' LENDARIO ')).toBe('lendario');
    expect(parseRarity('Mítico')).toBe('mitico');
    expect(parseRarity('Épico')).toBe('epico');
  });

  test('raridade desconhecida é null', () => {
    expect(parseRarity('super')).toBeNull();
    expect(parseRarity('')).toBeNull();
  });
});

const lamborghini: Brand = { id: 'lamborghini', name: 'Lamborghini', country: 'IT' };
const HEADER = [
  'Modelo',
  'Versão',
  'Anos',
  'Raridade',
  'Etiquetas',
  'Potência (cv)',
  '0–100 km/h (s)',
  'Vel. máx. (km/h)',
  'Unidades',
  'Curiosidade',
  'ID',
];
const EVO = ['Huracán', 'EVO', '2019-2023', 'Raro', '', '640', '2,9', '325', '', 'Huracán reestilizado com aerodinâmica ativa.', ''];
const STO = ['Huracán', 'STO', '2021–2024', 'Épico', 'pista', '640', '3,0', '310', '', '', ''];
const LP400 = ['Countach', 'LP400', '1974-1978', 'Mítico', '', '375', '5,6', '290', '157', '', ''];
const EMPTY = ['', '', '', '', '', '', '', '', '', '', ''];

/** Troca uma célula da linha pelo nome da coluna. */
function withCell(row: string[], column: string, value: string): string[] {
  const copy = [...row];
  copy[HEADER.indexOf(column)] = value;
  return copy;
}

const expectedModels = [
  {
    id: 'lamborghini-huracan',
    brandId: 'lamborghini',
    name: 'Huracán',
    generations: [
      {
        id: 'lamborghini-huracan-evo',
        name: 'EVO',
        years: '2019–2023',
        rarity: 'raro',
        tags: ['anos-2010'],
        specs: { hp: 640, zeroTo100: 2.9, topSpeedKmh: 325 },
        fact: 'Huracán reestilizado com aerodinâmica ativa.',
      },
      {
        id: 'lamborghini-huracan-sto',
        name: 'STO',
        years: '2021–2024',
        rarity: 'epico',
        tags: ['pista', 'anos-2020'],
        specs: { hp: 640, zeroTo100: 3, topSpeedKmh: 310 },
      },
    ],
  },
  {
    id: 'lamborghini-countach',
    brandId: 'lamborghini',
    name: 'Countach',
    generations: [
      {
        id: 'lamborghini-countach-lp400',
        name: 'LP400',
        years: '1974–1978',
        rarity: 'mitico',
        tags: ['anos-70'],
        specs: { hp: 375, zeroTo100: 5.6, topSpeedKmh: 290, unitsProduced: 157 },
      },
    ],
  },
];

describe('parseBrandTab', () => {
  test('lê modelos e versões, pulando linhas vazias no meio e no fim', () => {
    const result = parseBrandTab(lamborghini, [HEADER, EVO, EMPTY, STO, LP400, EMPTY, []]);
    expect(result.errors).toEqual([]);
    expect(result.value).toEqual(expectedModels);
    expect(result.value[0]!.generations[1]).not.toHaveProperty('fact');
    expect(result.value[0]!.generations[0]!.specs).not.toHaveProperty('unitsProduced');
  });

  test('Review Focus 3: colunas em outra ordem e coluna a mais dão o mesmo resultado', () => {
    const order = [10, 3, 0, 1, 2, 9, 8, 7, 6, 5, 4];
    const shuffle = (row: string[]) => [...order.map((i) => row[i] ?? ''), 'conferir depois'];
    const header = [...order.map((i) => HEADER[i]!), 'Observações'];
    const result = parseBrandTab(lamborghini, [header, shuffle(EVO), shuffle(STO), shuffle(LP400)]);
    expect(result.errors).toEqual([]);
    expect(result.value).toEqual(expectedModels);
  });

  test('linha mais curta que o cabeçalho (células vazias cortadas no fim) é aceita', () => {
    const result = parseBrandTab(lamborghini, [HEADER, ['Huracán', 'EVO', '2019-2023', 'Raro']]);
    expect(result.errors).toEqual([]);
    expect(result.value[0]!.generations[0]).toEqual({
      id: 'lamborghini-huracan-evo',
      name: 'EVO',
      years: '2019–2023',
      rarity: 'raro',
      tags: ['anos-2010'],
      specs: {},
    });
  });

  test('Review Focus 1: o ID da coluna vence o nome, então renomear a versão não muda o ID', () => {
    const renamed = withCell(withCell(EVO, 'Versão', 'EVO RWD'), 'ID', 'lamborghini-huracan-evo');
    const result = parseBrandTab(lamborghini, [HEADER, renamed]);
    expect(result.errors).toEqual([]);
    expect(result.value[0]!.generations[0]).toMatchObject({ id: 'lamborghini-huracan-evo', name: 'EVO RWD' });
  });

  // Uma coluna "ID antigo" antes da "ID" ganhava dela, e as versões trocavam de ID sem aviso.
  test.each([['ID antigo'], ['Identificador'], ['IDs das capturas']])('Review Focus 1: a coluna "%s" não toma o lugar da coluna ID', (other) => {
    const header = ['Modelo', 'Versão', 'Anos', 'Raridade', other, 'ID'];
    const row = ['Huracán', 'LP610-4', '2014–2019', 'Raro', '', 'lamborghini-huracan-lp610'];
    const result = parseBrandTab(lamborghini, [header, row]);
    expect(result.errors).toEqual([]);
    expect(result.value[0]!.generations[0]!.id).toBe('lamborghini-huracan-lp610');
  });

  test('IDs antigos: os IDs das versões juntadas nesta ficam em formerIds', () => {
    const header = [...HEADER, 'IDs antigos'];
    const merged = [...withCell(EVO, 'ID', 'lamborghini-huracan-evo'), ' lamborghini-huracan-evo-rwd, lamborghini-huracan-evo-spyder '];
    const result = parseBrandTab(lamborghini, [header, merged, [...STO, '']]);
    expect(result.errors).toEqual([]);
    expect(result.value[0]!.generations[0]!.id).toBe('lamborghini-huracan-evo');
    expect(result.value[0]!.generations[0]!.formerIds).toEqual(['lamborghini-huracan-evo-rwd', 'lamborghini-huracan-evo-spyder']);
    expect(result.value[0]!.generations[1]).not.toHaveProperty('formerIds');
  });

  test('coluna a mais com nome parecido não toma o lugar da coluna Anos', () => {
    const header = ['Modelo', 'Versão', 'Anos no Brasil', 'Anos', 'Raridade'];
    const result = parseBrandTab(lamborghini, [header, ['Huracán', 'EVO', '', '2019–2023', 'Raro']]);
    expect(result.errors).toEqual([]);
    expect(result.value[0]!.generations[0]!.years).toBe('2019–2023');
  });

  test('guarda a linha de cada versão, para os erros achados depois', () => {
    const result = parseBrandTab(lamborghini, [HEADER, EVO, EMPTY, STO, LP400]);
    expect([...result.lines]).toEqual([
      ['lamborghini-huracan-evo', 2],
      ['lamborghini-huracan-sto', 4],
      ['lamborghini-countach-lp400', 5],
    ]);
  });

  test('versão com o mesmo nome do modelo usa o ID do modelo', () => {
    const porsche: Brand = { id: 'porsche', name: 'Porsche', country: 'DE' };
    const row = ['918 Spyder', '918 Spyder', '2013–2015', 'Exótico'];
    const result = parseBrandTab(porsche, [HEADER, row]);
    expect(result.value[0]).toMatchObject({ id: 'porsche-918-spyder', name: '918 Spyder' });
    expect(result.value[0]!.generations[0]!.id).toBe('porsche-918-spyder');
  });

  test('etiquetas: separadas por vírgula, sem acento, sem repetir, mais a década', () => {
    const row = withCell(EVO, 'Etiquetas', 'Pista, V10 ,pista, anos-2010');
    const result = parseBrandTab(lamborghini, [HEADER, row]);
    expect(result.value[0]!.generations[0]!.tags).toEqual(['pista', 'v10', 'anos-2010']);
  });

  test('falta uma coluna obrigatória', () => {
    const noRarity = (row: string[]) => row.filter((_, i) => i !== 3);
    const result = parseBrandTab(lamborghini, [noRarity(HEADER), noRarity(EVO)]);
    expect(result.errors).toEqual(['Lamborghini: falta a coluna "Raridade"']);
    expect(result.value).toEqual([]);
  });

  test('aba vazia acusa as colunas que faltam', () => {
    expect(parseBrandTab(lamborghini, []).errors).toEqual([
      'Lamborghini: falta a coluna "Modelo"',
      'Lamborghini: falta a coluna "Versão"',
      'Lamborghini: falta a coluna "Anos"',
      'Lamborghini: falta a coluna "Raridade"',
    ]);
  });

  test('aba só com o cabeçalho não tem modelos nem erros', () => {
    expect(parseBrandTab(lamborghini, [HEADER])).toMatchObject({ value: [], errors: [] });
  });

  test('raridade que não existe cita a aba e a linha', () => {
    const result = parseBrandTab(lamborghini, [HEADER, EVO, withCell(STO, 'Raridade', 'Lendaria X')]);
    expect(result.errors).toEqual(['Lamborghini, linha 3: raridade "Lendaria X" não existe']);
    expect(result.value[0]!.generations.map((g) => g.id)).toEqual(['lamborghini-huracan-evo']);
  });

  test('Review Focus 2: número com unidade cita a aba, a linha e a coluna', () => {
    const result = parseBrandTab(lamborghini, [HEADER, withCell(EVO, 'Potência (cv)', '640 cv')]);
    expect(result.errors).toEqual(['Lamborghini, linha 2: "640 cv" não é um número (Potência (cv))']);
  });

  test('células obrigatórias vazias', () => {
    const result = parseBrandTab(lamborghini, [HEADER, withCell(EVO, 'Anos', ''), withCell(STO, 'Versão', ' ')]);
    expect(result.errors).toEqual(['Lamborghini, linha 2: falta "Anos"', 'Lamborghini, linha 3: falta "Versão"']);
  });

  test('anos fora do formato', () => {
    const result = parseBrandTab(lamborghini, [HEADER, withCell(EVO, 'Anos', 'fim dos anos 90')]);
    expect(result.errors).toEqual(['Lamborghini, linha 2: anos "fim dos anos 90" fora do formato 1994–1998']);
  });

  test('Review Focus 4: a mesma versão em duas linhas cita as duas', () => {
    const result = parseBrandTab(lamborghini, [HEADER, EVO, STO, EVO]);
    expect(result.errors).toEqual(['Lamborghini, linhas 2 e 4: o ID "lamborghini-huracan-evo" se repete']);
    expect(result.value[0]!.generations).toHaveLength(2);
  });
});

describe('parseBrandsTab', () => {
  const header = ['ID', 'Nome', 'País'];

  test('ID vazio vem do nome; país em maiúsculas', () => {
    const result = parseBrandsTab([header, ['', 'Aston Martin', 'gb'], [], ['bmw-m', 'BMW M', 'DE']]);
    expect(result).toEqual({
      value: [
        { id: 'aston-martin', name: 'Aston Martin', country: 'GB' },
        { id: 'bmw-m', name: 'BMW M', country: 'DE' },
      ],
      errors: [],
      lines: new Map([
        ['aston-martin', 2],
        ['bmw-m', 4],
      ]),
    });
  });

  test('linha sem nome', () => {
    expect(parseBrandsTab([header, ['porsche', '', 'DE']]).errors).toEqual(['Marcas, linha 2: falta "Nome"']);
  });

  test('sem a coluna Nome', () => {
    expect(parseBrandsTab([['ID', 'País']])).toMatchObject({ value: [], errors: ['Marcas: falta a coluna "Nome"'] });
  });
});

describe('parseCollectionsTab', () => {
  const header = ['ID', 'Nome', 'Etiqueta', 'Versões (IDs)'];

  test('coleção curada: IDs separados por vírgula ou quebra de linha', () => {
    const row = ['', 'Trindade dos hipercarros', '', 'porsche-918-spyder, ferrari-laferrari\nmclaren-p1'];
    const result = parseCollectionsTab([header, row]);
    expect(result.errors).toEqual([]);
    expect(result.value).toEqual([
      {
        id: 'trindade-dos-hipercarros',
        name: 'Trindade dos hipercarros',
        generationIds: ['porsche-918-spyder', 'ferrari-laferrari', 'mclaren-p1'],
      },
    ]);
    expect(result.value[0]).not.toHaveProperty('rule');
  });

  test('coleção por etiqueta', () => {
    const result = parseCollectionsTab([header, ['hipercarros', 'Hipercarros', 'hipercarro', '']]);
    expect(result.value).toEqual([{ id: 'hipercarros', name: 'Hipercarros', rule: { tag: 'hipercarro' } }]);
    expect(result.value[0]).not.toHaveProperty('generationIds');
  });

  test('linha sem nome', () => {
    expect(parseCollectionsTab([header, ['x', '', 'pista', '']]).errors).toEqual(['Coleções, linha 2: falta "Nome"']);
  });
});
