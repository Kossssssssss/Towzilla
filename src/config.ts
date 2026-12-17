/** Крок фізики: 60 разів на секунду незалежно від FPS. */
export const STEP = 1 / 60;

const q = location.search;
/** Телефон чи планшет без миші. */
export const MOBILE = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
/** ?low — легка графіка, ?hi — повна навіть на телефоні, ?dev — панель налаштувань і FPS. */
export const LOW = /[?&]low\b/.test(q) || (MOBILE && !/[?&]hi\b/.test(q));
export const DEV = /[?&]dev\b/.test(q);

/** Базові відчуття машини й хвоста. Прокачка додається зверху (economy.ts). Крутити: ?dev. */
export interface Tuning {
  turn: number;
  grip: number;
  driftGrip: number;
  tailDamp: number;
  tailSlide: number;
  follow: number;
  gap: number;
  camZoom: number;
}

export const DEFAULTS: Tuning = {
  turn: 4.2,
  grip: 7.5,
  driftGrip: 1.1,
  tailDamp: 0.5,
  tailSlide: 3,
  follow: 0.02,
  gap: 0.6,
  camZoom: 1,
};

export const SLIDERS: { key: keyof Tuning; label: string; min: number; max: number; step: number }[] = [
  { key: 'turn', label: 'Поворот, рад/с', min: 1, max: 7, step: 0.1 },
  { key: 'grip', label: 'Зчеплення шин', min: 2, max: 20, step: 0.5 },
  { key: 'driftGrip', label: 'Зчеплення в дрифті', min: 0.2, max: 6, step: 0.1 },
  { key: 'tailDamp', label: 'Хвіст: тертя вздовж (інерція)', min: 0, max: 4, step: 0.05 },
  { key: 'tailSlide', label: 'Хвіст: тертя вбік (менше = більший занос)', min: 0, max: 12, step: 0.1 },
  { key: 'follow', label: 'Хвіст: іти по сліду (змійка)', min: 0, max: 0.2, step: 0.005 },
  { key: 'gap', label: 'Довжина троса між ланками', min: 0.2, max: 3, step: 0.1 },
  { key: 'camZoom', label: 'Віддалення камери', min: 0.5, max: 2, step: 0.05 },
];
