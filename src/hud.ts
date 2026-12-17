// Інтерфейс: гроші, робот, завдання, хвіст, стрілка до цілі, гараж, налаштування. Звичайний DOM поверх гри.
import { DEV, SLIDERS } from './config';
import { ROBOT, TRUCKS, UPGRADES, fmt, upCost, upValue, type TruckDef, type TruckId, type UpId } from './economy';
import { lang, setLang, t, type Key } from './i18n';
import type { Game } from './main';

const $ = (id: string) => document.getElementById(id)!;

const svg = (body: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const ICON: Record<string, string> = {
  rope: svg('<rect x="2" y="9" width="11" height="7" rx="3.5" transform="rotate(-35 7 12)"/><rect x="11" y="8" width="11" height="7" rx="3.5" transform="rotate(-35 17 12)"/>'),
  engine: svg('<path d="M4 17a9 9 0 1 1 16 0"/><path d="M12 14l4-5"/><circle cx="12" cy="14.5" r="1.6" fill="currentColor"/>'),
  magnet: svg('<path d="M5 4v8a7 7 0 0 0 14 0V4h-4.5v8a2.5 2.5 0 0 1-5 0V4z"/><path d="M5 8h4.5M14.5 8H19"/>'),
  press: svg('<path d="M4 3h16v5H4zM12 8v3"/><rect x="7" y="11" width="10" height="4" fill="currentColor"/><path d="M3 20h18"/>'),
  nitro: svg('<path d="M13 2c1 4-4 6-4 10a3 3 0 0 0 6 .5c.5-1 .2-2 0-3 3 1.500 4 4 4 6a7 7 0 0 1-14 0C5 9 11 8 13 2z" fill="currentColor"/>'),
  helper: svg('<path d="M2 16V9h8v7M10 11h5l3 3h3v2"/><circle cx="6" cy="17.500" r="2"/><circle cx="17" cy="17.500" r="2"/><path d="M4 9l-2-5"/>'),
  robot: svg('<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4"/><circle cx="12" cy="3" r="1" fill="currentColor"/><circle cx="9" cy="13" r="1.4" fill="currentColor"/><circle cx="15" cy="13" r="1.4" fill="currentColor"/><path d="M9 17h6"/>'),
  wrench: svg('<path d="M14.500 6.500a4.500 4.500 0 0 0-6 5.700L3 17.700 6.300 21l5.500-5.500a4.500 4.500 0 0 0 5.700-6L14.500 12.500l-3-3z" fill="currentColor"/>'),
  gear: svg('<circle cx="12" cy="12" r="3.200"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M18.700 5.300l-2.100 2.100M7.400 16.600l-2.100 2.100"/>'),
  drift: svg('<path d="M4 20c9 0 5-12 14-13"/><path d="M14 3l5 4-4 5"/>'),
  ad: svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>'),
};

export class Hud {
  /** Відкрите вікно: гра під ним не зупиняється лише в гаражі. */
  modal: '' | 'garage' | 'settings' | 'offline' = '';
  private tab: 'up' | 'trucks' = 'up';
  private toastT = 0;
  private saleT = 0;
  private lastHint: string | null = '';
  private shown = -1;
  private garageKey = '';
  private goalKey = '';
  private goalFlash = 0;
  private resetArm = false;

  constructor(
    private g: Game,
    private thumbs: Record<string, string>,
  ) {
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div id="hud">
        <div id="left">
          <div class="pill" id="money"><i class="coin"></i><b>0</b></div>
          <div class="pill" id="robo">${ICON.robot}<div class="bar"><i></i></div><b></b></div>
        </div>
        <div id="goal"><img alt=""><div class="gt"><div class="txt"></div><div class="bar"><i></i><span></span></div></div><div class="rw"></div></div>
        <div id="right">
          <button class="ib" id="bGarage">${ICON.wrench}<em></em></button>
          <button class="ib" id="bGear">${ICON.gear}</button>
        </div>
        <div id="tail"><div class="th"><span></span><b></b></div><div class="bar"><i></i></div></div>
        <div id="combo"><b></b><span></span><div class="bar"><i></i></div></div>
        <div id="ptr"><div class="ar"></div><span></span></div>
        <button id="tbDrift" class="tb">${ICON.drift}<span></span></button>
        <button id="tbNitro" class="tb"><svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="45"/><circle cx="50" cy="50" r="45" class="v"/></svg>${ICON.nitro}<span></span></button>
      </div>
      <div id="toast"></div>
      <div id="hint"></div>
      <div id="sale"><div class="s1"></div><div class="s2"></div><div class="s3"></div><button class="btn green" id="bX2">${ICON.ad}<span></span></button></div>
      <div id="title"></div>
      <div id="modal"><div id="box"></div></div>`,
    );
    const on = (id: string, f: () => void) =>
      $(id).addEventListener('click', (e) => {
        f();
        (e.currentTarget as HTMLElement).blur();
      });
    on('bGarage', () => (this.modal === 'garage' ? this.close() : this.openGarage()));
    on('bGear', () => (this.modal === 'settings' ? this.close() : this.open('settings')));
    on('bX2', () => {
      $('bX2').style.display = 'none';
      this.g.doubleSale();
    });
    $('modal').addEventListener('click', (e) => {
      if (e.target === $('modal')) this.close();
    });
    $('box').addEventListener('click', (e) => this.click(e));
    this.texts();
    if (DEV) this.dev();
  }

  /** Написи, які залежать від мови. */
  private texts(): void {
    $('tbDrift').querySelector('span')!.textContent = t('drift');
    $('tbNitro').querySelector('span')!.textContent = t('boost');
    $('tail').querySelector('span')!.textContent = t('tail');
    $('title').textContent = t('title');
    $('bX2').querySelector('span')!.textContent = t('x2');
    this.goalKey = '';
  }

  hideTitle(): void {
    $('title').classList.add('off');
  }

  // ------------------------------------------------------------ вікна
  private open(m: Hud['modal']): void {
    this.modal = m;
    this.resetArm = false;
    this.garageKey = '';
    $('modal').className = `open ${m}`;
    this.g.touch.release();
    this.draw();
  }
  openGarage(): void {
    this.open('garage');
  }
  close(): void {
    if (!this.modal) return;
    const was = this.modal;
    this.modal = '';
    $('modal').className = '';
    this.g.onModalClosed(was);
  }
  offline(money: number): void {
    this.open('offline');
    $('box').innerHTML = `<div class="off"><img src="${this.thumbs.truck_helper}" alt=""><p>${t('offline')}</p><div class="big">+$${fmt(money)}</div><button class="btn green" data-a="close">${t('take')}</button></div>`;
  }

  private draw(): void {
    if (this.modal === 'garage') this.drawGarage();
    else if (this.modal === 'settings') this.drawSettings();
  }

  private head(title: string): string {
    return `<div class="mh"><h2>${title}</h2><div class="pill"><i class="coin"></i><b>${fmt(this.g.save.money)}</b></div><button class="x" data-a="close" aria-label="×">✕</button></div>`;
  }

  private drawGarage(): void {
    const s = this.g.save;
    const key = JSON.stringify([s.up, s.trucks, s.truck, this.tab, lang, UPGRADES.map((u) => s.money >= upCost(u, s.up[u.id])), TRUCKS.map((q) => s.money >= q.cost)]);
    const m = $('box').querySelector('.mh .pill b');
    if (m) m.textContent = fmt(s.money);
    if (key === this.garageKey) return;
    this.garageKey = key;
    const tabs = `<div class="tabs"><button data-a="tab" data-v="up" class="${this.tab === 'up' ? 'on' : ''}">${t('tab_up')}</button><button data-a="tab" data-v="trucks" class="${this.tab === 'trucks' ? 'on' : ''}">${t('tab_trucks')}</button></div>`;
    let cards = '';
    if (this.tab === 'up')
      for (const u of UPGRADES) {
        const l = s.up[u.id];
        const max = l >= u.max;
        const cost = upCost(u, l);
        const can = !max && s.money >= cost;
        cards += `<div class="card u-${u.id} ${can ? 'can' : ''}"><div class="ci">${ICON[u.id]}<em>${l}</em></div><div class="cn">${t(u.id)}</div>
          <div class="cv"><b>${upValue(u.id, l)}</b>${max ? '' : `<i>➜</i><b class="nx">${upValue(u.id, l + 1)}</b>`}</div><div class="cd">${t(`${u.id}_d` as Key)}</div>
          <button class="btn ${can ? 'green' : 'grey'}" data-a="up" data-v="${u.id}">${max ? t('max') : `$${fmt(cost)}`}</button></div>`;
      }
    else
      for (const d of TRUCKS) {
        const own = s.trucks.includes(d.id);
        const cur = s.truck === d.id;
        const can = own || s.money >= d.cost;
        cards += `<div class="card truck ${cur ? 'cur' : can ? 'can' : ''}"><img src="${this.thumbs[d.id]}" alt=""><div class="cn">${t(d.id)}</div><div class="cd">${perks(d)}</div>
          <button class="btn ${cur ? 'blue' : can ? 'green' : 'grey'}" data-a="truck" data-v="${d.id}">${cur ? t('chosen') : own ? t('choose') : `$${fmt(d.cost)}`}</button></div>`;
      }
    $('box').innerHTML = `${this.head(t('garage'))}${tabs}<div class="cards ${this.tab}">${cards}</div>`;
  }

  private drawSettings(): void {
    const s = this.g.save;
    const row = (a: string, label: string, on: boolean) => `<button class="row" data-a="${a}"><span>${label}</span><i class="sw ${on ? 'on' : ''}"></i></button>`;
    $('box').innerHTML = `${this.head(t('settings'))}<div class="rows">${row('sound', t('sound'), s.sound)}${row('music', t('music'), s.music)}
      <button class="row" data-a="lang"><span>${t('lang')}</span><b>${lang === 'uk' ? 'Українська' : 'English'}</b></button>
      <button class="row red" data-a="reset"><span>${this.resetArm ? t('reset2') : t('reset')}</span></button></div>
      <button class="btn green wide" data-a="close">${t('close')}</button>`;
  }

  private click(e: MouseEvent): void {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]');
    if (!b) return;
    const v = b.dataset.v ?? '';
    const s = this.g.save;
    switch (b.dataset.a) {
      case 'close':
        return this.close();
      case 'tab':
        this.tab = v as 'up' | 'trucks';
        break;
      case 'up':
        this.g.buyUpgrade(v as UpId);
        break;
      case 'truck':
        this.g.buyTruck(v as TruckId);
        break;
      case 'sound':
        s.sound = !s.sound;
        this.g.sfx.set(s.sound, s.music);
        break;
      case 'music':
        s.music = !s.music;
        this.g.sfx.set(s.sound, s.music);
        break;
      case 'lang':
        s.lang = lang === 'uk' ? 'en' : 'uk';
        setLang(s.lang);
        this.texts();
        this.g.world.refreshSigns(s.paid);
        break;
      case 'reset':
        if (this.resetArm) return this.g.resetAll();
        this.resetArm = true;
        break;
    }
    this.draw();
  }

  /** Клавіші 1–6 купують прокачку, коли гараж відкритий. */
  digit(n: number): void {
    if (this.modal === 'garage' && this.tab === 'up' && UPGRADES[n - 1]) this.g.buyUpgrade(UPGRADES[n - 1].id);
    this.draw();
  }

  // ------------------------------------------------------------ щокадру
  update(dt: number): void {
    const g = this.g;
    const s = g.save;
    // гроші набігають лічильником
    if (this.shown < 0) this.shown = s.money;
    const d = s.money - this.shown;
    this.shown = Math.abs(d) < 1 ? s.money : this.shown + d * Math.min(1, 9 * dt);
    const el = $('money');
    const txt = fmt(Math.round(this.shown));
    const b = el.querySelector('b')!;
    if (b.textContent !== txt) b.textContent = txt;
    el.classList.toggle('up', d > 1);

    if (this.toastT > 0 && (this.toastT -= dt) <= 0) $('toast').classList.remove('show');
    if (this.saleT > 0 && (this.saleT -= dt) <= 0) $('sale').classList.remove('show');

    const nit = $('tbNitro');
    nit.style.setProperty('--n', String(g.car.nitro));
    nit.classList.toggle('on', g.car.boosting);
    nit.classList.toggle('low', g.car.nitro < 0.15);
    if (this.goalFlash > 0 && (this.goalFlash -= dt) <= 0) $('goal').classList.remove('done');
  }

  /** 10 разів на секунду: усе, що не мусить бути плавним. */
  slow(): void {
    const g = this.g;
    const s = g.save;
    const max = g.st.maxLinks;
    const n = g.tail.links.length;
    const tail = $('tail');
    tail.classList.toggle('show', n > 0);
    tail.classList.toggle('full', n >= max);
    tail.querySelector('b')!.textContent = `${n}/${max} · $${fmt(g.tail.value * g.st.price)}`;
    (tail.querySelector('.bar i') as HTMLElement).style.width = `${(n / max) * 100}%`;

    const need = g.robotNeed();
    $('robo').querySelector('b')!.textContent = `${s.stage + 1}/${ROBOT.length}`;
    ($('robo').querySelector('.bar i') as HTMLElement).style.width = `${Math.min(100, (s.stageKg / need) * 100)}%`;

    const c = $('combo');
    c.classList.toggle('show', g.combo >= 4);
    if (g.combo >= 4) {
      c.querySelector('b')!.textContent = `${g.combo}`;
      c.querySelector('span')!.textContent = `${t('combo')}${g.comboMul > 1 ? ` ×${g.comboMul}` : ''}`;
      (c.querySelector('.bar i') as HTMLElement).style.width = `${g.comboT * 100}%`;
    }
    $('bGarage').classList.toggle('can', g.canUpgrade());

    const v = g.goals.view();
    const key = `${v.text}|${v.label}|${v.reward}`;
    if (key !== this.goalKey) {
      this.goalKey = key;
      const q = $('goal');
      const img = q.querySelector('img')!;
      img.style.display = v.icon ? '' : 'none';
      if (v.icon) img.src = this.thumbs[v.icon];
      q.querySelector('.txt')!.textContent = v.text;
      q.querySelector('.bar span')!.textContent = v.label;
      (q.querySelector('.bar i') as HTMLElement).style.width = `${Math.min(100, (v.done / v.need) * 100)}%`;
      const r = q.querySelector('.rw') as HTMLElement;
      r.textContent = v.reward ? `+$${fmt(v.reward)}` : '';
    }
    if (this.modal === 'garage') this.drawGarage();
  }

  goalDone(): void {
    $('goal').classList.add('done');
    this.goalFlash = 0.9;
  }

  /** Стрілка на краю екрана до цілі (x, y — пікселі; null — сховати). */
  pointer(p: { x: number; y: number; a: number; text: string } | null): void {
    const el = $('ptr');
    el.classList.toggle('show', !!p);
    if (!p) return;
    el.style.transform = `translate(${p.x}px, ${p.y}px)`;
    (el.firstElementChild as HTMLElement).style.transform = `rotate(${p.a}rad)`;
    el.lastElementChild!.textContent = p.text;
  }

  sale(count: number, total: number, bonus: number, ad: boolean): void {
    const el = $('sale');
    el.querySelector('.s1')!.textContent = `${t('sold')} ×${count}`;
    el.querySelector('.s2')!.textContent = `+$${fmt(total)}`;
    el.querySelector('.s3')!.textContent = bonus > 0.02 ? `${t('bonus')} +${Math.round(bonus * 100)}%` : '';
    $('bX2').style.display = ad ? '' : 'none';
    el.classList.add('show');
    this.saleT = ad ? 6 : 2.6;
  }
  hideSale(): void {
    this.saleT = 0.01;
  }

  toast(msg: string, color = '#e5533d', time = 1.7): void {
    const el = $('toast');
    el.textContent = msg;
    el.style.setProperty('--c', color);
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    this.toastT = time;
  }

  hint(msg: string | null, finger = false): void {
    if (msg === this.lastHint) return;
    this.lastHint = msg;
    const el = $('hint');
    if (msg) el.innerHTML = `${finger ? '<i class="finger"></i>' : ''}<span>${msg}</span>`;
    el.classList.toggle('show', !!msg);
  }

  // ------------------------------------------------------------ ?dev
  private dev(): void {
    const g = this.g;
    document.body.insertAdjacentHTML('beforeend', `<div id="dev"><div id="fps"></div><details><summary>dev</summary>${SLIDERS.map((s) => `<label>${s.label}: <b>${g.t[s.key]}</b><input type="range" data-k="${s.key}" min="${s.min}" max="${s.max}" step="${s.step}" value="${g.t[s.key]}"></label>`).join('')}<button>+$10000</button></details></div>`);
    $('dev').addEventListener('input', (e) => {
      const i = e.target as HTMLInputElement;
      g.t[i.dataset.k as keyof typeof g.t] = parseFloat(i.value);
      i.parentElement!.querySelector('b')!.textContent = i.value;
    });
    $('dev').querySelector('button')!.addEventListener('click', () => (g.save.money += 10000));
  }
  fps(s: string): void {
    if (DEV) $('fps').textContent = s;
  }
}

function perks(d: TruckDef): string {
  const p: string[] = [];
  if (d.speed > 1) p.push(`+${Math.round((d.speed - 1) * 100)}% ${t('p_speed')}`);
  if (d.pull > 1) p.push(`×${d.pull} ${t('p_pull')}`);
  if (d.links) p.push(`+${d.links} ${t('p_links')}`);
  if (d.price > 1) p.push(`+${Math.round((d.price - 1) * 100)}% ${t('p_price')}`);
  return p.slice(0, 4).join('<br>');
}
