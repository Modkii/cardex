import { photoSource } from './photoSource';

describe('photoSource', () => {
  test('URL assinada: a chave do cache é a URL sem o token', () => {
    const uri = 'https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg?token=abc';
    expect(photoSource(uri)).toEqual({
      uri,
      cacheKey: 'https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg',
    });
  });

  test('arquivo local: a chave do cache é a própria URI', () => {
    expect(photoSource('file:///doc/sightings/a.jpg')).toEqual({
      uri: 'file:///doc/sightings/a.jpg',
      cacheKey: 'file:///doc/sightings/a.jpg',
    });
  });

  test('sem foto devolve null', () => {
    expect(photoSource('')).toBeNull();
    expect(photoSource(null)).toBeNull();
    expect(photoSource(undefined)).toBeNull();
  });
});
