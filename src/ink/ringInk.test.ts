import { RING_BOX, ringPlateId } from './ringInk';
import { AVATAR_SIZE } from '../components/Avatar';

describe('ringInk', () => {
  test('a chapa da borda de cada raridade se chama anel + a raridade', () => {
    expect(ringPlateId('comum')).toBe('anelComum');
    expect(ringPlateId('mitico')).toBe('anelMitico');
  });

  test('o círculo da borda é maior que o de antes (112), com a foto de 72 no meio e um anel de tinta largo em volta', () => {
    expect(RING_BOX).toBe(136);
    expect((RING_BOX - AVATAR_SIZE) / 2).toBe(32);
  });
});
