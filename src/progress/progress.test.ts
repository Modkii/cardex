import { testCatalog } from '../catalog/fixture';
import { getGenerationsForBrand } from '../catalog/catalog';
import type { Sighting } from '../domain/types';
import {
  capturedGenerationIds,
  formatProgress,
  progressFor,
  rarestSighting,
  sightingCountByGeneration,
} from './progress';

let counter = 0;
function sighting(generationId: string | null, overrides: Partial<Sighting> = {}): Sighting {
  counter += 1;
  return {
    id: `s${counter}`,
    userId: 'u1',
    generationId,
    customName: generationId ? null : 'Carro misterioso',
    photoUri: `file:///sightings/s${counter}.jpg`,
    takenAt: '2026-01-01T10:00:00.000Z',
    source: 'camera',
    lat: null,
    lng: null,
    createdAt: '2026-01-01T10:00:00.000Z',
    ...overrides,
  };
}

const porscheIds = getGenerationsForBrand(testCatalog, 'porsche').map((g) => g.id);

test('conta cada geração uma vez', () => {
  const sightings = [sighting('porsche-911-993'), sighting('porsche-911-993'), sighting('porsche-911-993')];
  const captured = capturedGenerationIds(testCatalog, sightings);
  expect(captured).toEqual(new Set(['porsche-911-993']));
  expect(progressFor(porscheIds, captured)).toEqual({ captured: 1, total: 4, ratio: 0.25 });
});

test('ignora fora do catálogo e ids removidos', () => {
  const sightings = [sighting(null), sighting('id-que-nao-existe'), sighting('porsche-911-996')];
  expect(capturedGenerationIds(testCatalog, sightings)).toEqual(new Set(['porsche-911-996']));
});

test('progressFor conta só os ids da lista', () => {
  const captured = new Set(['porsche-911-993', 'lamborghini-huracan-lp610']);
  expect(progressFor(porscheIds, captured)).toEqual({ captured: 1, total: 4, ratio: 0.25 });
});

test('total zero → ratio 0 e "—"', () => {
  const p = progressFor([], new Set());
  expect(p).toEqual({ captured: 0, total: 0, ratio: 0 });
  expect(formatProgress(p)).toBe('—');
});

test('formatProgress', () => {
  expect(formatProgress({ captured: 12, total: 48, ratio: 0.25 })).toBe('12 / 48');
});

test('sightingCountByGeneration conta por geração e ignora fora do catálogo', () => {
  const sightings = [
    sighting('porsche-911-993'),
    sighting('porsche-911-993'),
    sighting('porsche-911-993'),
    sighting('porsche-911-996'),
    sighting(null),
  ];
  expect(sightingCountByGeneration(sightings)).toEqual(
    new Map([
      ['porsche-911-993', 3],
      ['porsche-911-996', 1],
    ]),
  );
});

test('mais rara; empate → mais recente', () => {
  const comum = sighting('porsche-911-992');
  const lendarioAntigo = sighting('porsche-911-993', { createdAt: '2026-01-01T10:00:00.000Z' });
  const lendarioRecente = sighting('lamborghini-diablo-vt', { createdAt: '2026-02-01T10:00:00.000Z' });
  const epico = sighting('lamborghini-huracan-lp610', { createdAt: '2026-03-01T10:00:00.000Z' });
  const result = rarestSighting(testCatalog, [comum, lendarioAntigo, lendarioRecente, epico]);
  expect(result).toEqual({ sighting: lendarioRecente, rarity: 'lendario' });
});

test('sem capturas válidas → null', () => {
  expect(rarestSighting(testCatalog, [])).toBeNull();
  expect(rarestSighting(testCatalog, [sighting(null), sighting('id-que-nao-existe')])).toBeNull();
});
