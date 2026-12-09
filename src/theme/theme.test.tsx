import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { THEME_KEY, ThemeProvider, parseThemeName, themedStyles, themes, useTheme, useThemeControl } from './theme';

function Probe() {
  const theme = useTheme();
  const { setTheme } = useThemeControl();
  return (
    <>
      <Text>{`tema:${theme.name}`}</Text>
      <Text>{`fundo:${theme.colors.bg}`}</Text>
      <Pressable onPress={() => setTheme('light')}>
        <Text>claro</Text>
      </Pressable>
    </>
  );
}

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('temas', () => {
  test('escuro: fundo preto e texto branco; claro: fundo branco e texto cinza-escuro', () => {
    expect(themes.dark.colors.bg).toBe('#000000');
    expect(themes.dark.colors.text).toBe('#FFFFFF');
    expect(themes.light.colors.bg).toBe('#FFFFFF');
    expect(themes.light.colors.text).toBe('#1C1C1E');
    // No claro a tinta de fundo é cinza, não preta.
    expect(themes.light.colors.ink).toBe('#8E8E93');
  });

  test('os dois temas têm as mesmas chaves de cor', () => {
    expect(Object.keys(themes.light.colors).sort()).toEqual(Object.keys(themes.dark.colors).sort());
  });

  test('parseThemeName: só "light" vira claro; nada salvo ou lixo cai no escuro', () => {
    expect(parseThemeName('light')).toBe('light');
    expect(parseThemeName('dark')).toBe('dark');
    expect(parseThemeName(null)).toBe('dark');
    expect(parseThemeName('{"quebrado"')).toBe('dark');
  });
});

describe('useTheme', () => {
  test('sem provider devolve o tema escuro', async () => {
    await render(<Probe />);
    expect(screen.getByText('tema:dark')).toBeTruthy();
    expect(screen.getByText('fundo:#000000')).toBeTruthy();
  });
});

describe('ThemeProvider', () => {
  test('sem preferência salva começa no escuro', async () => {
    await render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(await screen.findByText('tema:dark')).toBeTruthy();
  });

  test('lê a preferência salva', async () => {
    await AsyncStorage.setItem(THEME_KEY, 'light');
    await render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(await screen.findByText('tema:light')).toBeTruthy();
    expect(screen.getByText('fundo:#FFFFFF')).toBeTruthy();
  });

  test('preferência corrompida cai no escuro', async () => {
    await AsyncStorage.setItem(THEME_KEY, 'azul');
    await render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(await screen.findByText('tema:dark')).toBeTruthy();
  });

  test('setTheme troca o tema e grava a escolha', async () => {
    await render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    await fireEvent.press(await screen.findByText('claro'));
    expect(await screen.findByText('tema:light')).toBeTruthy();
    await waitFor(async () => expect(await AsyncStorage.getItem(THEME_KEY)).toBe('light'));
  });
});

describe('themedStyles', () => {
  test('devolve os estilos do tema em uso', async () => {
    const useStyles = themedStyles((theme) => ({ box: { backgroundColor: theme.colors.bg } }));
    function Box() {
      const styles = useStyles();
      return <Text>{`cor:${String(styles.box.backgroundColor)}`}</Text>;
    }
    await AsyncStorage.setItem(THEME_KEY, 'light');
    await render(
      <ThemeProvider>
        <Box />
      </ThemeProvider>,
    );
    expect(await screen.findByText('cor:#FFFFFF')).toBeTruthy();
  });
});
