import { LiveLoop, MAX_STEP, type LoopInk } from './liveLoop';

/** Uma tinta de mentira: o ritmo que ela pede e os passos que recebe. */
function fakeInk(delays: number[]) {
  const steps: number[] = [];
  const drops: number[][] = [];
  const scrolls: number[] = [];
  let next = 0;
  const ink: LoopInk = {
    get frameDelay() {
      return delays[Math.min(next, delays.length - 1)] ?? Number.POSITIVE_INFINITY;
    },
    step(dt: number) {
      steps.push(dt);
      next++;
      return true;
    },
    drop(x: number, y: number, scale?: number) {
      drops.push([x, y, scale ?? 1]);
    },
    scroll(velocity: number) {
      scrolls.push(velocity);
    },
  };
  return {
    ink,
    steps,
    drops,
    scrolls,
    setDelays(list: number[]) {
      delays = list;
      next = 0;
    },
  };
}

describe('LiveLoop', () => {
  let clock = 0;
  const now = () => clock;

  beforeEach(() => {
    jest.useFakeTimers();
    clock = 0;
  });
  afterEach(() => jest.useRealTimers());

  function advance(ms: number) {
    for (let i = 0; i < ms; i++) {
      clock += 1;
      jest.advanceTimersByTime(1);
    }
  }

  test('dá os passos no ritmo que a água pede e desenha depois de cada um', () => {
    const fake = fakeInk([1 / 20]);
    const paint = jest.fn();
    const loop = new LiveLoop(fake.ink, paint, now);
    loop.setRunning(true);
    advance(49);
    expect(fake.steps).toHaveLength(0);
    advance(1);
    expect(fake.steps).toEqual([0.05]);
    advance(100);
    expect(fake.steps).toHaveLength(3);
    expect(paint).toHaveBeenCalledTimes(3);
  });

  test('com a água parada, dorme; uma gota acorda e o primeiro passo conta a partir dela', () => {
    const fake = fakeInk([Number.POSITIVE_INFINITY]);
    const loop = new LiveLoop(fake.ink, jest.fn(), now);
    loop.setRunning(true);
    advance(5000);
    expect(fake.steps).toHaveLength(0);
    fake.setDelays([1 / 30, Number.POSITIVE_INFINITY]);
    loop.drop(100, 200, 1.2);
    expect(fake.drops).toEqual([[100, 200, 1.2]]);
    advance(40);
    expect(fake.steps).toHaveLength(1);
    expect(fake.steps[0]).toBeCloseTo(0.033, 3);
    advance(5000);
    expect(fake.steps).toHaveLength(1);
  });

  test('uma gota adianta um passo que estava marcado para longe', () => {
    const fake = fakeInk([1 / 4]);
    const loop = new LiveLoop(fake.ink, jest.fn(), now);
    loop.setRunning(true);
    advance(10);
    fake.setDelays([1 / 30]);
    loop.drop(1, 2);
    advance(30);
    expect(fake.steps).toHaveLength(1);
  });

  test('a rolagem chega à tinta e acorda o laço', () => {
    const fake = fakeInk([Number.POSITIVE_INFINITY]);
    const loop = new LiveLoop(fake.ink, jest.fn(), now);
    loop.setRunning(true);
    fake.setDelays([1 / 30, Number.POSITIVE_INFINITY]);
    loop.scroll(-1800);
    expect(fake.scrolls).toEqual([-1800]);
    advance(40);
    expect(fake.steps).toHaveLength(1);
  });

  test('desligado (fora da tela, movimento reduzido), não dá passos nem aceita gotas ou rolagem', () => {
    const fake = fakeInk([1 / 30]);
    const loop = new LiveLoop(fake.ink, jest.fn(), now);
    loop.drop(1, 2);
    loop.scroll(500);
    advance(1000);
    expect(fake.steps).toHaveLength(0);
    expect(fake.drops).toHaveLength(0);
    expect(fake.scrolls).toHaveLength(0);
    loop.setRunning(true);
    advance(100);
    loop.setRunning(false);
    const taken = fake.steps.length;
    expect(taken).toBe(3);
    advance(1000);
    expect(fake.steps).toHaveLength(taken);
  });

  test('ao voltar depois de um tempo fora, a água continua de onde parou, sem um passo gigante', () => {
    const fake = fakeInk([1 / 30]);
    const loop = new LiveLoop(fake.ink, jest.fn(), now);
    loop.setRunning(true);
    advance(40);
    loop.setRunning(false);
    advance(60_000);
    loop.setRunning(true);
    advance(40);
    expect(fake.steps).toHaveLength(2);
    expect(fake.steps[1]).toBeCloseTo(1 / 30, 2);
  });

  test('se a thread travar, um passo vale no máximo MAX_STEP', () => {
    const fake = fakeInk([1 / 30]);
    const loop = new LiveLoop(fake.ink, jest.fn(), now);
    loop.setRunning(true);
    // A thread fica presa 3 s, e o temporizador só dispara depois.
    clock += 3000;
    jest.advanceTimersByTime(34);
    expect(fake.steps[0]).toBe(MAX_STEP);
    expect(MAX_STEP).toBeGreaterThanOrEqual(1 / 4);
  });

  test('um passo em que a tinta não andou não redesenha', () => {
    const fake = fakeInk([1 / 30]);
    fake.ink.step = (dt: number) => {
      fake.steps.push(dt);
      return false;
    };
    const paint = jest.fn();
    const loop = new LiveLoop(fake.ink, paint, now);
    loop.setRunning(true);
    advance(100);
    expect(fake.steps.length).toBeGreaterThan(0);
    expect(paint).not.toHaveBeenCalled();
  });
});
