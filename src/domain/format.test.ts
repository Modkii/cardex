import { formatDate, formatSpecs } from './format';

describe('formatSpecs', () => {
  test('só os campos presentes, em pt-BR', () => {
    expect(formatSpecs({ hp: 408, zeroTo100: 4.5, topSpeedKmh: 280, unitsProduced: 1311 })).toEqual([
      { label: 'Potência', value: '408 cv' },
      { label: '0–100 km/h', value: '4,5 s' },
      { label: 'Velocidade máxima', value: '280 km/h' },
      { label: 'Unidades produzidas', value: '1.311' },
    ]);
  });

  test('ficha vazia → lista vazia', () => {
    expect(formatSpecs({})).toEqual([]);
    expect(formatSpecs({ hp: 300 })).toEqual([{ label: 'Potência', value: '300 cv' }]);
  });
});

describe('formatDate', () => {
  test('ISO → dd/mm/aaaa', () => {
    expect(formatDate('2026-01-05T12:00:00.000Z')).toBe('05/01/2026');
  });
});
