import AsyncStorage from '@react-native-async-storage/async-storage';

import { emptyShowroom } from '../../showroom/showroom';
import { LocalShowroomStore } from './LocalShowroomStore';

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('LocalShowroomStore', () => {
  test('sem nada guardado, a showroom vem vazia', async () => {
    expect(await new LocalShowroomStore().get('u1')).toEqual(emptyShowroom());
  });

  test('set guarda e get devolve os mesmos espaços, separados por usuário', async () => {
    const store = new LocalShowroomStore();
    const slots = emptyShowroom();
    slots[2] = 'porsche-911-993';
    await store.set('u1', slots);
    expect(await store.get('u1')).toEqual(slots);
    expect(await store.get('u2')).toEqual(emptyShowroom());
  });

  test('o que está guardado estragado não derruba a tela: vem a showroom vazia', async () => {
    await AsyncStorage.setItem('cardex.showroom.u1', '{não é json');
    expect(await new LocalShowroomStore().get('u1')).toEqual(emptyShowroom());
  });
});
