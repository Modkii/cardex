import { fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { useAppFonts } from '../theme/fonts';
import { themes } from '../theme/theme';
import { tokens } from '../theme/tokens';
import { Button } from './Button';
import { ProgressRow } from './ProgressRow';
import { RarityBadge } from './RarityBadge';
import { TextField } from './TextField';

describe('tokens', () => {
  test('borda de 1px, cantos levemente arredondados e a escala de espaços', () => {
    expect(tokens.border).toBe(1);
    expect(tokens.radii).toEqual({ sm: 8, md: 14, lg: 20, pill: 999 });
    expect(Object.values(tokens.space)).toEqual([4, 8, 12, 16, 24, 32]);
  });

  test('as cores não moram mais aqui: vêm do tema', () => {
    expect('colors' in tokens).toBe(false);
  });
});

describe('useAppFonts', () => {
  test('carrega as fontes e devolve true', async () => {
    const { result } = await renderHook(() => useAppFonts());
    await waitFor(() => expect(result.current).toBe(true));
  });
});

describe('RarityBadge', () => {
  test('mostra o nome da raridade em caixa alta', async () => {
    await render(<RarityBadge rarity="lendario" />);
    expect(screen.getByText('LENDÁRIO')).toBeTruthy();
  });

  test('mítico (degradê) também mostra o nome', async () => {
    await render(<RarityBadge rarity="mitico" />);
    expect(screen.getByText('MÍTICO')).toBeTruthy();
  });

  test('apagado: cinza e sem degradê, para gerações não capturadas', async () => {
    await render(<RarityBadge rarity="mitico" muted />);
    expect(screen.getAllByText('MÍTICO')).toHaveLength(1);
    expect(screen.getByText('MÍTICO')).toHaveStyle({ color: themes.dark.colors.muted });
  });
});

describe('ProgressRow', () => {
  test('mostra "12 / 48"', async () => {
    await render(
      <ProgressRow title="Porsche" progress={{ captured: 12, total: 48, ratio: 0.25 }} onPress={() => undefined} />,
    );
    expect(screen.getByText('Porsche')).toBeTruthy();
    expect(screen.getByText('12 / 48')).toBeTruthy();
  });

  test('mostra "—" para total 0', async () => {
    await render(
      <ProgressRow title="Sem carros" progress={{ captured: 0, total: 0, ratio: 0 }} onPress={() => undefined} />,
    );
    expect(screen.getByText('—')).toBeTruthy();
  });

  test('chama onPress ao tocar', async () => {
    const onPress = jest.fn();
    await render(<ProgressRow title="Ferrari" progress={{ captured: 1, total: 4, ratio: 0.25 }} onPress={onPress} />);
    await fireEvent.press(screen.getByText('Ferrari'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('Button', () => {
  test('chama onPress ao tocar', async () => {
    const onPress = jest.fn();
    await render(<Button label="Entrar" onPress={onPress} />);
    await fireEvent.press(screen.getByText('ENTRAR'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('com loading não chama onPress', async () => {
    const onPress = jest.fn();
    await render(<Button label="Entrar" onPress={onPress} loading />);
    await fireEvent.press(screen.getByRole('button'));
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByRole('button')).toBeDisabled();
    expect(screen.getByRole('button')).toBeBusy();
  });

  test('desabilitado não chama onPress', async () => {
    const onPress = jest.fn();
    await render(<Button label="Entrar" onPress={onPress} disabled />);
    await fireEvent.press(screen.getByRole('button'));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('TextField', () => {
  test('mostra rótulo, valor e erro, e avisa mudanças', async () => {
    const onChangeText = jest.fn();
    await render(
      <TextField label="E-mail" value="gabriel" onChangeText={onChangeText} error="E-mail inválido." />,
    );
    expect(screen.getByText('E-MAIL')).toBeTruthy();
    expect(screen.getByText('E-mail inválido.')).toBeTruthy();
    await fireEvent.changeText(screen.getByDisplayValue('gabriel'), 'gabriel@');
    expect(onChangeText).toHaveBeenCalledWith('gabriel@');
  });

  test('secureTextEntry esconde a senha', async () => {
    await render(<TextField label="Senha" value="123456" onChangeText={() => undefined} secureTextEntry />);
    expect(screen.getByDisplayValue('123456').props.secureTextEntry).toBe(true);
  });
});
