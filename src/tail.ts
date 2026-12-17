// Хвіст — головна механіка. Без фізичних з'єднань:
//   1) Верле: кожна ланка зберігає попередню позицію, тож має інерцію; тертя вздовж і вбік окремо (занос);
//   2) трохи тягнемо ланки до сліду машини (поведінка змійки);
//   3) follow-the-leader: трос не дає ланці відійти від попередньої далі за довжину (провисати можна);
//   4) зіткнення простими колами: стіни (сильний удар рве трос), ліхтарі, вільні речі, сама машина.
import { CAR_CIRCLES } from './car';
import { STEP } from './config';
import { GOLD, IS, KINDS, type Item } from './items';
import type { Game } from './main';
import { CONTACTS, clamp, smooth } from './util';

/** Від центру машини до гака. */
export const HITCH_BACK = 2.75;
const HITCH_HALF = 0.3;

export class Tail {
  links: Item[] = [];
  kg = 0;
  /** Ціна всього хвоста без бонусів. */
  value = 0;
  /** Довжина хвоста в метрах. */
  length = 0;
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
    let prev = HITCH_HALF;
    for (const it of this.links) {
      const k = KINDS[it.kind];
      kg += k.kg;
      value += k.price * (it.gold ? GOLD : 1);
      len += prev + k.half + gap;
      prev = k.half;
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
    it.x = it.lx = car.x - fx * (HITCH_BACK + HITCH_HALF);
    it.z = it.lz = car.z - fz * (HITCH_BACK + HITCH_HALF);
    it.px = it.x - car.vx * STEP;
    it.pz = it.z - car.vz * STEP;
    it.yaw = it.lyaw = car.h;
    it.yawV = 0;
    this.slack = 0;
    this.links.unshift(it);
    this.recalc(g.t.gap);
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

  private drop(i: number, cool: number): Item[] {
    const lost = this.links.splice(i);
    for (const it of lost) {
      it.state = IS.Free;
      it.cool = cool;
      it.attachT = 1;
      it.yawV = (Math.random() - 0.5) * 4;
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
    if (!links.length) {
      this.slack = 0;
      return;
    }
    if (this.slack > 0) this.slack = Math.max(0, this.slack - (10 + this.slack * 5) * dt);

    // 1) інерція: тертя вздовж ланки й убік окремо
    const aD = Math.exp(-t.tailDamp * dt);
    const lD = Math.exp(-t.tailSlide * dt);
    for (const it of links) {
      it.lx = it.x;
      it.lz = it.z;
      it.lyaw = it.yaw;
      let vx = it.x - it.px;
      let vz = it.z - it.pz;
      const sx = Math.sin(it.yaw);
      const sz = Math.cos(it.yaw);
      const va = (vx * sx + vz * sz) * aD;
      const vl = (vx * sz - vz * sx) * lD;
      vx = sx * va + sz * vl;
      vz = sz * va - sx * vl;
      it.px = it.x;
      it.pz = it.z;
      it.x += vx;
      it.z += vz;
      if (it.attachT < 1) it.attachT = Math.min(1, it.attachT + dt / 0.35);
    }

    // 2) змійка: м'яко зсуваємо до точки сліду на тій самій відстані (без додавання швидкості)
    if (t.follow > 0) this.followTrail(hx, hz, t.follow, t.gap);

    // 3) трос: не далі за довжину; надто близько — розсуваємо без поштовху
    let ax = hx;
    let az = hz;
    let ah = HITCH_HALF;
    let slack = this.slack;
    for (const it of links) {
      const h = this.half(it);
      const L = ah + h + t.gap * smooth(it.attachT);
      const far = L + slack;
      slack = 0;
      let dx = it.x - ax;
      let dz = it.z - az;
      let d = Math.hypot(dx, dz);
      if (d < 1e-4) {
        dx = -fx;
        dz = -fz;
        d = 1;
      }
      if (d > far) {
        it.x = ax + (dx / d) * far;
        it.z = az + (dz / d) * far;
      } else if (d < L * 0.75) {
        const k = (L * 0.75) / d;
        const nx = ax + dx * k;
        const nz = az + dz * k;
        it.px += nx - it.x;
        it.pz += nz - it.z;
        it.x = nx;
        it.z = nz;
      }
      it.yaw = Math.atan2(ax - it.x, az - it.z);
      ax = it.x;
      az = it.z;
      ah = h;
    }

    // 4) зіткнення
    let breakAt = -1;
    let breakV = 0;
    for (let i = 0; i < links.length; i++) {
      const it = links[i];
      const k = KINDS[it.kind];
      let vx = (it.x - it.px) / dt;
      let vz = (it.z - it.pz) / dt;
      const n = g.world.contacts(it.x, it.z, k.r);
      for (let c = 0; c < n; c++) {
        const ct = CONTACTS[c];
        const vn = vx * ct.nx + vz * ct.nz;
        if (-vn > g.st.strength && breakAt < 0 && it.attachT >= 1 && !g.yard.selling) {
          breakAt = i;
          breakV = -vn;
        }
        it.x += ct.nx * ct.pen;
        it.z += ct.nz * ct.pen;
        if (vn < 0) {
          vx -= 1.25 * vn * ct.nx;
          vz -= 1.25 * vn * ct.nz;
        }
      }
      const slow = g.props.collide(it.x, it.z, k.r, vx, vz, g);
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
      vx *= slow;
      vz *= slow;
      g.items.pushFree(it.x, it.z, k.r, vx, vz, dt);
      if (i > 0 || it.attachT >= 1)
        for (const [off, cr] of CAR_CIRCLES) {
          const cx = car.x + fx * off;
          const cz = car.z + fz * off;
          const dx = it.x - cx;
          const dz = it.z - cz;
          const rr = cr + k.r;
          const d2 = dx * dx + dz * dz;
          if (d2 < rr * rr) {
            const d = Math.sqrt(d2) || 1e-3;
            it.x += (dx / d) * (rr - d);
            it.z += (dz / d) * (rr - d);
          }
        }
      // нахил на заносі: ланку кренить у бік ковзання
      const vl = vx * Math.cos(it.yaw) - vz * Math.sin(it.yaw);
      it.roll += (clamp(-vl * 0.02, -0.3, 0.3) - it.roll) * 0.15;
      it.px = it.x - vx * dt;
      it.pz = it.z - vz * dt;
    }
    if (breakAt >= 0) {
      const lost = this.drop(breakAt, 1.2);
      this.recalc(t.gap);
      g.onBreak(lost, breakV);
    }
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
    let prev = HITCH_HALF;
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
      const dx = (px - it.x) * follow;
      const dz = (pz - it.z) * follow;
      it.x += dx;
      it.z += dz;
      it.px += dx;
      it.pz += dz;
    }
  }
}
