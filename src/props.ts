// Об'єкти, які збиває машина й хвіст: ліхтарі, паркани, пальми, діжки (вибухають) тощо.
// Кожен тип — один InstancedMesh, малюємо лише те, що в кадрі.
// Збитий об'єкт падає/відлітає, лежить, тоне в землі і згодом з'являється знову.
import * as THREE from 'three';
import { model } from './assets';
import type { View } from './items';
import { HALF, groundY, type PropId } from './layout';
import type { Game } from './main';
import { CONTACTS, Grid, smooth } from './util';
import type { World } from './world';

export interface PropDef {
  model: PropId;
  r: number; // радіус зіткнення
  min: number; // з якої швидкості (м/с) збивається; повільніше — це перешкода
  coins: number;
  tall: boolean; // падає, повертаючись навколо основи
  lift: number; // наскільки підлітає
  color: number; // колір уламків
}

export const PROP_DEFS: PropDef[] = [
  { model: 'lamp', r: 0.3, min: 3, coins: 3, tall: true, lift: 1.5, color: 0x2c3238 },
  { model: 'bench', r: 0.8, min: 2.5, coins: 2, tall: false, lift: 4, color: 0xb07a46 },
  { model: 'hydrant', r: 0.35, min: 4, coins: 4, tall: false, lift: 3, color: 0xe5533d },
  { model: 'bin', r: 0.4, min: 1.5, coins: 1, tall: false, lift: 5, color: 0x3fb6b2 },
  { model: 'tree', r: 0.55, min: 6, coins: 2, tall: true, lift: 1, color: 0x5fae4e },
  { model: 'fence', r: 0.9, min: 2, coins: 1, tall: false, lift: 3, color: 0xf7f7f2 },
  { model: 'cone', r: 0.3, min: 0.5, coins: 1, tall: false, lift: 6, color: 0xf08a3c },
  { model: 'mailbox', r: 0.3, min: 1.5, coins: 2, tall: false, lift: 5, color: 0x3d7fd9 },
  { model: 'palm', r: 0.4, min: 5, coins: 3, tall: true, lift: 1, color: 0x7cc45e },
  { model: 'umbrella', r: 0.8, min: 2, coins: 2, tall: false, lift: 6, color: 0xe5533d },
  { model: 'crate', r: 0.7, min: 2.5, coins: 2, tall: false, lift: 4, color: 0xb07a46 },
  { model: 'pine', r: 0.6, min: 5, coins: 2, tall: true, lift: 1, color: 0xfafdff },
  { model: 'candy', r: 0.3, min: 2.5, coins: 3, tall: true, lift: 1.5, color: 0xe5533d },
  { model: 'cactus', r: 0.5, min: 4, coins: 2, tall: true, lift: 1, color: 0x5fae4e },
  { model: 'barrel', r: 0.5, min: 2, coins: 5, tall: false, lift: 7, color: 0xf08a3c },
];
const TREE = PROP_DEFS.findIndex((d) => d.model === 'tree');
const BARREL = PROP_DEFS.findIndex((d) => d.model === 'barrel');
/** Радіус вибуху діжки. */
const BLAST = 6.5;

const S = { Stand: 0, Fly: 1, Lie: 2, Sink: 3, Gone: 4, Pop: 5 } as const;

export interface Prop {
  t: number;
  x0: number;
  z0: number;
  yaw0: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  tilt: number;
  axX: number;
  axZ: number;
  vx: number;
  vy: number;
  vz: number;
  av: number;
  state: number;
  timer: number;
  /** Готова матриця копії: щокадру копіюємо лише видимі. */
  mat: THREE.Matrix4;
}

const UP = new THREE.Vector3(0, 1, 0);
const HALF_PI = Math.PI / 2;

export class Props {
  list: Prop[] = [];
  meshes: THREE.InstancedMesh[] = [];
  grid = new Grid<Prop>(HALF + 8, 6);
  /** Сумарне виштовхування від об'єктів, які не збились (після collide). */
  pushX = 0;
  pushZ = 0;
  private active: Prop[] = [];
  private blasts: { x: number; z: number; t: number }[] = [];
  private q: Prop[] = [];
  private counts = PROP_DEFS.map(() => 0);
  private qt = new THREE.Quaternion();
  private qy = new THREE.Quaternion();
  private ax = new THREE.Vector3();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3();

  constructor(scene: THREE.Scene, mat: THREE.Material, world: World) {
    const counts = PROP_DEFS.map(() => 0);
    const index = new Map(PROP_DEFS.map((d, i) => [d.model, i]));
    for (const pl of world.props) counts[index.get(pl.type)!]++;
    PROP_DEFS.forEach((d, i) => {
      const mesh = new THREE.InstancedMesh(model(d.model), mat, Math.max(1, counts[i]));
      mesh.count = 0;
      mesh.castShadow = true;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      this.meshes.push(mesh);
      scene.add(mesh);
    });
    for (const pl of world.props) {
      const p: Prop = {
        t: index.get(pl.type)!,
        x0: pl.x,
        z0: pl.z,
        yaw0: pl.yaw,
        x: pl.x,
        y: groundY(pl.x, pl.z),
        z: pl.z,
        yaw: pl.yaw,
        tilt: 0,
        axX: 1,
        axZ: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        av: 0,
        state: S.Stand,
        timer: 0,
        mat: new THREE.Matrix4(),
      };
      this.list.push(p);
      this.grid.add(p.x, p.z, p);
      this.write(p, 1);
    }
  }

  /**
   * Коло (x, z, r) зі швидкістю (vx, vz) м/с проти стоячих об'єктів: досить швидко — збиває,
   * повільно — упирається (pushX/pushZ). Повертає множник швидкості (кожен збитий трохи гальмує).
   */
  collide(x: number, z: number, r: number, vx: number, vz: number, g: Game): number {
    this.pushX = 0;
    this.pushZ = 0;
    let slow = 1;
    const sp = Math.hypot(vx, vz);
    for (const p of this.grid.query(x, z, r + 1, this.q)) {
      if (p.state !== S.Stand) continue;
      const d = PROP_DEFS[p.t];
      const dx = x - p.x;
      const dz = z - p.z;
      const rr = r + d.r;
      const d2 = dx * dx + dz * dz;
      if (d2 >= rr * rr) continue;
      if (sp > d.min) {
        this.knock(p, vx, vz, sp, g);
        slow *= p.t === TREE ? 0.9 : 0.975;
      } else {
        const dd = Math.sqrt(d2) || 1e-3;
        const pen = rr - dd;
        this.pushX += (dx / dd) * pen;
        this.pushZ += (dz / dd) * pen;
      }
    }
    return slow;
  }

  private knock(p: Prop, vx: number, vz: number, sp: number, g: Game): void {
    const d = PROP_DEFS[p.t];
    const ix = vx / (sp || 1);
    const iz = vz / (sp || 1);
    p.state = S.Fly;
    p.timer = 0;
    p.vx = vx * 0.75 + (Math.random() - 0.5) * 2;
    p.vz = vz * 0.75 + (Math.random() - 0.5) * 2;
    p.vy = d.lift + sp * (d.tall ? 0.03 : 0.15);
    p.axX = iz; // вісь перекидання: перпендикулярно до удару
    p.axZ = -ix;
    p.tilt = 0;
    p.av = d.tall ? 1.5 + sp * 0.12 : 5 + sp * 0.4;
    this.active.push(p);
    g.onKnock(p, d, sp);
    if (p.t === BARREL) this.blasts.push({ x: p.x0, z: p.z0, t: 0.12 });
  }

  /** Вибух діжки: розкидає все навколо, інші діжки підхоплюють ланцюгом. */
  private blast(x: number, z: number, g: Game): void {
    g.onBlast(x, z);
    for (const p of [...this.grid.query(x, z, BLAST, this.q)]) {
      if (p.state !== S.Stand) continue;
      const dx = p.x - x;
      const dz = p.z - z;
      const d = Math.hypot(dx, dz) || 1;
      if (d < BLAST) this.knock(p, (dx / d) * 14, (dz / d) * 14, 14, g);
    }
  }

  update(dt: number, g: Game): void {
    for (let i = this.blasts.length - 1; i >= 0; i--) {
      const b = this.blasts[i];
      if ((b.t -= dt) > 0) continue;
      this.blasts.splice(i, 1);
      this.blast(b.x, b.z, g);
    }
    for (let i = this.active.length - 1; i >= 0; i--) {
      const p = this.active[i];
      const d = PROP_DEFS[p.t];
      p.timer += dt;
      let scale = 1;
      if (p.state === S.Fly || p.state === S.Lie) {
        if (p.state === S.Fly) p.vy -= 22 * dt;
        else {
          const f = Math.exp(-6 * dt);
          p.vx *= f;
          p.vz *= f;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (d.tall) {
          // високі падають навколо основи з прискоренням, до горизонталі
          p.av += 6 * dt;
          p.tilt = Math.min(HALF_PI, p.tilt + p.av * dt);
        } else if (p.state === S.Fly) p.tilt += p.av * dt;
        const n = g.world.contacts(p.x, p.z, d.r);
        for (let k = 0; k < n; k++) {
          const c = CONTACTS[k];
          p.x += c.nx * c.pen;
          p.z += c.nz * c.pen;
          const vn = p.vx * c.nx + p.vz * c.nz;
          if (vn < 0) {
            p.vx -= 1.5 * vn * c.nx;
            p.vz -= 1.5 * vn * c.nz;
          }
        }
        const gy = groundY(p.x, p.z);
        if (p.y <= gy) {
          p.y = gy;
          if (p.state === S.Fly && p.vy < -4) {
            p.vy *= -0.35;
            p.vx *= 0.6;
            p.vz *= 0.6;
            p.av *= 0.5;
          } else if (p.state === S.Fly) {
            p.state = S.Lie;
            p.vy = 0;
            p.timer = 0;
            if (!d.tall) p.tilt = Math.round(p.tilt / HALF_PI) * HALF_PI;
          }
        }
        if (p.state === S.Lie && p.timer > 6) {
          p.state = S.Sink;
          p.timer = 0;
        }
      } else if (p.state === S.Sink) {
        p.y -= dt * 0.8;
        if (p.timer > 1.5) {
          p.state = S.Gone;
          p.timer = 0;
          scale = 0;
        }
      } else if (p.state === S.Gone) {
        scale = 0;
        // з'являється знову, лише коли гравець не бачить
        if (p.timer > 15 && !g.seen(p.x0, p.z0, 6)) {
          Object.assign(p, { state: S.Pop, timer: 0, x: p.x0, z: p.z0, y: groundY(p.x0, p.z0), yaw: p.yaw0, tilt: 0 });
          scale = 0;
        }
      } else if (p.state === S.Pop) {
        scale = smooth(Math.min(1, p.timer / 0.4));
        if (p.timer >= 0.4) {
          p.state = S.Stand;
          this.active.splice(i, 1);
        }
      }
      this.write(p, scale);
    }
  }

  private write(p: Prop, scale: number): void {
    this.qt.setFromAxisAngle(this.ax.set(p.axX, 0, p.axZ), p.tilt);
    this.qy.setFromAxisAngle(UP, p.yaw);
    this.qt.multiply(this.qy);
    p.mat.compose(this.p.set(p.x, p.y, p.z), this.qt, this.s.setScalar(scale));
  }

  /** Скласти в буфери лише те, що в кадрі. */
  sync(v: View): void {
    const n = this.counts.fill(0);
    for (const p of this.list) {
      if (p.state === S.Gone || p.x < v.x0 || p.x > v.x1 || p.z < v.z0 || p.z > v.z1) continue;
      p.mat.toArray(this.meshes[p.t].instanceMatrix.array, n[p.t]++ * 16);
    }
    this.meshes.forEach((m, i) => {
      m.count = n[i];
      if (n[i]) m.instanceMatrix.needsUpdate = true;
    });
  }
}
