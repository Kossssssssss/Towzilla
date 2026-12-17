// Економіка: прокачка, машини, райони, етапи робота. Усі числа балансу — в одному місці.
export const DISTRICTS = [
  { id: 'suburb', cost: 0 },
  { id: 'city', cost: 900 },
  { id: 'port', cost: 9000 },
  { id: 'winter', cost: 60000 },
  { id: 'desert', cost: 350000 },
] as const;
export const D = { Suburb: 0, City: 1, Port: 2, Winter: 3, Desert: 4 } as const;

export type UpId = 'rope' | 'engine' | 'magnet' | 'press' | 'nitro' | 'helper';
export interface UpDef {
  id: UpId;
  max: number;
  base: number;
  mul: number;
}
export const UPGRADES: UpDef[] = [
  { id: 'rope', max: 22, base: 35, mul: 1.62 },
  { id: 'engine', max: 16, base: 50, mul: 1.85 },
  { id: 'press', max: 18, base: 90, mul: 1.85 },
  { id: 'magnet', max: 8, base: 120, mul: 2.9 },
  { id: 'nitro', max: 8, base: 100, mul: 2.7 },
  { id: 'helper', max: 5, base: 700, mul: 6 },
];

export type TruckId = 'truck' | 'truck_rod' | 'truck_monster' | 'truck_tractor' | 'truck_ufo';
export interface TruckDef {
  id: TruckId;
  cost: number;
  speed: number;
  pull: number;
  links: number;
  price: number;
  reach: number;
  /** Колеса: [x, z, радіус, велике?]; передні (z > 0) повертають. */
  wheels: [number, number, number, boolean][];
}
const std: TruckDef['wheels'] = [
  [-1.02, 1.65, 0.5, false],
  [1.02, 1.65, 0.5, false],
  [-1.02, -1.55, 0.5, false],
  [1.02, -1.55, 0.5, false],
];
export const TRUCKS: TruckDef[] = [
  { id: 'truck', cost: 0, speed: 1, pull: 1, links: 0, price: 1, reach: 0, wheels: std },
  { id: 'truck_rod', cost: 2500, speed: 1.18, pull: 1, links: 0, price: 1.1, reach: 0, wheels: std },
  {
    id: 'truck_monster', cost: 30000, speed: 1.12, pull: 2.5, links: 3, price: 1.2, reach: 0.5,
    wheels: [[-1.35, 1.65, 0.95, true], [1.35, 1.65, 0.95, true], [-1.35, -1.55, 0.95, true], [1.35, -1.55, 0.95, true]],
  },
  {
    id: 'truck_tractor', cost: 180000, speed: 1.05, pull: 6, links: 8, price: 1.35, reach: 0.5,
    wheels: [[-0.75, 1.75, 0.5, false], [0.75, 1.75, 0.5, false], [-1.15, -1.1, 0.95, true], [1.15, -1.1, 0.95, true]],
  },
  { id: 'truck_ufo', cost: 1500000, speed: 1.35, pull: 12, links: 12, price: 1.6, reach: 2, wheels: [] },
];

/** Етапи робота: скільки кг треба здати на кожен і висота (частка), до якої він виростає. */
export const ROBOT: { kg: number; h: number }[] = [
  { kg: 900, h: 0.1 },
  { kg: 4500, h: 0.24 },
  { kg: 16000, h: 0.4 },
  { kg: 50000, h: 0.55 },
  { kg: 130000, h: 0.69 },
  { kg: 320000, h: 0.84 },
  { kg: 650000, h: 1 },
];
export const robotNeed = (stage: number, n: number) => Math.round(ROBOT[stage].kg * Math.pow(2.2, n));
/** Кожен збудований етап назавжди додає до ціни брухту. */
export const ROBOT_BONUS = 0.1;

export interface Save {
  v: number;
  money: number;
  up: Record<UpId, number>;
  trucks: TruckId[];
  truck: TruckId;
  open: boolean[];
  paid: number[];
  robotN: number;
  stage: number;
  stageKg: number;
  goal: number;
  goalN: number;
  contracts: number;
  best: number;
  earned: number;
  lang: '' | 'uk' | 'en';
  sound: boolean;
  music: boolean;
  seen: number;
}

export function newSave(): Save {
  return {
    v: 1, money: 0,
    up: { rope: 0, engine: 0, magnet: 0, press: 0, nitro: 0, helper: 0 },
    trucks: ['truck'], truck: 'truck',
    open: [true, false, false, false, false], paid: [0, 0, 0, 0, 0],
    robotN: 0, stage: 0, stageKg: 0, goal: 0, goalN: 0, contracts: 0, best: 0, earned: 0,
    lang: '', sound: true, music: true, seen: 0,
  };
}

const nice = (n: number) => {
  const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(n)) - 1));
  return Math.round(n / p) * p;
};
export const upCost = (u: UpDef, lvl: number) => nice(u.base * Math.pow(u.mul, lvl));

export interface Stats {
  maxLinks: number;
  maxSpeed: number;
  accel: number;
  pull: number;
  strength: number;
  reach: number;
  nitroTime: number;
  nitroPow: number;
  price: number;
  sellRate: number;
}

const ropeLinks = (l: number) => 5 + 2 * Math.min(l, 10) + 3 * Math.max(0, l - 10);
const engSpeed = (l: number) => 19 + 0.75 * l;
const pressMul = (l: number) => 1 + 0.2 * l;
const reach = (l: number) => 0.9 + 0.55 * l;
const nitroTime = (l: number) => 1.5 + 0.35 * l;

export function stats(s: Save): Stats {
  const t = TRUCKS.find((d) => d.id === s.truck) ?? TRUCKS[0];
  const e = s.up.engine;
  return {
    maxLinks: ropeLinks(s.up.rope) + t.links,
    maxSpeed: engSpeed(e) * t.speed,
    accel: (24 + e * 1.4) * t.speed,
    pull: 900 * Math.pow(1.48, e) * t.pull,
    strength: 18 + s.up.rope * 0.6,
    reach: reach(s.up.magnet) + t.reach,
    nitroTime: nitroTime(s.up.nitro),
    nitroPow: 1.45 + 0.03 * s.up.nitro,
    price: pressMul(s.up.press) * t.price * (1 + ROBOT_BONUS * (s.stage + s.robotN * ROBOT.length)),
    sellRate: 1 + 0.08 * s.up.press,
  };
}

/** Що дає рівень — для картки в гаражі: «зараз → буде». */
export function upValue(id: UpId, l: number): string {
  switch (id) {
    case 'rope': return String(ropeLinks(l));
    case 'engine': return String(Math.round(engSpeed(l) * 3.6));
    case 'press': return `×${pressMul(l).toFixed(1)}`;
    case 'magnet': return reach(l).toFixed(1);
    case 'nitro': return nitroTime(l).toFixed(1);
    case 'helper': return String(l);
  }
}

export function fmt(n: number): string {
  n = Math.floor(n);
  if (n < 10000) return String(n);
  for (const [v, s] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']] as const)
    if (n >= v) {
      const q = n / v;
      return `${q < 100 ? (Math.floor(q * 10) / 10).toString() : Math.floor(q)}${s}`;
    }
  return String(n);
}
