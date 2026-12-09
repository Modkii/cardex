/**
 * Tema do app: escuro (o original) e claro, com a mesma identidade.
 *
 * Todo componente lê as cores por `useTheme()`; medidas, fontes e espaços
 * continuam em `tokens.ts`, iguais nos dois temas. A cor só aparece na
 * raridade (ver `domain/rarity.ts`): aqui é tudo preto, branco e cinza.
 *
 * Sem `ThemeProvider` (nos testes de tela, por exemplo) vale o escuro.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

export type ThemeName = 'dark' | 'light';

export interface ThemeColors {
  bg: string;
  /** O fundo com opacidade zero: ponta dos degradês que somem no fundo. */
  bgClear: string;
  text: string;
  muted: string;
  /** Borda forte: botão de contorno, campo em foco, item selecionado. */
  line: string;
  /** Divisória discreta e borda das superfícies. */
  hairline: string;
  /** Superfície translúcida: cartões e blocos. */
  surface: string;
  /** Superfície pressionada ou selecionada. */
  surfaceStrong: string;
  /** Bloco opaco: trilha do progresso e espaço de foto vazio. */
  block: string;
  /** Botão cheio, o texto sobre ele e o botão pressionado. */
  solid: string;
  onSolid: string;
  solidPressed: string;
  /** Pontos da tinta de fundo e do mostruário. */
  ink: string;
  /** Logotipo das marcas na aba Coleção: cinza, para a cor ficar só na raridade. */
  logo: string;
  /** Véu atrás de um painel aberto. */
  scrim: string;
  /** Véu por cima do desfoque das superfícies de vidro. */
  glass: string;
}

export interface Theme {
  name: ThemeName;
  colors: ThemeColors;
  /** Tom do desfoque de fundo. */
  blurTint: 'dark' | 'light';
  /** Opacidade da tinta de fundo: discreta, para não brigar com o texto. */
  inkOpacity: number;
  /** Cor dos ícones da barra de status do sistema. */
  statusBar: 'light' | 'dark';
}

export const themes: Record<ThemeName, Theme> = {
  dark: {
    name: 'dark',
    colors: {
      bg: '#000000',
      bgClear: 'rgba(0,0,0,0)',
      text: '#FFFFFF',
      muted: '#8E8E93',
      line: '#FFFFFF',
      hairline: 'rgba(255,255,255,0.14)',
      surface: 'rgba(255,255,255,0.06)',
      surfaceStrong: 'rgba(255,255,255,0.13)',
      block: '#1C1C1E',
      solid: '#FFFFFF',
      onSolid: '#000000',
      solidPressed: '#C7C7CC',
      ink: '#FFFFFF',
      logo: '#AEAEB2',
      scrim: 'rgba(0,0,0,0.55)',
      glass: 'rgba(22,22,24,0.55)',
    },
    blurTint: 'dark',
    inkOpacity: 0.3,
    statusBar: 'light',
  },
  light: {
    name: 'light',
    colors: {
      bg: '#FFFFFF',
      bgClear: 'rgba(255,255,255,0)',
      text: '#1C1C1E',
      muted: '#6E6E73',
      line: '#1C1C1E',
      hairline: 'rgba(0,0,0,0.10)',
      surface: 'rgba(0,0,0,0.035)',
      surfaceStrong: 'rgba(0,0,0,0.08)',
      block: '#E5E5EA',
      solid: '#1C1C1E',
      onSolid: '#FFFFFF',
      solidPressed: '#48484A',
      ink: '#8E8E93',
      logo: '#48484A',
      scrim: 'rgba(0,0,0,0.28)',
      glass: 'rgba(255,255,255,0.62)',
    },
    blurTint: 'light',
    inkOpacity: 0.5,
    statusBar: 'dark',
  },
};

/** Chave da preferência de tema no AsyncStorage. */
export const THEME_KEY = 'cardex.theme';

/** O que está salvo → tema. Nada salvo, ou qualquer valor estranho, é o escuro. */
export function parseThemeName(raw: string | null): ThemeName {
  return raw === 'light' ? 'light' : 'dark';
}

interface ThemeControl {
  name: ThemeName;
  setTheme: (name: ThemeName) => void;
}

const ThemeContext = createContext<Theme>(themes.dark);
const ThemeControlContext = createContext<ThemeControl>({ name: 'dark', setTheme: () => undefined });

/**
 * Lê a preferência salva antes de mostrar o app (para o claro não piscar em
 * escuro ao abrir) e grava cada troca. Se a leitura falhar, segue no escuro.
 */
export function ThemeProvider({ children }: { children: ReactNode }): ReactElement | null {
  const [name, setName] = useState<ThemeName>('dark');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(THEME_KEY)
      .then((raw) => {
        if (active) setName(parseThemeName(raw));
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setTheme = useCallback((next: ThemeName) => {
    setName(next);
    // Se gravar falhar, o tema vale até o app fechar.
    AsyncStorage.setItem(THEME_KEY, next).catch(() => undefined);
  }, []);

  const control = useMemo(() => ({ name, setTheme }), [name, setTheme]);

  if (!ready) return null;
  return (
    <ThemeControlContext.Provider value={control}>
      <ThemeContext.Provider value={themes[name]}>{children}</ThemeContext.Provider>
    </ThemeControlContext.Provider>
  );
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

/** Tema escolhido e como trocá-lo (o seletor "Aparência" do Perfil). */
export function useThemeControl(): ThemeControl {
  return useContext(ThemeControlContext);
}

type NamedStyles<T> = { [K in keyof T]: ViewStyle | TextStyle | ImageStyle };

/**
 * `StyleSheet.create` por tema: recebe uma função que monta os estilos a
 * partir do tema e devolve um hook. Cada tema é montado uma vez só.
 */
export function themedStyles<T extends NamedStyles<T>>(factory: (theme: Theme) => T): () => T {
  const cache = new Map<ThemeName, T>();
  return function useThemedStyles(): T {
    const theme = useTheme();
    let styles = cache.get(theme.name);
    if (styles === undefined) {
      styles = StyleSheet.create(factory(theme));
      cache.set(theme.name, styles);
    }
    return styles;
  };
}
