import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseShowroom, type ShowroomSlots } from '../../showroom/showroom';
import type { ShowroomStore } from '../ShowroomStore';

const keyFor = (userId: string) => `cardex.showroom.${userId}`;

/** Showroom guardada no aparelho, no AsyncStorage, uma por usuário. */
export class LocalShowroomStore implements ShowroomStore {
  async get(userId: string): Promise<(string | null)[]> {
    const raw = await AsyncStorage.getItem(keyFor(userId));
    if (raw === null) return parseShowroom(null);
    try {
      return parseShowroom(JSON.parse(raw));
    } catch {
      return parseShowroom(null);
    }
  }

  async set(userId: string, slots: ShowroomSlots): Promise<void> {
    await AsyncStorage.setItem(keyFor(userId), JSON.stringify(parseShowroom(slots)));
  }
}
