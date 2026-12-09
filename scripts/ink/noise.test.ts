import { snoise3 } from './noise';

describe('snoise3', () => {
  test('é determinístico e fica entre −1 e 1', () => {
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < 20000; i++) {
      const v = snoise3(i * 0.137, i * 0.071 + 3, i * 0.029 - 7);
      min = Math.min(min, v);
      max = Math.max(max, v);
    }
    expect(min).toBeGreaterThan(-1.05);
    expect(max).toBeLessThan(1.05);
    // Usa a faixa toda, não um ruído achatado.
    expect(min).toBeLessThan(-0.7);
    expect(max).toBeGreaterThan(0.7);
    expect(snoise3(1.25, -3.5, 0.75)).toBe(snoise3(1.25, -3.5, 0.75));
  });

  test('é suave: um passo pequeno quase sempre muda pouco o valor', () => {
    // Com o raio 0,6 do original há um degrau pequeno ao cruzar a face de um simplex
    // (o portfólio tem o mesmo); fora dessas faces o ruído é liso.
    let jumps = 0;
    const samples = 4000;
    for (let i = 1; i <= samples; i++) {
      // Longe dos vértices exatos da grade, onde o original empata e escolhe o simplex errado.
      const x = i * 0.17309 + 0.0137;
      const y = i * 0.09113 - 11.0071;
      const z = i * 0.03701 + 0.0043;
      const step = Math.abs(snoise3(x + 1e-4, y, z) - snoise3(x, y, z));
      expect(step).toBeLessThan(0.2);
      if (step > 1e-3) jumps++;
    }
    expect(jumps / samples).toBeLessThan(0.01);
  });

  test('varia de um ponto para outro', () => {
    const values = new Set<number>();
    for (let i = 0; i < 50; i++) values.add(Math.round(snoise3(i * 0.31, 0.4, 0.2) * 1000));
    expect(values.size).toBeGreaterThan(30);
  });
});
