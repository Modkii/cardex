// Mock oficial do AsyncStorage para os testes (sem armazenamento nativo no Jest).
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
