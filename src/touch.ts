// Палець і миша: «показав — їде туди».
//   Палець: торкнись будь-де й тягни, джойстик з'являється під пальцем і їде за ним.
//   Миша: тримай кнопку — машина їде до курсора.
import { MOBILE } from './config';
import { hold } from './input';

const R = 58; // радіус ходу джойстика, px
const DEAD = 0.14;

/** Повний екран за дотиком (браузер дозволяє лише з жесту користувача). iPhone Safari цього не вміє. */
function goFullscreen(): void {
  if (window.self !== window.top) return; // на порталах повним екраном керує сам портал
  const d = document as Document & { webkitFullscreenElement?: Element };
  if (d.fullscreenElement || d.webkitFullscreenElement) return;
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  try {
    if (el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    else el.webkitRequestFullscreen?.();
  } catch {
    /* не підтримується */
  }
}

export class Touch {
  /** Напрямок на екрані: x праворуч, y донизу; mag 0..1 (0 — відпущено). */
  x = 0;
  y = 0;
  mag = 0;
  /** Миша: положення курсора, поки кнопку тримають. */
  mouse: { x: number; y: number } | null = null;
  private id = -1;
  private ox = 0;
  private oy = 0;
  private base: HTMLElement;
  private knob: HTMLElement;

  constructor(canvas: HTMLCanvasElement) {
    document.body.insertAdjacentHTML('beforeend', `<div id="stick"><div id="knob"></div></div>`);
    this.base = document.getElementById('stick')!;
    this.knob = document.getElementById('knob')!;
    if (MOBILE) this.enable();

    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') {
        if (e.button === 0) this.mouse = { x: e.clientX, y: e.clientY };
        if (e.button === 2) hold('ShiftLeft', true);
        return;
      }
      this.enable();
      goFullscreen();
      if (this.id !== -1) return;
      this.id = e.pointerId;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        /* синтетичні події без справжнього дотику */
      }
      this.ox = e.clientX;
      this.oy = e.clientY;
      this.base.classList.add('on');
      this.move(e.clientX, e.clientY);
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerId === this.id) this.move(e.clientX, e.clientY);
      else if (this.mouse && e.pointerType === 'mouse') this.mouse = { x: e.clientX, y: e.clientY };
    });
    const end = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        if (e.button === 0) this.mouse = null;
        if (e.button === 2) hold('ShiftLeft', false);
      }
      if (e.pointerId === this.id) this.release();
    };
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
    addEventListener('blur', () => this.release());
    addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Кнопка на екрані = віртуальна клавіша, поки палець її тримає. */
  button(el: HTMLElement, code: string): void {
    const set = (v: boolean) => (e: Event) => {
      e.preventDefault();
      hold(code, v);
      el.classList.toggle('down', v);
    };
    el.addEventListener('pointerdown', set(true));
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, set(false));
  }

  release(): void {
    this.id = -1;
    this.mag = 0;
    this.mouse = null;
    this.base.classList.remove('on');
  }

  /** Сенсорний інтерфейс видно після першого дотику (або одразу на телефоні). */
  enable(): void {
    document.body.classList.add('touch');
  }
  get active(): boolean {
    return document.body.classList.contains('touch');
  }

  private move(cx: number, cy: number): void {
    let dx = cx - this.ox;
    let dy = cy - this.oy;
    const d = Math.hypot(dx, dy);
    if (d > R) {
      // База їде за пальцем: розворот працює одразу, не треба вертати палець у центр
      const k = (d - R) / d;
      this.ox += dx * k;
      this.oy += dy * k;
      dx -= dx * k;
      dy -= dy * k;
    }
    this.base.style.transform = `translate(${this.ox}px, ${this.oy}px)`;
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const m = Math.min(1, d / R);
    this.x = dx / R;
    this.y = dy / R;
    // повний газ уже з половини ходу: тягнути до краю не треба
    this.mag = m < DEAD ? 0 : Math.min(1, 0.45 + (m - DEAD) * 1.4);
  }
}
