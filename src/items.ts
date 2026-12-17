// Речі, які можна причепити. Пул на кожен варіант моделі (InstancedMesh), малюємо лише те, що в кадрі.
import * as THREE from 'three';
import { itemMaterial, model } from './assets';
import { D } from './economy';
import { HALF, STARTERS, groundY } from './layout';
import type { Game } from './main';
import { CONTACTS, Grid, lerp, smooth, wrapAngle } from './util';
import type { World } from './world';

export interface KindDef {
  id: string;
  d: number; // район, де водиться (для завдань)
  price: number;
  kg: number;
  half: number; // половина довжини (для відстані між ланками)
  r: number; // радіус зіткнення
  hitchY: number; // висота, де кріпиться трос
  models: string[];
  cap: number; // скільки копій кожного варіанта
  color: number; // колір куба після преса
}

const K = (id: string, d: number, price: number, kg: number, half: number, r: number, hitchY: number, cap: number, color: number, models = [id]): KindDef => ({ id, d, price, kg, half, r, hitchY, cap, color, models });

export const KINDS: KindDef[] = [
  K('cart', D.Suburb, 8, 20, 0.62, 0.6, 0.6, 45, 0xe5533d, ['cart_red', 'cart_blue']),
  K('bike', D.Suburb, 10, 15, 0.95, 0.55, 0.6, 50, 0xd84a3a),
  K('doghouse', D.Suburb, 13, 45, 0.7, 0.75, 0.4, 45, 0xb07a46),
  K('bath', D.Suburb, 15, 80, 0.92, 0.8, 0.55, 45, 0xe8eef2),
  K('sofa', D.Suburb, 18, 70, 0.6, 0.95, 0.4, 45, 0xf29bb5),
  K('mower', D.Suburb, 24, 120, 0.8, 0.65, 0.4, 45, 0x4a5058),
  K('cow', D.Suburb, 35, 500, 1.1, 0.8, 0.9, 40, 0xf7f7f2),
  K('car', D.City, 60, 1100, 2.15, 1.25, 0.45, 26, 0x3d7fd9, ['car_red', 'car_blue', 'car_teal', 'car_white', 'car_orange']),
  K('potty', D.City, 55, 110, 0.65, 0.75, 0.5, 40, 0x3d7fd9),
  K('taxi', D.City, 80, 1200, 2.15, 1.25, 0.45, 40, 0xf6c33b),
  K('hotdog', D.City, 90, 250, 1.0, 0.85, 0.6, 45, 0xd9a521),
  K('kiosk', D.City, 120, 400, 1.15, 1.35, 0.6, 30, 0x3fb6b2, ['kiosk_teal', 'kiosk_pink', 'kiosk_mint']),
  K('bus', D.City, 320, 7000, 4.3, 1.5, 0.7, 14, 0xe5533d),
  K('jetski', D.Port, 240, 350, 1.3, 0.7, 0.5, 50, 0x3fb6b2),
  K('boat', D.Port, 420, 1800, 2.7, 1.2, 0.5, 45, 0xf7f7f2),
  K('icevan', D.Port, 480, 1900, 2.3, 1.3, 0.5, 35, 0xf29bb5),
  K('container', D.Port, 560, 6000, 3.0, 1.45, 0.5, 26, 0xf08a3c, ['container_red', 'container_blue', 'container_orange']),
  K('duck', D.Port, 800, 900, 1.5, 1.4, 0.8, 30, 0xf6c33b),
  K('sled', D.Winter, 900, 150, 1.1, 0.6, 0.35, 45, 0x5fae4e),
  K('snowman', D.Winter, 1000, 400, 0.85, 0.85, 0.7, 45, 0xfafdff),
  K('snowmobile', D.Winter, 1400, 500, 1.4, 0.7, 0.5, 45, 0x8e5bd0),
  K('igloo', D.Winter, 1900, 3000, 1.8, 1.6, 0.5, 30, 0xcfeaf5),
  K('snowcat', D.Winter, 3000, 8000, 2.3, 1.5, 0.7, 35, 0xe5533d),
  K('tank', D.Desert, 7000, 30000, 2.6, 1.6, 0.8, 40, 0x7f8f4a),
  K('jet', D.Desert, 9500, 12000, 3.6, 1.5, 1.2, 35, 0x9aa3ad),
  K('rocket', D.Desert, 14000, 15000, 3.6, 1.2, 0.8, 35, 0xf7f7f2),
  K('ufo', D.Desert, 30000, 5000, 2.2, 2.0, 1.2, 20, 0x8fd6a5),
];
export const kindIndex = (id: string) => KINDS.findIndex((k) => k.id === id);

/** Стан речі. Ai — у хвості суперника чи помічника, Drive — машина в потоці (можна зачепити на ходу). */
export const IS = { Off: 0, Free: 1, Tail: 2, Press: 3, Ai: 4, Drive: 5 } as const;
export const GOLD = 10;
const GOLD_CHANCE = 0.025;

export interface Item {
  kind: number;
  mesh: number;
  slot: number;
  state: number;
  gold: boolean;
  x: number;
  z: number;
  px: number;
  pz: number;
  /** Положення на початку кроку: для плавного малювання між кроками. */
  lx: number;
  lz: number;
  lyaw: number;
  yaw: number;
  yawV: number;
  roll: number;
  cool: number;
  attachT: number;
  ox: number;
  oz: number;
  /** Де модель намальована в цьому кадрі (з урахуванням анімацій). */
  rx: number;
  ry: number;
  rz: number;
  scale: number;
}

export interface View {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export class Items {
  meshes: THREE.InstancedMesh[] = [];
  pools: Item[][] = [];
  /** Варіанти моделей кожного типу: індекси в meshes/pools. */
  byKind: number[][] = KINDS.map(() => []);
  grid = new Grid<Item>(HALF + 8, 6);
  private shadows: THREE.InstancedMesh;
  private beams: THREE.InstancedMesh;
  private targets = [0, 0, 0, 0, 0];
  private free = [0, 0, 0, 0, 0];
  private respawnT = 0;
  private q: Item[] = [];
  private m = new THREE.Matrix4();
  private e = new THREE.Euler(0, 0, 0, 'YXZ');
  private qt = new THREE.Quaternion();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3();

  constructor(scene: THREE.Scene, blobs: boolean) {
    const mat = itemMaterial();
    KINDS.forEach((k, ki) => {
      for (const name of k.models) {
        const mi = this.meshes.length;
        const mesh = new THREE.InstancedMesh(model(name), mat, k.cap);
        mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(k.cap * 3).fill(1), 3);
        mesh.castShadow = true;
        mesh.frustumCulled = false;
        mesh.count = 0;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        const pool: Item[] = [];
        for (let i = 0; i < k.cap; i++)
          pool.push({
            kind: ki, mesh: mi, slot: i, state: 0, gold: false, x: 0, z: 0, px: 0, pz: 0, lx: 0, lz: 0, lyaw: 0,
            yaw: 0, yawV: 0, roll: 0, cool: 0, attachT: 1, ox: 0, oz: 0, rx: 0, ry: 0, rz: 0, scale: 1,
          });
        this.meshes.push(mesh);
        this.pools.push(pool);
        this.byKind[ki].push(mi);
        scene.add(mesh);
      }
    });
    // Пляма-тінь під річчю: на телефоні замість справжніх тіней
    this.shadows = new THREE.InstancedMesh(
      new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x1c2636, transparent: true, opacity: 0.24, depthWrite: false }),
      260,
    );
    this.shadows.visible = blobs;
    // Стовп світла над золотими речами: видно здалеку
    this.beams = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.9, 0.9, 16, 10, 1, true).translate(0, 8, 0),
      new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }),
      24,
    );
    for (const im of [this.shadows, this.beams]) {
      im.count = 0;
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(im);
    }
  }

  spawn(kind: number, x: number, z: number, yaw: number, state: number = IS.Free): Item | null {
    const vs = this.byKind[kind];
    const start = Math.floor(Math.random() * vs.length);
    for (let k = 0; k < vs.length; k++) {
      const it = this.pools[vs[(start + k) % vs.length]].find((i) => i.state === IS.Off);
      if (!it) continue;
      Object.assign(it, { state, gold: false, x, z, px: x, pz: z, lx: x, lz: z, lyaw: yaw, yaw, yawV: 0, roll: 0, cool: 0, attachT: 1, rx: x, rz: z, ry: 0, scale: 1 });
      return it;
    }
    return null;
  }

  private spawnAt(world: World, i: number): void {
    const s = world.spots[i];
    const it = this.spawn(kindIndex(s.kinds[Math.floor(Math.random() * s.kinds.length)]), s.x, s.z, s.yaw);
    if (it) it.gold = Math.random() < GOLD_CHANCE;
  }

  fill(world: World): void {
    for (const [x, z, k] of STARTERS) this.spawn(kindIndex(k), x, z, Math.random() * 6);
    const count = [0, 0, 0, 0, 0];
    world.spots.forEach((s, i) => {
      count[s.d]++;
      if (Math.random() < 0.72) this.spawnAt(world, i);
    });
    this.targets = count.map((n) => Math.floor(n * 0.72));
  }

  /** Фізика вільних речей (ковзають, б'ються об стіни, збивають ліхтарі) + сітка для пошуку. */
  update(dt: number, g: Game): void {
    this.grid.clear();
    const free = this.free.fill(0);
    for (const pool of this.pools)
      for (const it of pool) {
        if (it.state === IS.Off) continue;
        if (it.state !== IS.Tail) {
          it.lx = it.x;
          it.lz = it.z;
          it.lyaw = it.yaw;
        }
        if (it.state === IS.Drive) this.grid.add(it.x, it.z, it);
        if (it.state !== IS.Free) continue;
        free[it.z < -79 ? D.City : it.x < -79 ? D.Port : it.x > 79 ? D.Winter : it.z > 79 ? D.Desert : D.Suburb]++;
        if (it.cool > 0) it.cool -= dt;
        let vx = it.x - it.px;
        let vz = it.z - it.pz;
        if (vx * vx + vz * vz > 1e-8 || it.yawV !== 0) {
          const f = Math.exp(-2.2 * dt);
          vx *= f;
          vz *= f;
          it.px = it.x;
          it.pz = it.z;
          it.x += vx;
          it.z += vz;
          it.yaw += it.yawV * dt;
          it.yawV *= Math.exp(-2.5 * dt);
          if (Math.abs(it.yawV) < 0.05) it.yawV = 0;
          it.roll *= Math.exp(-4 * dt);
          const k = KINDS[it.kind];
          const n = g.world.contacts(it.x, it.z, k.r);
          for (let c = 0; c < n; c++) {
            const ct = CONTACTS[c];
            it.x += ct.nx * ct.pen;
            it.z += ct.nz * ct.pen;
            const vn = vx * ct.nx + vz * ct.nz;
            if (vn < 0) {
              vx -= 1.4 * vn * ct.nx;
              vz -= 1.4 * vn * ct.nz;
            }
            it.px = it.x - vx;
            it.pz = it.z - vz;
          }
          if (vx * vx + vz * vz > dt * dt) {
            const slow = g.props.collide(it.x, it.z, k.r, vx / dt, vz / dt, g);
            it.x += g.props.pushX;
            it.z += g.props.pushZ;
            it.px = it.x - vx * slow;
            it.pz = it.z - vz * slow;
          }
        }
        this.grid.add(it.x, it.z, it);
      }
    this.respawnT -= dt;
    if (this.respawnT <= 0) {
      this.respawnT = 0.35;
      this.respawn(g);
    }
  }

  /** Нові речі з'являються там, де їх зараз не видно, щоб місто не порожніло. */
  private respawn(g: Game): void {
    const { spots, open } = g.world;
    for (let tries = 0; tries < 10; tries++) {
      const i = Math.floor(Math.random() * spots.length);
      const s = spots[i];
      if (!open[s.d] || this.free[s.d] >= this.targets[s.d] || g.seen(s.x, s.z, 6)) continue;
      if (this.grid.query(s.x, s.z, 4, this.q).some((o) => Math.hypot(o.x - s.x, o.z - s.z) < 3.5)) continue;
      this.spawnAt(g.world, i);
      return;
    }
  }

  /** Коло, що рухається зі швидкістю (vx, vz) м/с, розштовхує вільні речі. */
  pushFree(x: number, z: number, r: number, vx: number, vz: number, dt: number): void {
    for (const it of this.grid.query(x, z, r + 2, this.q)) {
      if (it.state !== IS.Free) continue;
      const k = KINDS[it.kind];
      const dx = it.x - x;
      const dz = it.z - z;
      const rr = r + k.r;
      const d2 = dx * dx + dz * dz;
      if (d2 >= rr * rr) continue;
      const d = Math.sqrt(d2) || 1e-3;
      const nx = dx / d;
      const nz = dz / d;
      const pen = rr - d;
      it.x += nx * pen;
      it.z += nz * pen;
      const vn = vx * nx + vz * nz;
      let cvx = (it.x - it.px) / dt;
      let cvz = (it.z - it.pz) / dt;
      const cn = cvx * nx + cvz * nz;
      if (vn > cn) {
        cvx += nx * (vn - cn) * 0.9;
        cvz += nz * (vn - cn) * 0.9;
      }
      it.px = it.x - cvx * dt;
      it.pz = it.z - cvz * dt;
      it.yawV += (Math.random() - 0.5) * Math.max(0, vn) * 0.4;
    }
  }

  /** Найближча вільна річ (для стрілки-підказки). */
  nearest(x: number, z: number, max: number, ok?: (it: Item) => boolean): Item | null {
    let best: Item | null = null;
    let bd = max * max;
    for (const pool of this.pools)
      for (const it of pool) {
        if (it.state !== IS.Free || (ok && !ok(it))) continue;
        const d = (it.x - x) ** 2 + (it.z - z) ** 2;
        if (d < bd) {
          bd = d;
          best = it;
        }
      }
    return best;
  }

  sync(a: number, v: View): void {
    let blobs = 0;
    let beams = 0;
    this.pools.forEach((pool, mi) => {
      const mesh = this.meshes[mi];
      const col = mesh.instanceColor!.array;
      let n = 0;
      for (const it of pool) {
        if (it.state === IS.Off) continue;
        if (it.state !== IS.Press) {
          let x = lerp(it.lx, it.x, a);
          let z = lerp(it.lz, it.z, a);
          let y = groundY(x, z);
          if (it.state === IS.Tail && it.attachT < 1) {
            // гак підхоплює річ і переносить її дугою за машину
            const s = smooth(it.attachT);
            x = lerp(it.ox, x, s);
            z = lerp(it.oz, z, s);
            y += Math.sin(Math.PI * s) * 3;
          }
          it.rx = x;
          it.ry = y;
          it.rz = z;
        }
        const k = KINDS[it.kind];
        if (it.rx < v.x0 - k.half || it.rx > v.x1 + k.half || it.rz < v.z0 - k.half || it.rz > v.z1 + k.half) continue;
        this.e.set(0, it.lyaw + wrapAngle(it.yaw - it.lyaw) * a, it.roll);
        this.qt.setFromEuler(this.e);
        this.m.compose(this.p.set(it.rx, it.ry, it.rz), this.qt, this.s.setScalar(it.scale));
        mesh.setMatrixAt(n, this.m);
        col[n * 3] = it.gold ? 2 : 1;
        n++;
        if (it.state === IS.Press) continue;
        if (this.shadows.visible && blobs < 260) {
          this.m.compose(this.p.set(it.rx, groundY(it.rx, it.rz) + 0.07, it.rz), this.qt, this.s.set(k.r * 1.1, 1, Math.max(k.half, k.r) * 1.12));
          this.shadows.setMatrixAt(blobs++, this.m);
        }
        if (it.gold && it.state === IS.Free && beams < 24) {
          this.m.makeTranslation(it.rx, 0, it.rz);
          this.beams.setMatrixAt(beams++, this.m);
        }
      }
      mesh.count = n;
      if (n) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor!.needsUpdate = true;
      }
    });
    this.shadows.count = blobs;
    this.beams.count = beams;
    if (blobs) this.shadows.instanceMatrix.needsUpdate = true;
    if (beams) this.beams.instanceMatrix.needsUpdate = true;
  }
}
