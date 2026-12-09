import type { GenerationRef } from '../domain/types';
import {
  SHOWROOM_SIZE,
  cardName,
  emptyShowroom,
  parseShowroom,
  pickableCards,
  placeCard,
  removeCard,
  visibleShowroom,
} from './showroom';

const at = (pairs: Record<number, string>) => {
  const slots = emptyShowroom();
  for (const [index, id] of Object.entries(pairs)) slots[Number(index)] = id;
  return slots;
};

describe('showroom', () => {
  test('tem 15 espaços, os mesmos quadrados que eram dos badges', () => {
    expect(SHOWROOM_SIZE).toBe(15);
    expect(emptyShowroom()).toEqual(Array(15).fill(null));
  });

  describe('parseShowroom: o que veio guardado vira 15 espaços', () => {
    test('nada guardado, ou algo que não é lista, dá a showroom vazia', () => {
      expect(parseShowroom(undefined)).toEqual(emptyShowroom());
      expect(parseShowroom(null)).toEqual(emptyShowroom());
      expect(parseShowroom('porsche-911-993')).toEqual(emptyShowroom());
      expect(parseShowroom({ 0: 'porsche-911-993' })).toEqual(emptyShowroom());
    });

    test('lista curta completa com vazios; lista longa perde o que passa de 15', () => {
      expect(parseShowroom(['a', null, 'b'])).toEqual(at({ 0: 'a', 2: 'b' }));
      const long = Array.from({ length: 20 }, (_, i) => `car-${i}`);
      expect(parseShowroom(long)).toEqual(long.slice(0, 15));
    });

    test('o que não é um ID (número, texto vazio, objeto) vira espaço vazio', () => {
      expect(parseShowroom([42, '', { id: 'a' }, 'b'])).toEqual(at({ 3: 'b' }));
    });

    test('um card repetido fica só no primeiro espaço', () => {
      expect(parseShowroom(['a', 'b', 'a'])).toEqual(at({ 0: 'a', 1: 'b' }));
    });
  });

  test('visibleShowroom: só aparecem os cards que o usuário capturou', () => {
    const slots = at({ 0: 'porsche-911-993', 4: 'ferrari-f40-f40', 9: 'saiu-do-catalogo' });
    expect(visibleShowroom(slots, new Set(['porsche-911-993']))).toEqual(at({ 0: 'porsche-911-993' }));
  });

  describe('placeCard', () => {
    test('coloca o card no espaço escolhido, sem mexer na lista original', () => {
      const slots = emptyShowroom();
      expect(placeCard(slots, 3, 'porsche-911-993')).toEqual(at({ 3: 'porsche-911-993' }));
      expect(slots).toEqual(emptyShowroom());
    });

    test('troca o card que já estava no espaço', () => {
      expect(placeCard(at({ 3: 'a' }), 3, 'b')).toEqual(at({ 3: 'b' }));
    });

    test('um card que já está em outro espaço muda de lugar, não fica repetido', () => {
      expect(placeCard(at({ 0: 'a', 3: 'b' }), 7, 'a')).toEqual(at({ 3: 'b', 7: 'a' }));
    });

    test('espaço fora da showroom é erro', () => {
      expect(() => placeCard(emptyShowroom(), 15, 'a')).toThrow(RangeError);
      expect(() => placeCard(emptyShowroom(), -1, 'a')).toThrow(RangeError);
    });
  });

  test('removeCard: o espaço fica vazio e os outros continuam onde estavam', () => {
    const slots = at({ 0: 'a', 1: 'b' });
    expect(removeCard(slots, 0)).toEqual(at({ 1: 'b' }));
    expect(slots).toEqual(at({ 0: 'a', 1: 'b' }));
    expect(() => removeCard(slots, 15)).toThrow(RangeError);
  });

  test('cardName: marca, modelo e versão, sem repetir o nome do modelo', () => {
    const ref = (brand: string, model: string, generation: string) =>
      ({ brand: { name: brand }, model: { name: model }, generation: { name: generation } }) as GenerationRef;
    expect(cardName(ref('Porsche', '911', '993'))).toBe('Porsche 911 993');
    expect(cardName(ref('Lamborghini', 'Huracán', 'LP610-4'))).toBe('Lamborghini Huracán LP610-4');
    // Sem "Ferrari F40 F40" (pendência da revisão de UI/UX).
    expect(cardName(ref('Ferrari', 'F40', 'F40'))).toBe('Ferrari F40');
    expect(cardName(ref('Ford', 'Mustang', 'Mustang GT'))).toBe('Ford Mustang GT');
  });

  test('pickableCards: os cards capturados que ainda não estão na showroom, na ordem recebida', () => {
    const owned = ['ferrari-f40-f40', 'porsche-911-993', 'lamborghini-diablo-vt'];
    expect(pickableCards(owned, at({ 5: 'porsche-911-993' }))).toEqual(['ferrari-f40-f40', 'lamborghini-diablo-vt']);
    expect(pickableCards(owned, emptyShowroom())).toEqual(owned);
  });
});
