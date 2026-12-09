import { MAX_NAME_LENGTH, displayName, isValidName, normalizeName } from './AuthService';

describe('nome do usuário', () => {
  test('normalizeName tira os espaços das pontas e junta os repetidos', () => {
    expect(normalizeName('  Gabriel   Coelho ')).toBe('Gabriel Coelho');
    expect(normalizeName('\tAna\n')).toBe('Ana');
  });

  test('isValidName aceita de 1 a 40 caracteres, depois de normalizar', () => {
    expect(isValidName('G')).toBe(true);
    expect(isValidName('a'.repeat(MAX_NAME_LENGTH))).toBe(true);
    expect(isValidName('a'.repeat(MAX_NAME_LENGTH + 1))).toBe(false);
    expect(isValidName('   ')).toBe(false);
    expect(isValidName('')).toBe(false);
    expect(MAX_NAME_LENGTH).toBe(40);
  });

  test('displayName usa o nome e, sem nome, o e-mail', () => {
    expect(displayName({ id: 'u1', email: 'gabriel@example.com', name: 'Gabriel' })).toBe('Gabriel');
    expect(displayName({ id: 'u1', email: 'gabriel@example.com' })).toBe('gabriel@example.com');
    expect(displayName({ id: 'u1', email: 'gabriel@example.com', name: '  ' })).toBe('gabriel@example.com');
    expect(displayName(null)).toBe('');
  });
});
