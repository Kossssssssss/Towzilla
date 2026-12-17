// Життя на дорогах: машини в потоці (можна зачепити на ходу), фіолетовий суперник із хвостом
// (протарань — і все розсиплеться) та зелені помічники, які самі возять речі на звалище.
import * as THREE from 'three';
import { model } from './assets';
import { D } from './economy';
import { GOLD, IS, KINDS, kindIndex, type Item } from './items';
import { N, districtAt, groundY, roadC } from './layout';
import type { Game } from './main';
import { lerp, wrapAngle } from './util';

const FLOW: { n: number; kinds: string[]; v: number }[] = [
  { n: 3, kinds: ['car', 'mower', 'car'], v: 7 },
  { n: 10, kinds: ['car', 'car', 'taxi', 'car', 'bus'], v: 9 },
  { n: 4, kinds: ['icevan', 'boat', 'icevan'], v: 8 },
  { n: 5, kinds: ['snowmobile', 'snowcat', 'snowmobile'], v: 9 },
  { n: 4, kinds: ['tank', 'rocket', 'tank'], v: 8 },
];
/** Що збирають суперник і помічники, залежно від району. */
const LOOT = [
  ['cart', 'bike', 'doghouse', 'bath', 'sofa', 'mower'],
  ['car', 'taxi', 'hotdog', 'kiosk', 'potty'],
  ['jetski', 'boat', 'icevan', 'duck'],
  ['sled', 'snowman', 'snowmobile', 'igloo'],
  ['tank', 'jet', 'rocket', 'cow'],
];
/** Вузол дороги біля входу на звалище. */
const HOME: [number, number] = [3, 4];
const STEP_TRAIL = 0.5;

/** Водій, що їде мережею доріг правою смугою. */
class Driver {
  x = 0;
  z = 0;
  h = 0;
  v = 0;
  lx = 0;
  lz = 0;
  lh = 0;
  a = 0;
  b = 0;
  private pa = 0;
  private pb = 0;
  private tx = 0;
  private tz = 0;

  place(a: number, b: number, open: boolean[]): void {
    this.a = this.pa = a;
    this.b = this.pb = b;
    this.x = this.lx = roadC(a);
    this.z = this.lz = roadC(b);
    this.pick(open);
    this.h = this.lh = Math.atan2(this.tx - this.x, this.tz - this.z);
  }

  /** Наступний вузол: навмання або ближче до цілі; назад — лише з глухого кута. */
  pick(open: boolean[], goal?: [number, number]): void {
    const opts: [number, number, number][] = [];
    for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = this.a + da;
      const b = this.b + db;
      if (a < 0 || b < 0 || a > N || b > N) continue;
      const mid = districtAt((roadC(this.a) + roadC(a)) / 2, (roadC(this.b) + roadC(b)) / 2);
      if (!open[mid] || !open[districtAt(roadC(a), roadC(b))]) continue;
      const back = a === this.pa && b === this.pb;
      const w = goal ? Math.abs(a - goal[0]) + Math.abs(b - goal[1]) + (back ? 0.5 : 0) : Math.random() + (back ? 9 : 0);
      opts.push([a, b, w]);
    }
    if (!opts.length) return;
    opts.sort((p, q) => p[2] - q[2]);
    const [a, b] = opts[0];
    this.pa = this.a;
    this.pb = this.b;
    this.a = a;
    this.b = b;
    const ux = Math.sign(a - this.pa);
    const uz = Math.sign(b - this.pb);
    // права смуга: праворуч від (ux, uz) — це (−uz, ux)
    this.tx = roadC(a) - uz * 3.2 - ux * 5;
    this.tz = roadC(b) + ux * 3.2 - uz * 5;
  }

  /** true — доїхав до вузла. */
  drive(dt: number, speed: number): boolean {
    this.lx = this.x;
    this.lz = this.z;
    this.lh = this.h;
    const dx = this.tx - this.x;
    const dz = this.tz - this.z;
    const diff = wrapAngle(Math.atan2(dx, dz) - this.h);
    const want = speed * (Math.abs(diff) > 0.5 ? 0.6 : 1);
    this.v += (want - this.v) * Math.min(1, 3 * dt);
    this.h = wrapAngle(this.h + Math.max(-2.6, Math.min(2.6, diff * 5)) * dt);
    this.x += Math.sin(this.h) * this.v * dt;
    this.z += Math.cos(this.h) * this.v * dt;
    return dx * dx + dz * dz < 9;
  }
}

interface Flow {
  d: number;
  drv: Driver;
  it: Item | null;
  wait: number;
}

/** Буксир-бот зі своїм хвостом, який іде точно по сліду. */
class Bot {
  drv = new Driver();
  links: Item[] = [];
  mesh: THREE.Mesh;
  hops = 0;
  grow = 2;
  stun = 0;
  scared = 0;
  spin = 0;
  private trail: number[] = [];

  constructor(
    readonly rival: boolean,
    scene: THREE.Scene,
    mat: THREE.Material,
  ) {
    this.mesh = new THREE.Mesh(model(rival ? 'truck_rival' : 'truck_helper'), mat);
    this.mesh.castShadow = true;
    for (const [x, z] of [[-1.02, 1.65], [1.02, 1.65], [-1.02, -1.55], [1.02, -1.55]]) {
      const w = new THREE.Mesh(model('wheel'), mat);
      w.position.set(x, 0.5, z);
      this.mesh.add(w);
    }
    scene.add(this.mesh);
  }

  follow(): void {
    const t = this.trail;
    const n = t.length;
    if (!n || Math.hypot(this.drv.x - t[n - 2], this.drv.z - t[n - 1]) > STEP_TRAIL) t.push(this.drv.x, this.drv.z);
    if (t.length > 400) t.splice(0, 100);
    let D = 2.9;
    for (const it of this.links) {
      const k = KINDS[it.kind];
      D += k.half + 0.5;
      let i = t.length - 2 - Math.floor(D / STEP_TRAIL) * 2;
      if (i < 2) i = 2;
      if (i + 1 < t.length) {
        const f = (D / STEP_TRAIL) % 1;
        const nx = lerp(t[i], t[i - 2], f);
        const nz = lerp(t[i + 1], t[i - 1], f);
        it.yaw = Math.atan2(t[i] - t[i - 2], t[i + 1] - t[i - 1]);
        it.x += (nx - it.x) * 0.3;
        it.z += (nz - it.z) * 0.3;
        it.px = it.x;
        it.pz = it.z;
      }
      D += k.half;
    }
  }
}

export class Traffic {
  rivals: Bot[] = [];
  helpers: Bot[] = [];
  private flows: Flow[] = [];

  constructor(
    private scene: THREE.Scene,
    private mat: THREE.Material,
  ) {
    FLOW.forEach((f, d) => {
      for (let i = 0; i < f.n; i++) this.flows.push({ d, drv: new Driver(), it: null, wait: i * 0.15 });
    });
  }

  /** Випадковий вузол у відкритому районі, якого зараз не видно. */
  private hidden(g: Game, d: number): [number, number] | null {
    for (let k = 0; k < 14; k++) {
      const a = Math.floor(Math.random() * (N + 1));
      const b = Math.floor(Math.random() * (N + 1));
      if (districtAt(roadC(a), roadC(b)) === d && !g.seen(roadC(a), roadC(b), 8)) return [a, b];
    }
    return null;
  }

  update(dt: number, g: Game): void {
    const open = g.world.open;
    const car = g.car;
    const fast = Math.hypot(car.vx, car.vz);

    // ---------------- потік
    for (const f of this.flows) {
      if (!open[f.d]) continue;
      const it = f.it;
      if (!it || it.state !== IS.Drive) {
        f.it = null;
        f.wait -= dt;
        if (f.wait > 0) continue;
        f.wait = 3 + Math.random() * 4;
        const at = this.hidden(g, f.d);
        if (!at) continue;
        const ks = FLOW[f.d].kinds;
        f.drv.place(at[0], at[1], open);
        f.it = g.items.spawn(kindIndex(ks[Math.floor(Math.random() * ks.length)]), f.drv.x, f.drv.z, f.drv.h, IS.Drive);
        if (f.it && Math.random() < 0.04) f.it.gold = true;
        continue;
      }
      // поруч гравець — пригальмовує, щоб його можна було зачепити
      const near = Math.hypot(car.x - it.x, car.z - it.z) < 9;
      if (f.drv.drive(dt, FLOW[f.d].v * (near ? 0.35 : 1))) f.drv.pick(open);
      it.x = it.px = f.drv.x;
      it.z = it.pz = f.drv.z;
      it.yaw = f.drv.h;
      const k = KINDS[it.kind];
      for (const l of g.tail.links) {
        const r = k.r + KINDS[l.kind].r;
        const dx = it.x - l.x;
        const dz = it.z - l.z;
        if (dx * dx + dz * dz > r * r) continue;
        // хвіст збив машину з дороги
        it.state = IS.Free;
        const d = Math.hypot(dx, dz) || 1;
        it.px = it.x - (dx / d) * 9 * dt;
        it.pz = it.z - (dz / d) * 9 * dt;
        it.yawV = (Math.random() - 0.5) * 8;
        g.onCrash(it.x, it.z, k.color);
        break;
      }
    }

    // ---------------- суперник
    const wantR = g.save.goal >= 4 || g.save.contracts ? (open[D.City] ? 2 : 1) : 0;
    if (this.rivals.length < wantR) this.add(g, this.rivals, true);
    for (const b of this.rivals) {
      b.grow -= dt;
      if (b.stun > 0) {
        b.stun -= dt;
        b.spin += dt * 12;
        b.drv.v = 0;
        continue;
      }
      b.spin = 0;
      b.scared -= dt;
      if (b.drv.drive(dt, b.scared > 0 ? 15 : 9.5)) b.drv.pick(open);
      if (b.grow <= 0 && b.links.length < 6) this.grow(g, b, 4.5);
      b.follow();
      if (b.links.length >= 2 && this.rammed(g, b, fast)) this.loot(g, b);
    }

    // ---------------- помічники
    if (this.helpers.length < g.save.up.helper) this.add(g, this.helpers, false);
    for (const b of this.helpers) {
      b.grow -= dt;
      const home = b.links.length >= 5;
      if (b.drv.drive(dt, 12)) {
        if (home && b.drv.a === HOME[0] && b.drv.b === HOME[1]) {
          for (const it of b.links) g.yard.launch(it, Math.max(1, Math.round(KINDS[it.kind].price * g.st.price * 0.5)), false);
          b.links = [];
          b.grow = 2;
        }
        b.drv.pick(open, home ? HOME : undefined);
      }
      if (b.grow <= 0 && b.links.length < 5) this.grow(g, b, 3.2);
      b.follow();
    }
  }

  /** Скільки помічники заробляють за секунду (для офлайн-доходу). */
  income(g: Game): number {
    const ds = g.world.open.map((o, i) => (o ? i : -1)).filter((i) => i >= 0);
    const avg = ds.reduce((s, d) => s + LOOT[d].reduce((q, id) => q + KINDS[kindIndex(id)].price, 0) / LOOT[d].length, 0) / ds.length;
    return (g.save.up.helper * 5 * avg * g.st.price * 0.5) / 40;
  }

  private add(g: Game, list: Bot[], rival: boolean): void {
    const at = this.hidden(g, D.Suburb);
    if (!at) return;
    const b = new Bot(rival, this.scene, this.mat);
    b.drv.place(at[0], at[1], g.world.open);
    list.push(b);
  }

  /** Бот «підчепив» ще одну річ із району, де їде. */
  private grow(g: Game, b: Bot, every: number): void {
    b.grow = every;
    const ids = LOOT[districtAt(b.drv.x, b.drv.z)];
    const last = b.links[b.links.length - 1];
    const x = last ? last.x : b.drv.x - Math.sin(b.drv.h) * 3;
    const z = last ? last.z : b.drv.z - Math.cos(b.drv.h) * 3;
    const it = g.items.spawn(kindIndex(ids[Math.floor(Math.random() * ids.length)]), x, z, b.drv.h, IS.Ai);
    if (!it) return;
    if (b.rival && Math.random() < 0.12) it.gold = true;
    b.links.push(it);
  }

  /** Гравець влетів у суперника або в його хвіст — своєю машиною чи хвостом. */
  private rammed(g: Game, b: Bot, fast: number): boolean {
    const car = g.car;
    const hit = (x: number, z: number, r: number): boolean => {
      if (fast > 5 && (car.x - x) ** 2 + (car.z - z) ** 2 < (r + 1.9) ** 2) return true;
      for (const l of g.tail.links) if ((l.x - x) ** 2 + (l.z - z) ** 2 < (r + KINDS[l.kind].r) ** 2) return true;
      return false;
    };
    return hit(b.drv.x, b.drv.z, 1.6) || b.links.some((l) => hit(l.x, l.z, KINDS[l.kind].r));
  }

  private loot(g: Game, b: Bot): void {
    let value = 0;
    for (const it of b.links) {
      it.state = IS.Free;
      it.cool = 0.35;
      const a = Math.random() * 6.28;
      const v = 4 + Math.random() * 5;
      it.px = it.x - (Math.sin(a) * v) / 60;
      it.pz = it.z - (Math.cos(a) * v) / 60;
      it.yawV = (Math.random() - 0.5) * 7;
      value += KINDS[it.kind].price * (it.gold ? GOLD : 1);
    }
    b.links = [];
    b.stun = 1.4;
    b.scared = 8;
    b.grow = 9;
    g.onLoot(b.drv.x, b.drv.z, value);
  }

  nearestRival(x: number, z: number): { x: number; z: number } | null {
    let best: Bot | null = null;
    for (const b of this.rivals) if (b.links.length > 1 && (!best || Math.hypot(b.drv.x - x, b.drv.z - z) < Math.hypot(best.drv.x - x, best.drv.z - z))) best = b;
    return best ? { x: best.drv.x, z: best.drv.z } : null;
  }

  sync(a: number): void {
    for (const b of [...this.rivals, ...this.helpers]) {
      const d = b.drv;
      const x = lerp(d.lx, d.x, a);
      const z = lerp(d.lz, d.z, a);
      b.mesh.position.set(x, groundY(x, z) + (b.stun > 0 ? Math.abs(Math.sin(b.spin)) * 0.6 : 0), z);
      b.mesh.rotation.y = d.lh + wrapAngle(d.h - d.lh) * a + b.spin;
    }
  }
}
