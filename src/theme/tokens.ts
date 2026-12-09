/**
 * Tokens do tema escuro. Mesma linguagem do portfólio: preto e branco, bordas retas de 1px,
 * grade sutil, tipografia mono forte. Nenhuma cor fora das raridades (ver domain/rarity.ts).
 */
export const tokens = {
  colors: {
    bg: '#000000',
    text: '#FFFFFF',
    muted: '#7A7A7A',
    /** Borda principal (botões, cards, campos em foco). */
    line: '#FFFFFF',
    /** Grade sutil entre linhas e blocos, como as linhas do portfólio sobre o fundo escuro. */
    grid: '#2A2A2A',
    /** Bloco cinza: trilha da barra de progresso, silhuetas "???" e fundo pressionado. */
    block: '#1D1D1D',
  },
  border: 1,
  radius: 0,
  /** Cantos da revisão de UI/UX (spec, seção 11): levemente arredondados, nunca "bolha". */
  radii: { sm: 8, md: 14, lg: 20, pill: 999 },
  space: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 },
  font: {
    regular: 'JetBrainsMono_400Regular',
    medium: 'JetBrainsMono_500Medium',
    bold: 'JetBrainsMono_700Bold',
  },
  /** Escala do portfólio: 11 (rótulos em caixa alta), 13, 15 (corpo), 18, títulos com tracking negativo. */
  type: {
    caption: { fontSize: 13, lineHeight: 18, letterSpacing: 0 },
    label: { fontSize: 11, lineHeight: 14, letterSpacing: 0.9 },
    body: { fontSize: 15, lineHeight: 24, letterSpacing: 0 },
    lead: { fontSize: 18, lineHeight: 24, letterSpacing: -0.2 },
    title: { fontSize: 24, lineHeight: 26, letterSpacing: -1 },
    display: { fontSize: 36, lineHeight: 36, letterSpacing: -1.4 },
  },
} as const;

export type TypeVariant = keyof typeof tokens.type;
export type FontWeight = keyof typeof tokens.font;
