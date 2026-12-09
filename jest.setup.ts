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

// Skia não roda no Jest: Canvas vira View e os shaders "compilam" para um objeto vazio,
// então Suminagashi e a cena de pontos renderizam sem desenhar nada. Superfície e imagem
// voltam null, como num aparelho que as recusasse: a cena fica sem sprite e sem silhueta.
jest.mock('@shopify/react-native-skia', () => {
  const { View } = require('react-native') as typeof import('react-native');
  const Noop = () => null;
  return {
    Canvas: View,
    Fill: Noop,
    Rect: Noop,
    BlendColor: Noop,
    Shader: Noop,
    ImageShader: Noop,
    Group: Noop,
    Image: Noop,
    Atlas: Noop,
    FilterMode: { Nearest: 0, Linear: 1 },
    MipmapMode: { None: 0, Nearest: 1, Linear: 2 },
    PaintStyle: { Fill: 0, Stroke: 1 },
    StrokeCap: { Butt: 0, Round: 1, Square: 2 },
    PointMode: { Points: 0, Lines: 1, Polygon: 2 },
    ColorType: { Alpha_8: 1 },
    AlphaType: { Premul: 2 },
    notifyChange: () => undefined,
    Skia: {
      RuntimeEffect: { Make: () => ({}) },
      Surface: { Make: () => null },
      Paint: () => ({}),
      Color: (color: string) => color,
      Data: { fromBase64: () => ({}), fromBytes: () => ({ dispose: () => undefined }) },
      Image: { MakeImageFromEncoded: () => null, MakeImage: () => null },
    },
  };
});

// Sem SafeAreaProvider nos testes: o mock oficial devolve margens zeradas.
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

// O desfoque é nativo; nos testes o vidro é uma View comum.
jest.mock('expo-blur', () => {
  const { View } = require('react-native') as typeof import('react-native');
  return { BlurView: View };
});

// expo-image é nativo; nos testes vira a Image do React Native.
jest.mock('expo-image', () => {
  const { Image } = require('react-native') as typeof import('react-native');
  return { Image };
});
