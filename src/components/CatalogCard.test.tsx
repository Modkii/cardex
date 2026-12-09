import { render, screen } from '@testing-library/react-native';

import { themes } from '../theme/theme';
import { CatalogCard, logoSize } from './CatalogCard';

const progress = { captured: 1, total: 4, ratio: 0.25 };
const ferrari = { source: 1, aspect: 0.62 };

describe('logoSize', () => {
  test('logotipo comprido (um nome escrito) vai até a largura toda', () => {
    expect(logoSize(6, 120, 60)).toEqual({ width: 120, height: 20 });
  });

  test('logotipo alto (um escudo) vai até a altura toda', () => {
    expect(logoSize(0.5, 120, 60)).toEqual({ width: 30, height: 60 });
  });

  test('logotipos que cabem ocupam a mesma área, para nenhum parecer maior que os outros', () => {
    const rings = logoSize(2.5, 140, 70);
    const oval = logoSize(1.6, 140, 70);
    expect(rings.width * rings.height).toBeCloseTo(oval.width * oval.height, -2);
    expect(rings.width).toBeLessThanOrEqual(140);
    expect(oval.height).toBeLessThanOrEqual(70);
  });
});

describe('CatalogCard', () => {
  test('com logotipo: o logotipo em cinza do tema e o nome embaixo, junto do progresso', async () => {
    await render(<CatalogCard title="Ferrari" logo={ferrari} progress={progress} size={160} onPress={() => undefined} />);
    const logo = screen.getByTestId('catalog-card-logo');
    expect(logo.props.tintColor).toBe(themes.dark.colors.logo);
    expect(logo.props.source).toBe(1);
    expect(screen.getByText('Ferrari')).toBeTruthy();
    expect(screen.getByLabelText('Ferrari, 1 de 4 versões')).toBeTruthy();
  });

  test('sem logotipo (as coleções): só o nome, grande, como antes', async () => {
    await render(<CatalogCard title="Esportivos dos anos 90" progress={progress} size={160} onPress={() => undefined} />);
    expect(screen.queryByTestId('catalog-card-logo')).toBeNull();
    expect(screen.getByText('Esportivos dos anos 90')).toBeTruthy();
  });
});
