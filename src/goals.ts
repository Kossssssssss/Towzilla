// Завдання: завжди є одна зрозуміла ціль із прогресом і стрілкою. Спершу навчальний ланцюжок, далі — нескінченні контракти.
import { D, DISTRICTS, TRUCKS, fmt, type Save } from './economy';
import { t, type Key } from './i18n';
import { KINDS } from './items';
import { YARD } from './layout';
import type { Game } from './main';

export type GoalEvent = 'hook' | 'sell' | 'buy' | 'smash' | 'chain' | 'open' | 'rival' | 'drift' | 'truck';

interface Goal {
  ev: GoalEvent;
  n: number;
  text: Key;
  arg?: string;
  reward: number;
}

const CHAIN: Goal[] = [
  { ev: 'hook', n: 4, text: 'g_hook', reward: 0 },
  { ev: 'sell', n: 4, text: 'g_sell', reward: 10 },
  { ev: 'buy', n: 1, text: 'g_buy', reward: 15 },
  { ev: 'smash', n: 20, text: 'g_smash', reward: 40 },
  { ev: 'rival', n: 1, text: 'g_rival', reward: 80 },
  { ev: 'chain', n: 9, text: 'g_chain', reward: 120 },
  { ev: 'open', n: 1, text: 'g_open', arg: 'city', reward: 300 },
  { ev: 'sell', n: 6, text: 'g_kind', arg: 'kiosk', reward: 500 },
  { ev: 'truck', n: 2, text: 'g_truck', reward: 500 },
  { ev: 'chain', n: 15, text: 'g_chain', reward: 1200 },
  { ev: 'open', n: 2, text: 'g_open', arg: 'port', reward: 2500 },
  { ev: 'sell', n: 4, text: 'g_kind', arg: 'duck', reward: 4000 },
  { ev: 'chain', n: 22, text: 'g_chain', reward: 6000 },
  { ev: 'open', n: 3, text: 'g_open', arg: 'winter', reward: 12000 },
  { ev: 'sell', n: 8, text: 'g_kind', arg: 'snowman', reward: 15000 },
  { ev: 'truck', n: 3, text: 'g_truck', reward: 20000 },
  { ev: 'chain', n: 30, text: 'g_chain', reward: 30000 },
  { ev: 'open', n: 4, text: 'g_open', arg: 'desert', reward: 60000 },
  { ev: 'sell', n: 3, text: 'g_kind', arg: 'ufo', reward: 120000 },
];

/** Множник нагород за контракти й монет за хаос: за найдорожчим відкритим районом. */
export const TIER = [1, 4, 18, 60, 320];
export const tier = (s: Save) => TIER[s.open.lastIndexOf(true)];

export interface GoalView {
  text: string;
  icon: string | null;
  done: number;
  need: number;
  label: string;
  reward: number;
}

export class Goals {
  private contract: Goal | null = null;

  constructor(private g: Game) {}

  get cur(): Goal {
    const s = this.g.save;
    if (s.goal < CHAIN.length) return CHAIN[s.goal];
    return (this.contract ??= this.roll(s));
  }

  private roll(s: Save): Goal {
    const k = tier(s) * (1 + Math.min(2, s.contracts * 0.05));
    const top = s.open.lastIndexOf(true);
    const ids = KINDS.filter((q) => s.open[q.d] && q.d >= top - 1 && q.id !== 'cow');
    const kind = ids[Math.floor(Math.random() * ids.length)];
    const max = this.g.st.maxLinks;
    const all: Goal[] = [
      { ev: 'smash', n: 60, text: 'g_smash', reward: 100 * k },
      { ev: 'sell', n: 8, text: 'g_kind', arg: kind.id, reward: kind.price * 8 },
      { ev: 'chain', n: Math.max(8, Math.floor(max * 0.9)), text: 'g_chain', reward: 160 * k },
      { ev: 'rival', n: 2, text: 'g_rival', reward: 150 * k },
      { ev: 'drift', n: 300, text: 'g_drift', reward: 100 * k },
    ];
    return all[(s.contracts + Math.floor(Math.random() * 2)) % all.length];
  }

  /** Подія гри. Для chain n — довжина хвоста, для open/truck — досягнуте значення. */
  on(ev: GoalEvent, n: number, arg?: string): void {
    const s = this.g.save;
    const c = this.cur;
    if (c.ev !== ev || (c.arg && arg !== c.arg && ev === 'sell')) return;
    if (ev === 'chain' || ev === 'truck') s.goalN = Math.max(s.goalN, n);
    else if (ev === 'open') s.goalN = s.open[c.n] ? c.n : 0;
    else s.goalN += n;
    this.check();
  }

  /** Перевірити виконання (і те, що вже було зроблено наперед). */
  check(): void {
    const s = this.g.save;
    for (let guard = 0; guard < 20; guard++) {
      const c = this.cur;
      if (c.ev === 'open') s.goalN = s.open[c.n] ? c.n : 0;
      if (c.ev === 'truck') s.goalN = s.trucks.length;
      if (c.ev === 'buy') s.goalN = Object.values(s.up).reduce((a, b) => a + b, 0);
      if (s.goalN < c.n) return;
      s.goalN = 0;
      if (s.goal < CHAIN.length) s.goal++;
      else {
        s.contracts++;
        this.contract = null;
      }
      this.g.onGoal(Math.round(c.reward));
    }
  }

  view(): GoalView {
    const s = this.g.save;
    const c = this.cur;
    let text = t(c.text);
    let done = Math.min(s.goalN, c.n);
    let need = c.n;
    let label = `${Math.floor(done)}/${need}`;
    let icon: string | null = null;
    if (c.ev === 'open') {
      const def = DISTRICTS[c.n];
      text += ` ${t(def.id)}`;
      need = def.cost;
      done = Math.min(need, s.money + s.paid[c.n]);
      label = `$${fmt(done)} / ${fmt(need)}`;
    } else if (c.ev === 'truck') {
      const def = TRUCKS[c.n - 1];
      need = def.cost;
      done = Math.min(need, s.money);
      label = `$${fmt(done)} / ${fmt(need)}`;
      icon = def.id;
    } else if (c.arg) {
      text += ` ${t(c.arg as Key)}`;
      icon = c.arg;
    }
    return { text, icon, done, need, label, reward: Math.round(c.reward) };
  }

  /** Куди вести гравця стрілкою. */
  target(): { x: number; z: number } | null {
    const g = this.g;
    const c = this.cur;
    const { x, z } = g.car;
    const links = g.tail.links.length;
    const yard = { x: 0, z: 8 };
    if (links >= g.st.maxLinks) return yard;
    const item = (ok?: (id: string) => boolean) => {
      const it = g.items.nearest(x, z, 400, (i) => g.save.open[i.z < -79 ? D.City : i.x < -79 ? D.Port : i.x > 79 ? D.Winter : i.z > 79 ? D.Desert : D.Suburb] && (!ok || ok(KINDS[i.kind].id)));
      return it ? { x: it.x, z: it.z } : null;
    };
    switch (c.ev) {
      case 'hook':
        return item();
      case 'sell':
        if (!c.arg) return links ? yard : item();
        if (links && g.tail.links.filter((l) => KINDS[l.kind].id === c.arg).length >= c.n - g.save.goalN) return yard;
        return item((id) => id === c.arg);
      case 'buy':
        return g.canUpgrade() ? YARD.pad : links > 2 ? yard : item();
      case 'chain':
        return links >= c.n ? yard : null;
      case 'open': {
        const gate = g.world.gates.find((q) => q.d === c.n)!;
        if (g.save.money + g.save.paid[c.n] >= DISTRICTS[c.n].cost) return { x: gate.px, z: gate.pz };
        return null;
      }
      case 'truck':
        return g.save.money >= TRUCKS[c.n - 1].cost ? YARD.pad : null;
      case 'rival':
        return g.traffic.nearestRival(x, z);
      default:
        return null;
    }
  }
}
