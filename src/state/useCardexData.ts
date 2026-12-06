import { useMemo } from 'react';
import { useServices } from '../data/services';
import { capturedGenerationIds } from '../progress/progress';
import { useSightings } from './SightingsContext';

/** Gerações capturadas e a foto mais recente de cada uma (as capturas já vêm da mais nova para a mais antiga). */
export function useCardexData() {
  const { catalog } = useServices();
  const { sightings, loading, error, reload } = useSightings();
  const captured = useMemo(() => capturedGenerationIds(catalog, sightings), [catalog, sightings]);
  const latestPhoto = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sightings) {
      if (s.generationId !== null && !map.has(s.generationId)) map.set(s.generationId, s.photoUri);
    }
    return map;
  }, [sightings]);
  return { catalog, sightings, captured, latestPhoto, loading, error, reload };
}
