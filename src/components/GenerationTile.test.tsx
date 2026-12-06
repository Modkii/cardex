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

  test('a miniatura usa a URL sem o token como chave do cache', async () => {
    await render(
      <GenerationTile generation={porsche993} captured photoUri="https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg?token=abc" animated={false} onPress={() => undefined} />,
    );
    expect(screen.getByLabelText('Foto de 993').props.source).toEqual({ uri: 'https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg?token=abc', cacheKey: 'https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg' });
  });

  test('capturada com a foto indisponível (photoUri vazia) mostra o quadro sem imagem', async () => {
    await render(<GenerationTile generation={porsche993} captured photoUri="" animated={false} onPress={() => undefined} />);
    expect(screen.queryByLabelText('Foto de 993')).toBeNull();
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
