import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import CardScreen from '../../src/app/card/[generationId]';
import { DeleteRefusedError } from '../../src/data/SightingsRepository';
import { formatDate } from '../../src/domain/format';
import { makeSighting, renderWithProviders } from '../../src/test/providers';
import { themes } from '../../src/theme/theme';

let mockParams: Record<string, string> = { generationId: 'porsche-911-993' };
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}));

describe('CardScreen', () => {
  test('geração capturada 3x mostra "Visto 3x", a ficha e as capturas', async () => {
    mockParams = { generationId: 'porsche-911-993' };
    const sightings = [
      makeSighting({ generationId: 'porsche-911-993' }),
      makeSighting({ generationId: 'porsche-911-993' }),
      makeSighting({ generationId: 'porsche-911-993' }),
      makeSighting({ generationId: 'porsche-cayman-987' }),
    ];
    await renderWithProviders(<CardScreen />, { sightings });
    expect(await screen.findByText('Visto 3x')).toBeTruthy();
    expect(screen.getByText('993')).toBeTruthy();
    expect(screen.getByText('LENDÁRIO')).toBeTruthy();
    expect(screen.getAllByLabelText(/^Captura de /)).toHaveLength(3);
  });

  test('a foto de cada captura usa a URL sem o token como chave do cache', async () => {
    mockParams = { generationId: 'porsche-911-993' };
    await renderWithProviders(<CardScreen />, {
      sightings: [makeSighting({ generationId: 'porsche-911-993', photoUri: 'https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg?token=abc' })],
    });
    const photo = await screen.findByLabelText(/^Captura de /);
    expect(photo.props.source).toEqual({ uri: 'https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg?token=abc', cacheKey: 'https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg' });
  });

  test('a foto grande do card usa a URL sem o token como chave do cache', async () => {
    mockParams = { generationId: 'porsche-911-993' };
    await renderWithProviders(<CardScreen />, {
      sightings: [makeSighting({ generationId: 'porsche-911-993', photoUri: 'https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg?token=abc' })],
    });
    const hero = await screen.findByLabelText('Foto de 993');
    expect(hero.props.source).toEqual({ uri: 'https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg?token=abc', cacheKey: 'https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg' });
  });

  test('captura com a foto indisponível (photoUri vazia) mostra o card sem a foto grande', async () => {
    mockParams = { generationId: 'porsche-911-993' };
    await renderWithProviders(<CardScreen />, {
      sightings: [makeSighting({ generationId: 'porsche-911-993', photoUri: '' })],
    });
    expect(await screen.findByText('Visto 1x')).toBeTruthy();
    expect(screen.queryByLabelText('Foto de 993')).toBeNull();
    expect(screen.getByText('Foto indisponível')).toBeTruthy();
    expect(screen.queryByText('???')).toBeNull();
  });

  test('id inexistente mostra "Carro não encontrado no catálogo"', async () => {
    mockParams = { generationId: 'nao-existe' };
    await renderWithProviders(<CardScreen />);
    expect(await screen.findByText('Carro não encontrado no catálogo')).toBeTruthy();
  });

  test('geração nunca capturada mostra "???" e "Visto 0x"', async () => {
    mockParams = { generationId: 'ferrari-f40-f40' };
    await renderWithProviders(<CardScreen />);
    expect(await screen.findByText('Visto 0x')).toBeTruthy();
    expect(screen.getByText('???')).toBeTruthy();
  });

  test('geração nunca capturada não mostra cor: o selo de raridade fica cinza', async () => {
    mockParams = { generationId: 'ferrari-f40-f40' };
    await renderWithProviders(<CardScreen />);
    expect(await screen.findByText('EXÓTICO')).toHaveStyle({ color: themes.dark.colors.muted });
  });

  test('geração capturada mostra o selo na cor da raridade', async () => {
    mockParams = { generationId: 'porsche-911-993' };
    await renderWithProviders(<CardScreen />, { sightings: [makeSighting({ generationId: 'porsche-911-993' })] });
    expect(await screen.findByText('LENDÁRIO')).toHaveStyle({ color: '#E8B23A' });
  });
});

/** Os textos da tela, na ordem em que aparecem. */
function textsInOrder(node: unknown): string[] {
  if (typeof node === 'string') return [node];
  if (Array.isArray(node)) return node.flatMap(textsInOrder);
  if (node && typeof node === 'object' && 'children' in node) return textsInOrder((node as { children: unknown }).children);
  return [];
}

describe('CardScreen · foto maior', () => {
  beforeEach(() => {
    mockParams = { generationId: 'porsche-911-993' };
  });

  test('tocar na foto do card abre a foto maior, com a data; "Fechar" volta ao card', async () => {
    const only = makeSighting({ generationId: 'porsche-911-993', source: 'gallery' });
    await renderWithProviders(<CardScreen />, { sightings: [only] });
    await fireEvent.press(await screen.findByLabelText('Abrir a foto'));
    const viewer = screen.getByTestId('photo-viewer');
    expect(within(viewer).getByLabelText('Foto ampliada de 993').props.source).toMatchObject({ uri: only.photoUri });
    expect(within(viewer).getByText(`${formatDate(only.takenAt)} · Galeria`)).toBeTruthy();
    await fireEvent.press(within(viewer).getByText('FECHAR'));
    await waitFor(() => expect(screen.queryByTestId('photo-viewer')).toBeNull());
  });

  test('tocar numa captura da lista abre a foto dela', async () => {
    const newer = makeSighting({ generationId: 'porsche-911-993' });
    const older = makeSighting({ generationId: 'porsche-911-993' });
    await renderWithProviders(<CardScreen />, { sightings: [newer, older] });
    await fireEvent.press(await screen.findByLabelText(`Abrir a captura de ${formatDate(older.takenAt)}`));
    const viewer = screen.getByTestId('photo-viewer');
    expect(within(viewer).getByLabelText('Foto ampliada de 993').props.source).toMatchObject({ uri: older.photoUri });
  });

  test('captura sem foto (indisponível) abre mesmo assim, avisando', async () => {
    await renderWithProviders(<CardScreen />, { sightings: [makeSighting({ generationId: 'porsche-911-993', photoUri: '' })] });
    await fireEvent.press(await screen.findByLabelText('Abrir a foto'));
    expect(within(screen.getByTestId('photo-viewer')).getByText('Foto indisponível')).toBeTruthy();
  });

  test('carro nunca capturado não abre foto nem mostra "Deletar foto"', async () => {
    await renderWithProviders(<CardScreen />);
    await screen.findByText('Visto 0x');
    expect(screen.queryByLabelText('Abrir a foto')).toBeNull();
    expect(screen.queryByText('DELETAR FOTO')).toBeNull();
  });
});

describe('CardScreen · deletar foto', () => {
  beforeEach(() => {
    mockParams = { generationId: 'porsche-911-993' };
  });

  test('o botão "Deletar foto" fica no fim do card, depois das capturas', async () => {
    await renderWithProviders(<CardScreen />, { sightings: [makeSighting({ generationId: 'porsche-911-993' })] });
    await screen.findByText('DELETAR FOTO');
    const texts = textsInOrder(screen.toJSON());
    expect(texts.indexOf('CAPTURAS')).toBeGreaterThan(-1);
    expect(texts.indexOf('DELETAR FOTO')).toBeGreaterThan(texts.indexOf('CAPTURAS'));
    expect(texts.indexOf('DELETAR FOTO')).toBeGreaterThan(texts.indexOf('Visto 1x'));
  });

  test('pede confirmação; confirmado, apaga a foto do card e, sem outra, o carro volta a "???"', async () => {
    const only = makeSighting({ generationId: 'porsche-911-993' });
    const remove = jest.fn(async () => undefined);
    await renderWithProviders(<CardScreen />, { sightings: [only], repository: { remove } });
    await fireEvent.press(await screen.findByText('DELETAR FOTO'));
    expect(remove).not.toHaveBeenCalled();
    expect(screen.getByText(/Era a única: o carro volta a "\?\?\?"/)).toBeTruthy();
    await fireEvent.press(screen.getByText('DELETAR'));
    expect(remove).toHaveBeenCalledWith('u1', only.id);
    expect(await screen.findByText('Visto 0x')).toBeTruthy();
    expect(screen.getByText('???')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('DELETAR')).toBeNull());
  });

  test('com várias capturas, o botão apaga a foto que está no card (a mais recente)', async () => {
    const newer = makeSighting({ generationId: 'porsche-911-993' });
    const older = makeSighting({ generationId: 'porsche-911-993' });
    const remove = jest.fn(async () => undefined);
    await renderWithProviders(<CardScreen />, { sightings: [newer, older], repository: { remove } });
    await fireEvent.press(await screen.findByText('DELETAR FOTO'));
    expect(screen.getByText(`CAPTURA DE ${formatDate(newer.takenAt)}`)).toBeTruthy();
    await fireEvent.press(screen.getByText('DELETAR'));
    expect(remove).toHaveBeenCalledWith('u1', newer.id);
    expect(await screen.findByText('Visto 1x')).toBeTruthy();
  });

  test('cancelar não apaga nada', async () => {
    const remove = jest.fn(async () => undefined);
    await renderWithProviders(<CardScreen />, { sightings: [makeSighting({ generationId: 'porsche-911-993' })], repository: { remove } });
    await fireEvent.press(await screen.findByText('DELETAR FOTO'));
    await fireEvent.press(screen.getByText('CANCELAR'));
    expect(remove).not.toHaveBeenCalled();
    expect(screen.getByText('Visto 1x')).toBeTruthy();
  });

  test('na foto maior de uma captura antiga, "Deletar foto" apaga só ela', async () => {
    const newer = makeSighting({ generationId: 'porsche-911-993' });
    const older = makeSighting({ generationId: 'porsche-911-993' });
    const remove = jest.fn(async () => undefined);
    await renderWithProviders(<CardScreen />, { sightings: [newer, older], repository: { remove } });
    await fireEvent.press(await screen.findByLabelText(`Abrir a captura de ${formatDate(older.takenAt)}`));
    const viewer = screen.getByTestId('photo-viewer');
    await fireEvent.press(within(viewer).getByText('DELETAR FOTO'));
    await fireEvent.press(within(viewer).getByText('DELETAR'));
    expect(remove).toHaveBeenCalledWith('u1', older.id);
    await waitFor(() => expect(screen.queryByTestId('photo-viewer')).toBeNull());
    expect(screen.getByText('Visto 1x')).toBeTruthy();
  });

  test('se apagar falha, avisa e a captura continua', async () => {
    const remove = jest.fn(async () => {
      throw new Error('sem rede');
    });
    await renderWithProviders(<CardScreen />, { sightings: [makeSighting({ generationId: 'porsche-911-993' })], repository: { remove } });
    await fireEvent.press(await screen.findByText('DELETAR FOTO'));
    await fireEvent.press(screen.getByText('DELETAR'));
    expect(await screen.findByText('Não foi possível deletar a foto. Verifique a conexão e tente de novo.')).toBeTruthy();
    expect(screen.getByText('Visto 1x')).toBeTruthy();
    // No Expo Go, o erro técnico vem embaixo, para dar para saber o que houve sem o terminal.
    expect(screen.getByText('sem rede')).toBeTruthy();
  });

  test('Supabase sem a permissão de apagar: avisa que falta rodar o SQL no painel', async () => {
    const remove = jest.fn(async () => {
      throw new DeleteRefusedError();
    });
    await renderWithProviders(<CardScreen />, { sightings: [makeSighting({ generationId: 'porsche-911-993' })], repository: { remove } });
    await fireEvent.press(await screen.findByText('DELETAR FOTO'));
    await fireEvent.press(screen.getByText('DELETAR'));
    expect(await screen.findByText('O Supabase ainda não deixa apagar capturas: falta rodar o SQL de permissão no painel.')).toBeTruthy();
  });
});

describe('CardScreen · aviso de XP', () => {
  test('o aviso de XP aparece no alto do card', async () => {
    mockParams = { generationId: 'porsche-911-993', notice: ['+20 XP · Subiu para o nível 14', 'Nova borda: Rara'].join(String.fromCharCode(10)) };
    await renderWithProviders(<CardScreen />, { sightings: [makeSighting({ generationId: 'porsche-911-993' })] });
    expect(await screen.findByText('+20 XP · Subiu para o nível 14')).toBeTruthy();
    expect(screen.getByText('Nova borda: Rara')).toBeTruthy();
  });

  test('sem aviso, o card não fala de XP', async () => {
    mockParams = { generationId: 'porsche-911-993' };
    await renderWithProviders(<CardScreen />, { sightings: [makeSighting({ generationId: 'porsche-911-993' })] });
    await screen.findByText('Visto 1x');
    expect(screen.queryByText(/XP/)).toBeNull();
  });

  test('apagar a captura no card esconde o aviso', async () => {
    mockParams = { generationId: 'porsche-911-993', notice: '+80 XP · Subiu para o nível 6' };
    const remove = jest.fn(async () => undefined);
    await renderWithProviders(<CardScreen />, { sightings: [makeSighting({ generationId: 'porsche-911-993' })], repository: { remove } });
    expect(await screen.findByText('+80 XP · Subiu para o nível 6')).toBeTruthy();
    await fireEvent.press(screen.getByText('DELETAR FOTO'));
    await fireEvent.press(screen.getByText('DELETAR'));
    expect(await screen.findByText('Visto 0x')).toBeTruthy();
    expect(screen.queryByText('+80 XP · Subiu para o nível 6')).toBeNull();
  });
});
