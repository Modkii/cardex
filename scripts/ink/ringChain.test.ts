import { HERO_SCALE } from './chain';
import { RING_AROUND, RING_CENTER, ringChain } from './ringChain';

const box = { width: 680, height: 680 };

describe('ringChain', () => {
  const chain = ringChain(box);
  if (chain === null) throw new Error('sem corrente');
  const center = { x: box.width / 2, y: box.height / 2 };
  const fromCenter = (d: { x: number; y: number }) => Math.hypot(d.x - center.x, d.y - center.y);

  test('a gota principal cai no meio da caixa, com o tamanho da principal do portfólio: o miolo limpo dela fica atrás da foto', () => {
    expect(chain.hero).toMatchObject({ x: center.x, y: center.y, scale: HERO_SCALE });
  });

  test('antes dela, umas gotas perto do meio e outras em roda, para a principal empurrar a tinta em faixas em volta da foto', () => {
    const near = chain.settled.slice(0, RING_CENTER.count);
    const around = chain.settled.slice(RING_CENTER.count);
    expect(chain.settled).toHaveLength(RING_CENTER.count + RING_AROUND.count);
    for (const drop of near) expect(fromCenter(drop)).toBeLessThanOrEqual(RING_CENTER.jitter + 1e-9);
    for (const drop of around) expect(fromCenter(drop)).toBeCloseTo(RING_AROUND.radius);
    // As de roda ficam espalhadas por igual: de uma para a próxima, o mesmo ângulo.
    const angles = around.map((d) => Math.atan2(d.y - center.y, d.x - center.x));
    for (let i = 1; i < angles.length; i++) {
      const step = ((angles[i] ?? 0) - (angles[i - 1] ?? 0) + 2 * Math.PI) % (2 * Math.PI);
      expect(step).toBeCloseTo((2 * Math.PI) / RING_AROUND.count);
    }
  });

  test('as gotas caem uma depois da outra, como na corrente do portfólio', () => {
    const delays = chain.settled.map((d) => d.delay);
    expect(delays[0]).toBe(0);
    for (let i = 1; i < delays.length; i++) expect(delays[i]).toBeCloseTo((delays[i - 1] ?? 0) + 0.25);
  });

  test('caixa sem tamanho não tem corrente', () => {
    expect(ringChain({ width: 0, height: 680 })).toBeNull();
  });
});
