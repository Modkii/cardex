// Mock oficial do AsyncStorage para os testes (sem armazenamento nativo no Jest).
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// O mock nativo do expo-crypto é um stub vazio; aqui ele passa a usar o crypto do Node,
// para que hash e UUID sejam reais nos testes.
jest.mock('expo-crypto', () => {
  const nodeCrypto = require('crypto') as typeof import('crypto');
  return {
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    CryptoEncoding: { HEX: 'hex', BASE64: 'base64' },
    digestStringAsync: async (algorithm: string, data: string) =>
      nodeCrypto.createHash(algorithm.replace('-', '').toLowerCase()).update(data).digest('hex'),
    randomUUID: () => nodeCrypto.randomUUID(),
  };
});

// Skia não roda no Jest: Canvas vira View e o shader da tinta "compila" para um objeto vazio,
// então Suminagashi renderiza sem desenhar nada.
jest.mock('@shopify/react-native-skia', () => {
  const { View } = require('react-native') as typeof import('react-native');
  const Noop = () => null;
  return {
    Canvas: View,
    Fill: Noop,
    Shader: Noop,
    Skia: { RuntimeEffect: { Make: () => ({}) } },
  };
});

// expo-image é nativo; nos testes vira a Image do React Native.
jest.mock('expo-image', () => {
  const { Image } = require('react-native') as typeof import('react-native');
  return { Image };
});
