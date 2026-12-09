import type { LiveInk } from './liveInk';

/**
 * Um passo nunca vale mais que isto, em segundos: se a thread do JavaScript
 * travar, a tinta anda mais devagar em vez de pular. Folgado em relação ao
 * maior intervalo entre quadros (1/4 s, `frameDelay`).
 */
export const MAX_STEP = 0.5;

/** Só o que o laço usa da tinta ao vivo. */
export type LoopInk = Pick<LiveInk, 'frameDelay' | 'step' | 'drop' | 'scroll'>;

/**
 * O laço da tinta ao vivo, na thread do JavaScript: dá um passo na simulação
 * só quando a água pede (`frameDelay`), desenha (`paint`) quando a tinta
 * andou, e dorme com a água parada até uma gota ou a rolagem acordarem tudo.
 */
export class LiveLoop {
  private running = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Quando o próximo passo está marcado e quando foi o último, em ms de `now()`. */
  private due = 0;
  private last = 0;

  constructor(
    private readonly ink: LoopInk,
    private readonly paint: () => void,
    private readonly now: () => number = () => performance.now(),
  ) {}

  /** Liga com a tela à vista e o app aberto; desliga ao sair, sem perder onde a água estava. */
  setRunning(on: boolean): void {
    if (on === this.running) return;
    this.running = on;
    if (on) {
      this.wake();
    } else {
      this.cancel();
    }
  }

  /** Uma gota em (x, y), em pontos de tela. Com o laço desligado (fora da tela, movimento reduzido), nada. */
  drop(x: number, y: number, scale = 1): void {
    if (!this.running) return;
    this.ink.drop(x, y, scale);
    this.wake();
  }

  /** A página rolando a `velocity` pontos por segundo. */
  scroll(velocity: number): void {
    if (!this.running) return;
    this.ink.scroll(velocity);
    this.wake();
  }

  private cancel(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  /** Algo mexeu na água: volta a dar passos (com a água parada, contando a partir de agora). */
  private wake(): void {
    if (this.timer === null) this.last = this.now();
    this.schedule();
  }

  /** Marca o próximo passo no ritmo que a água pede; uma gota nova pode adiantar um passo já marcado. */
  private schedule(): void {
    if (!this.running) return;
    const delay = this.ink.frameDelay;
    if (!Number.isFinite(delay)) return;
    const due = this.last + delay * 1000;
    if (this.timer !== null) {
      if (this.due <= due) return;
      clearTimeout(this.timer);
    }
    this.due = due;
    this.timer = setTimeout(() => this.tick(), Math.max(0, due - this.now()));
  }

  private tick(): void {
    this.timer = null;
    if (!this.running) return;
    const now = this.now();
    const dt = Math.min(MAX_STEP, (now - this.last) / 1000);
    this.last = now;
    if (this.ink.step(dt)) this.paint();
    this.schedule();
  }
}
