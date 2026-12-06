import { photoPathFor, rowToSighting, type SightingRow } from './sightingRow';

const row: SightingRow = {
  id: 'abc',
  user_id: 'u1',
  generation_id: 'porsche-911-993',
  custom_name: null,
  photo_path: 'u1/abc.jpg',
  taken_at: '2026-12-06T10:00:00.123456+00:00',
  source: 'camera',
  lat: null,
  lng: null,
  created_at: '2026-12-06T07:00:01-03:00',
};

test('photoPathFor monta <userId>/<id>.jpg', () => {
  expect(photoPathFor('u1', 'abc')).toBe('u1/abc.jpg');
});

describe('rowToSighting', () => {
  test('troca snake_case por camelCase, mantém os nulos e usa a photoUri recebida', () => {
    expect(rowToSighting(row, 'https://signed.test/u1/abc.jpg?token=t')).toEqual({
      id: 'abc',
      userId: 'u1',
      generationId: 'porsche-911-993',
      customName: null,
      photoUri: 'https://signed.test/u1/abc.jpg?token=t',
      takenAt: '2026-12-06T10:00:00.123Z',
      source: 'camera',
      lat: null,
      lng: null,
      createdAt: '2026-12-06T10:00:01.000Z',
    });
  });

  test('captura fora do catálogo e com coordenadas', () => {
    const sighting = rowToSighting({ ...row, generation_id: null, custom_name: 'Fusca azul', lat: -23.5, lng: -46.6 }, '');
    expect(sighting.generationId).toBeNull();
    expect(sighting.customName).toBe('Fusca azul');
    expect([sighting.lat, sighting.lng]).toEqual([-23.5, -46.6]);
    expect(sighting.photoUri).toBe('');
  });

  test('data que não dá para ler fica como veio', () => {
    expect(rowToSighting({ ...row, taken_at: 'ontem' }, '').takenAt).toBe('ontem');
  });
});
