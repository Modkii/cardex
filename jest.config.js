/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  setupFiles: ['<rootDir>/jest.setup.ts'],
  // Reanimated 4 / worklets: no Jest carregam a versão web em vez do módulo nativo.
  resolver: 'react-native-reanimated/jest/resolver',
  testPathIgnorePatterns: ['/node_modules/', '/.superpowers/', '/.expo/'],
};
