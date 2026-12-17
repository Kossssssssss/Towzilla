// Як речі ковзають по землі: спільне для хвоста і для вільних речей.
//   Колеса: котяться вперед легко, вбік тримає лише задня вісь — тому машину на тросі заносить кормою.
//   Лижі й гусениці: тримають вбік слабше. Решта (диван, ванна, контейнер) ковзає однаково в усі боки й крутиться.
import type { Item } from './items';
import { KINDS } from './kinds';
import { clamp } from './util';

interface Surface {
  along: number; // гальмування вздовж, 1/с
  side: number; // множник тертя вбік
  axle: number; // де діє бічне тертя, частка половини довжини (−1 — самий зад)
  spin: number; // згасання обертання, 1/с
}
const WHEEL: Surface = { along: 0.35, side: 2.2, axle: -0.6, spin: 1.6 };
const SKI: Surface = { along: 0.45, side: 1.3, axle: -0.3, spin: 2 };
const BOX: Surface = { along: 1.1, side: 0.75, axle: 0, spin: 2.6 };
const BY_ID: Record<string, Surface> = {
  cart: WHEEL, bike: WHEEL, mower: WHEEL, car: WHEEL, taxi: WHEEL, hotdog: WHEEL, bus: WHEEL, icevan: WHEEL, jet: WHEEL,
  sled: SKI, snowmobile: SKI, snowcat: SKI, tank: SKI,
};
const SURF = KINDS.map((k) => BY_ID[k.id] ?? BOX);

/** Момент інерції на одиницю маси. */
export const INERTIA = KINDS.map((k) => 0.36 * k.half * k.half + 0.2 * k.r * k.r);
/** Зміщення кіл зіткнення вздовж речі: довгу (автобус, ракету) одним колом не описати. */
export const CIRCLES = KINDS.map((k) => {
  const e = k.half - k.r;
  return e < 0.5 ? [0] : e > k.r * 1.2 ? [e, 0, -e] : [e, -e];
});

/** Найбільше бічне прискорення, яке тримають шини: швидший занос — зрив. */
const MAX_SIDE = 48;

export const V = { x: 0, z: 0 };

/** Тертя об землю за крок. Швидкість (м/с) — на вході й у V; обертання — в it.yawV. slide — тертя вбік, 1/с; dry — сухе, м/с². */
export function friction(it: Item, vx: number, vz: number, dt: number, slide: number, dry: number): void {
  const s = SURF[it.kind];
  const sy = Math.sin(it.yaw);
  const cy = Math.cos(it.yaw);
  let va = (vx * sy + vz * cy) * Math.exp(-s.along * dt);
  let vl = vx * cy - vz * sy;
  const a = s.axle * KINDS[it.kind].half;
  const I = INERTIA[it.kind];
  const u = vl + it.yawV * a;
  const du = clamp(u * (1 - Math.exp(-slide * s.side * dt)), -MAX_SIDE * dt, MAX_SIDE * dt);
  const j = -du / (1 + (a * a) / I);
  vl += j;
  it.yawV = (it.yawV + (a * j) / I) * Math.exp(-s.spin * dt);
  if (dry) {
    const sp = Math.hypot(va, vl);
    const k = sp > dry * dt ? 1 - (dry * dt) / sp : 0;
    va *= k;
    vl *= k;
    if (Math.abs(it.yawV) < 0.06) it.yawV = 0;
  }
  V.x = sy * va + cy * vl;
  V.z = cy * va - sy * vl;
}

/** Підскок від удару. */
export function hop(it: Item, dt: number): void {
  if (it.hy <= 0 && it.hv <= 0) return;
  it.hv -= 26 * dt;
  it.hy += it.hv * dt;
  if (it.hy > 0) return;
  it.hy = 0;
  it.hv = it.hv < -3 ? -it.hv * 0.35 : 0;
}
