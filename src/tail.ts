// Хвіст — головна механіка. Кожна річ — окреме тіло з масою й обертанням:
//   1) інерція та тертя об землю (body.ts): колеса тримають корму, ящики ковзають;
//   2) трос тягне за ніс речі, тож вона розвертається й відстає, а важча сильніше смикає сусідів;
//   3) зіткнення: довгі речі мають кілька кіл, удар у край розкручує;
//   4) натяг: сильний удар або застрягання розтягує трос (strain), на 1 він рветься.
import { CIRCLES, INERTIA, V, friction, hop } from './body';
import { CAR_CIRCLES } from './car';
import { STEP } from './config';
import { D } from './economy';
import { GOLD, IS, KINDS, type Item } from './items';
import { districtAt } from './layout';
import type { Game } from './main';
import { CONTACTS, clamp, smooth, wrapAngle } from './util';

/** Від центру машини до гака. */
export const HITCH_BACK = 2.75;
const SWEEPS = 4;
/** Наскільки трос пружинить, перш ніж почне рватись, м. */
const GIVE = 0.35;
const MAX_STRETCH = 5;

export class Tail {
  links: Item[] = [];
  kg = 0;
  /** Ціна всього хвоста без бонусів. */
  value = 0;
  /** Довжина хвоста в метрах. */
  length = 0;
  /** Найсильніший натяг у хвості, 0..1. */
  strain = 0;
  /** Лебідка: на звалищі перша річ знята, решта плавно під'їжджає, а не стрибає вперед. */
  private slack = 0;
  private tx: number[] = [];
  private tz: number[] = [];

  /** Ефективна половина ланки: щойно причеплена «виростає» за 0.35 с, і решта хвоста плавно від'їжджає назад. */
  private half(it: Item): number {
    return KINDS[it.kind].half * smooth(it.attachT);
  }

  private recalc(gap: number): void {
    let kg = 0;
    let len = 0;
    let value = 0;
    for (const it of this.links) {
      const k = KINDS[it.kind];
      kg += k.kg;
      value += k.price * (it.gold ? GOLD : 1);
      len += 2 * k.half + gap;
    }
    this.kg = kg;
    this.length = len;
    this.value = value;
  }

  /** Новий гак чіпляє річ одразу за машиною, решта хвоста — за нею. */
  attach(it: Item, g: Game): void {
    const car = g.car;
    const fx = Math.sin(car.h);
    const fz = Math.cos(car.h);
    it.ox = it.rx;
    it.oz = it.rz;
    it.state = IS.Tail;
    it.attachT = 0;
    it.strain = 0;
    it.x = it.lx = car.x - fx * HITCH_BACK;
    it.z = it.lz = car.z - fz * HITCH_BACK;
    it.px = it.x - car.vx * STEP;
    it.pz = it.z - car.vz * STEP;
    it.yaw = it.lyaw = car.h;
    it.yawV = 0;
    this.slack = 0;
    this.links.unshift(it);
    this.recalc(g.t.gap);
    // важка річ смикає машину, коли трос натягується
    const kg = KINDS[it.kind].kg;
    const k = 1 - (0.14 * kg) / (kg + g.st.pull);
    car.vx *= k;
    car.vz *= k;
  }

  /** Зняти першу ланку (на звалищі). Решта під'їжджає лебідкою. */
  takeFirst(g: Game): Item | null {
    const it = this.links.find((l) => l.attachT >= 1);
    if (!it || it !== this.links[0]) return null;
    this.links.shift();
    this.slack += KINDS[it.kind].half * 2 + g.t.gap;
    this.recalc(g.t.gap);
    return it;
  }

  /** Відчепити все (R). */
  releaseAll(g: Game): void {
    if (!this.links.length) return;
    this.drop(0, 1);
    this.recalc(g.t.gap);
    g.sfx.clack();
  }

  /** Відчеплені речі їдуть далі з тією швидкістю, яку мали. */
  private drop(i: number, cool: number): Item[] {
    const lost = this.links.splice(i);
    for (const it of lost) {
      it.state = IS.Free;
      it.cool = cool;
      it.attachT = 1;
      it.strain = 0;
      it.yawV += (Math.random() - 0.5) * 2;
    }
    return lost;
  }

  update(dt: number, g: Game): void {
    const t = g.t;
    const car = g.car;
    const fx = Math.sin(car.h);
    const fz = Math.cos(car.h);
    const hx = car.x - fx * HITCH_BACK;
    const hz = car.z - fz * HITCH_BACK;
    this.record(hx, hz);
    const links = this.links;
    this.strain = 0;
    if (!links.length) {
      this.slack = 0;
      return;
    }
    if (this.slack > 0) this.slack = Math.max(0, this.slack - (10 + this.slack * 5) * dt);

    // 1) інерція й тертя
    for (const it of links) {
      it.lx = it.x;
      it.lz = it.z;
      it.lyaw = it.yaw;
      const ice = districtAt(it.x, it.z) === D.Winter ? 0.4 : 1;
      friction(it, (it.x - it.px) / dt, (it.z - it.pz) / dt, dt, t.tailSlide * ice, 1.5 * ice);
      hop(it, dt);
      it.px = it.x;
      it.pz = it.z;
      it.x += V.x * dt;
      it.z += V.z * dt;
      it.yaw += it.yawV * dt;
      if (it.attachT < 1) it.attachT = Math.min(1, it.attachT + dt / 0.35);
    }
    // трохи тримаємо слід машини, щоб довгий хвіст не зрізав кути крізь будинки
    if (t.follow > 0) this.followTrail(hx, hz, t.follow, t.gap);

    // 2) троси: кілька проходів, обидва кінці ділять ривок за масою; останній веде лише від машини
    for (let s = 0; s < SWEEPS; s++) this.solveRopes(hx, hz, t.gap, s === SWEEPS - 1);

    // 3) зіткнення
    const limit = Math.hypot(car.vx, car.vz) * 1.35 + 7; // кінець хвоста хльостає швидше за машину, але в міру
    const str = g.st.strength;
    const safe = g.yard.selling;
    let breakAt = -1;
    let breakV = 0;
    for (let i = 0; i < links.length; i++) {
      const it = links[i];
      const k = KINDS[it.kind];
      const I = INERTIA[it.kind];
      let vx = (it.x - it.px) / dt;
      let vz = (it.z - it.pz) / dt;
      let w = clamp(wrapAngle(it.yaw - it.lyaw) / dt, -8, 8);
      const sp = Math.hypot(vx, vz);
      if (sp > limit) {
        vx *= limit / sp;
        vz *= limit / sp;
      }
      let slow = 1;
      const snagged = it.strain > 0.02;
      for (const off of it.attachT < 1 ? CIRCLES[0] : CIRCLES[it.kind]) {
        let sy = Math.sin(it.yaw);
        let cy = Math.cos(it.yaw);
        const n = g.world.contacts(it.x + sy * off, it.z + cy * off, k.r);
        for (let c = 0; c < n; c++) {
          const { nx, nz, pen } = CONTACTS[c];
          const arm = off * (nx * cy - nz * sy);
          const m = 1 + (arm * arm) / I;
          it.x += (nx * pen) / m;
          it.z += (nz * pen) / m;
          it.yaw += (arm * pen) / (m * I);
          const vn = vx * nx + vz * nz + w * arm;
          if (vn >= 0) continue;
          const j = (-1.3 * vn) / m;
          vx += nx * j;
          vz += nz * j;
          w += (arm * j) / I;
          const hit = -vn / str;
          if (hit < 0.35 || it.attachT < 1) continue;
          it.hv = Math.max(it.hv, Math.min(5, -vn * 0.2));
          if (safe || snagged) continue; // застряглу смикає сам трос — це натяг, а не удар
          it.strain += hit * hit * 0.7;
          if (hit > 1 && breakAt < 0) {
            breakAt = i;
            breakV = -vn;
          }
        }
        sy = Math.sin(it.yaw);
        cy = Math.cos(it.yaw);
        const x = it.x + sy * off;
        const z = it.z + cy * off;
        slow *= g.props.collide(x, z, k.r, vx, vz, g);
        const px = g.props.pushX;
        const pz = g.props.pushZ;
        if (px || pz) {
          it.x += px;
          it.z += pz;
          const pd = Math.hypot(px, pz);
          const vn = (vx * px + vz * pz) / pd;
          if (vn < 0) {
            vx -= (vn * px) / pd;
            vz -= (vn * pz) / pd;
          }
        }
        g.items.pushFree(x, z, k.r, vx, vz, dt);
        if (i > 0 || it.attachT >= 1)
          for (const [coff, cr] of CAR_CIRCLES) {
            const dx = x - car.x - fx * coff;
            const dz = z - car.z - fz * coff;
            const rr = cr + k.r;
            const d2 = dx * dx + dz * dz;
            if (d2 >= rr * rr) continue;
            const d = Math.sqrt(d2) || 1e-3;
            it.x += (dx / d) * (rr - d);
            it.z += (dz / d) * (rr - d);
          }
      }
      vx *= slow;
      vz *= slow;
      it.yaw = wrapAngle(it.yaw);
      it.yawV = clamp(w, -8, 8);
      // кренить у бік заносу, з-під коліс летить пил
      const vl = vx * Math.cos(it.yaw) - vz * Math.sin(it.yaw);
      it.roll += (clamp(-vl * 0.022, -0.32, 0.32) - it.roll) * 0.15;
      if (Math.abs(vl) > 5 && Math.random() < 0.12 && g.seen(it.x, it.z, 2)) g.fx.emit(it.x, 0.3, it.z, 0xe8e4dc, 1, 0.8, 1.2, 0.4, -1.5, 0.45);
      it.px = it.x - vx * dt;
      it.pz = it.z - vz * dt;
    }
    this.pileUp();

    // 4) натяг: якщо річ застрягла, трос розтягується, тримає машину і зрештою рветься
    let pull = 0;
    let ax = hx;
    let az = hz;
    let slack = this.slack;
    for (let i = 0; i < links.length; i++) {
      const it = links[i];
      const h = this.half(it);
      const sy = Math.sin(it.yaw);
      const cy = Math.cos(it.yaw);
      const over = Math.hypot(it.x + sy * h - ax, it.z + cy * h - az) - t.gap * smooth(it.attachT) - slack - GIVE;
      slack = 0;
      if (safe || it.attachT < 1) it.strain = 0;
      else {
        if (over > 0) {
          it.strain += (over * 1.6 * 18 * dt) / str;
          pull = Math.max(pull, over);
        } else it.strain = Math.max(0, it.strain - 1.1 * dt);
        if ((it.strain >= 1 || over > MAX_STRETCH) && breakAt < 0) {
          breakAt = i;
          breakV = Math.hypot(car.vx, car.vz);
        }
        it.strain = Math.min(1, it.strain);
        this.strain = Math.max(this.strain, it.strain);
      }
      ax = it.x - sy * h;
      az = it.z - cy * h;
    }
    this.tugCar(g, Math.min(1, pull / 1.5), dt);

    if (breakAt >= 0) {
      const lost = this.drop(breakAt, 1.2);
      this.recalc(t.gap);
      g.onBreak(lost, breakV, links[breakAt - 1] ?? null);
    }
  }

  /** Трос між кормою попередньої речі й носом наступної: лише тягне, штовхати не вміє. */
  private solveRopes(hx: number, hz: number, gap: number, lead: boolean): void {
    let prev: Item | null = null;
    let slack = this.slack;
    for (const it of this.links) {
      const h = this.half(it);
      const I = INERTIA[it.kind];
      const im = 1 / Math.sqrt(KINDS[it.kind].kg);
      const sy = Math.sin(it.yaw);
      const cy = Math.cos(it.yaw);
      let ax = hx;
      let az = hz;
      let ph = 0;
      let psy = 0;
      let pcy = 0;
      if (prev) {
        ph = this.half(prev);
        psy = Math.sin(prev.yaw);
        pcy = Math.cos(prev.yaw);
        ax = prev.x - psy * ph;
        az = prev.z - pcy * ph;
      }
      let dx = ax - it.x - sy * h;
      let dz = az - it.z - cy * h;
      const d = Math.hypot(dx, dz);
      let C = d - gap * smooth(it.attachT) - slack;
      if (it.strain > 0.02) C = Math.min(C, 0.05); // застрягла: трос тягне, але не проштовхує крізь стіну
      slack = 0;
      if (C > 0 && d > 1e-5) {
        dx /= d;
        dz /= d;
        const arm = h * (dx * cy - dz * sy);
        const w = im * (1 + (arm * arm) / I);
        let pm = 0;
        let parm = 0;
        if (prev && !lead) {
          pm = 1 / Math.sqrt(KINDS[prev.kind].kg);
          parm = ph * (dx * pcy - dz * psy);
        }
        const pI = prev ? INERTIA[prev.kind] : 1;
        const l = C / (w + pm * (1 + (parm * parm) / pI));
        it.x += dx * l * im;
        it.z += dz * l * im;
        it.yaw += (arm * l * im) / I;
        if (prev && pm) {
          prev.x -= dx * l * pm;
          prev.z -= dz * l * pm;
          prev.yaw += (parm * l * pm) / pI;
        }
      }
      // бампер у бампер: сусіди не залазять один в одного
      const bx = prev ? prev.x : hx;
      const bz = prev ? prev.z : hz;
      const ex = it.x - bx;
      const ez = it.z - bz;
      const e = Math.hypot(ex, ez);
      const min = (ph + h) * 0.85;
      if (e < min && e > 1e-4) {
        const p = ((min - e) / e) * 0.5;
        it.x += ex * p;
        it.z += ez * p;
        it.px += ex * p;
        it.pz += ez * p;
      }
      prev = it;
    }
  }

  /** Петля хвоста: далекі ланки м'яко розштовхуються, а не проходять наскрізь. */
  private pileUp(): void {
    const L = this.links;
    for (let i = 0; i < L.length; i++)
      for (let j = i + 2; j < L.length; j++) {
        const a = L[i];
        const b = L[j];
        const rr = (KINDS[a.kind].r + KINDS[b.kind].r) * 0.92;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr || d2 < 1e-6) continue;
        const d = Math.sqrt(d2);
        const p = ((rr - d) / d) * 0.2;
        a.x -= dx * p;
        a.z -= dz * p;
        a.px -= dx * p;
        a.pz -= dz * p;
        b.x += dx * p;
        b.z += dz * p;
        b.px += dx * p;
        b.pz += dz * p;
      }
  }

  /** Віддача в машину: застряглий хвіст тримає, а важкий на заносі водить кормою. */
  private tugCar(g: Game, hold: number, dt: number): void {
    const car = g.car;
    if (hold > 0) {
      const k = Math.exp(-5 * hold * dt);
      car.vx *= k;
      car.vz *= k;
    }
    const it = this.links[0];
    if (it.attachT < 1) return;
    const lx = Math.cos(car.h);
    const lz = -Math.sin(car.h);
    const side = clamp(((it.x - it.px) / dt - car.vx) * lx + ((it.z - it.pz) / dt - car.vz) * lz, -12, 12);
    const share = this.kg / (this.kg + g.st.pull * 1.5);
    car.vx += lx * side * share * 2 * dt;
    car.vz += lz * side * share * 2 * dt;
    car.w -= side * share * 0.35 * dt;
  }

  private record(hx: number, hz: number): void {
    const n = this.tx.length;
    if (!n || (hx - this.tx[n - 1]) ** 2 + (hz - this.tz[n - 1]) ** 2 > 0.16) {
      this.tx.push(hx);
      this.tz.push(hz);
    }
    const max = Math.ceil(this.length / 0.4) + 200;
    if (this.tx.length > max + 100) {
      this.tx.splice(0, this.tx.length - max);
      this.tz.splice(0, this.tz.length - max);
    }
  }

  private followTrail(hx: number, hz: number, follow: number, gap: number): void {
    const tx = this.tx;
    const tz = this.tz;
    let wi = tx.length - 1;
    let wx = hx;
    let wz = hz;
    let acc = 0;
    let D = this.slack;
    let prev = 0;
    for (const it of this.links) {
      const h = this.half(it);
      D += prev + h + gap * smooth(it.attachT);
      prev = h;
      let found = false;
      let px = 0;
      let pz = 0;
      while (wi >= 0) {
        const sx = tx[wi] - wx;
        const sz = tz[wi] - wz;
        const sl = Math.hypot(sx, sz);
        if (sl > 1e-6 && acc + sl >= D) {
          const f = (D - acc) / sl;
          px = wx + sx * f;
          pz = wz + sz * f;
          found = true;
          break;
        }
        acc += sl;
        wx = tx[wi];
        wz = tz[wi];
        wi--;
      }
      if (!found) return;
      // тягнемо не сильніше за кілька см за крок: інакше хвіст їздив би як по рейках
      const dx = clamp((px - it.x) * follow, -0.12, 0.12);
      const dz = clamp((pz - it.z) * follow, -0.12, 0.12);
      it.x += dx;
      it.z += dz;
      it.px += dx;
      it.pz += dz;
    }
  }
}
