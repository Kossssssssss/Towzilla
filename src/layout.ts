// Розміри мапи й розташування: 7×7 кварталів, у центрі звалище, довкола п'ять районів.
import { D } from './economy';

export const N = 7; // кварталів у ряд
export const ROAD = 14;
export const BLOCK = 34;
export const CELL = BLOCK + ROAD;
export const HALF = (N * CELL + ROAD) / 2; // 175
export const CURB = 0.12; // висота тротуару
/** Межа передмістя: далі — інші райони. */
export const EDGE = 79;
export const roadC = (k: number) => -HALF + ROAD / 2 + k * CELL;
export const blockStart = (i: number) => -HALF + ROAD + i * CELL;

/** Висота землі: на кварталі (тротуар, парк, стоянка) трохи вище за дорогу. */
export function groundY(x: number, z: number): number {
  const lx = x + HALF - ROAD;
  const lz = z + HALF - ROAD;
  if (lx < 0 || lz < 0) return 0;
  const i = Math.floor(lx / CELL);
  const j = Math.floor(lz / CELL);
  if (i >= N || j >= N) return 0;
  return lx - i * CELL < BLOCK && lz - j * CELL < BLOCK ? CURB : 0;
}

export function districtAt(x: number, z: number): number {
  if (z < -EDGE) return D.City;
  if (x < -EDGE) return D.Port;
  if (x > EDGE) return D.Winter;
  return z > EDGE ? D.Desert : D.Suburb;
}

export type PropId =
  | 'lamp' | 'bench' | 'hydrant' | 'bin' | 'tree' | 'fence' | 'cone'
  | 'mailbox' | 'palm' | 'umbrella' | 'crate' | 'pine' | 'candy' | 'cactus' | 'barrel';

/** Старт — на дорозі перед звалищем: перші речі прямо по курсу, потім поворот у двір. */
export const START = { x: -44, z: 24, h: Math.PI / 2 };
export const STARTERS: [number, number, string][] = [
  [-33, 24, 'cart'],
  [-26, 21.5, 'bike'],
  [-19, 25.5, 'cart'],
  [-12, 22.5, 'doghouse'],
  [-5, 25, 'sofa'],
  [8, 24, 'bath'],
  [16, 22, 'bike'],
];

/** Місця у дворі звалища (квартал у центрі: −17..17). */
export const YARD = {
  sell: { x0: -16.5, x1: 16.5, z0: -3.5, z1: 17 },
  press: { x: -12.2, z: -10 },
  robot: { x: 0, z: -10 },
  garage: { x: 11.6, z: -11 },
  /** Місце всередині гаража, де відкривається прокачка. */
  pad: { x: 11.4, z: -10.2 },
  crane: { x: -6.4, z: -15.2 },
};
export const inSell = (x: number, z: number) => x > YARD.sell.x0 && x < YARD.sell.x1 && z > YARD.sell.z0 && z < YARD.sell.z1;
