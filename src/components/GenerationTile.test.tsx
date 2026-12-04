import { fireEvent, render, screen } from '@testing-library/react-native';
import { testCatalog } from '../catalog/fixture';
import { GenerationTile } from './GenerationTile';

const porsche993 = testCatalog.models[0]!.generations[0]!;

describe('GenerationTile', () => {
  test('não capturada mostra "???" e nenhuma foto', async () => {
    await render(<GenerationTile generation={porsche993} captured={false} photoUri={null} animated={false} onPress={() => undefined} />);
    expect(screen.getByText('???')).toBeTruthy();
    expect(screen.queryByLabelText('Foto de 993')).toBeNull();
  });

  test('capturada mostra a miniatura e o nome, sem "???"', async () => {
    await render(
      <GenerationTile generation={porsche993} captured photoUri="file:///doc/s1.jpg" animated={false} onPress={() => undefined} />,
    );
    expect(screen.getByLabelText('Foto de 993')).toBeTruthy();
    expect(screen.getByText('993')).toBeTruthy();
    expect(screen.queryByText('???')).toBeNull();
  });

  test('toque chama onPress', async () => {
    const onPress = jest.fn();
    await render(<GenerationTile generation={porsche993} captured={false} photoUri={null} animated={false} onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
