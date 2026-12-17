const down = new Set<string>();
const pressed = new Set<string>();
const NO_SCROLL = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const firstInput: (() => void)[] = [];

function first(): void {
  for (const f of firstInput.splice(0)) f();
}

addEventListener('keydown', (e) => {
  if (NO_SCROLL.has(e.code)) e.preventDefault();
  if (!e.repeat) pressed.add(e.code);
  down.add(e.code);
  first();
});
addEventListener('keyup', (e) => down.delete(e.code));
addEventListener('pointerdown', first);
addEventListener('blur', () => down.clear());

export const key = (c: string) => down.has(c);
/** Натиснуто в цьому кадрі (один раз, без автоповтору). */
export const tap = (c: string) => pressed.has(c);
export const endFrame = () => pressed.clear();
/** Звук у браузері можна ввімкнути лише після першої дії гравця. */
export const onFirstInput = (f: () => void) => firstInput.push(f);
/** Віртуальні клавіші для сенсорних кнопок. */
export function hold(c: string, on: boolean): void {
  if (on) {
    if (!down.has(c)) pressed.add(c);
    down.add(c);
  } else down.delete(c);
}
export const press = (c: string) => pressed.add(c);
