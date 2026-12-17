// Екран завантаження (розмітка й стилі — в index.html, щоб з'явився ще до скриптів).
// Хвіст буксира — це і є індикатор: що більше завантажено, то більше речей причеплено.
const el = document.getElementById('loader');
const items = el ? [...el.querySelectorAll('.it')] : [];

/** p — частка 0..1. */
export function loadProgress(p: number): void {
  const n = Math.round(p * items.length);
  for (let i = 0; i < n; i++) items[i].classList.add('on');
}

/** Гра готова: буксир зривається з місця, екран тане. Торкатись гри можна одразу. */
export function loadDone(): void {
  if (!el) return;
  loadProgress(1);
  el.classList.add('go');
  setTimeout(() => el.remove(), 1200);
}
