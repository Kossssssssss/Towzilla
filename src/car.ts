// Машина гравця: аркадна модель «куди показав, туди й їде».
// Кермо саме наводиться на потрібний напрямок, на крутому повороті машина сама пригальмовує,
// зчеплення гасить бічну швидкість, у дрифті — майже ні (занос і замах хвостом).
import * as THREE from 'three';
import { model } from './assets';
import type { Tuning } from './config';
import { TRUCKS, type Stats, type TruckId } from './economy';
import { clamp, lerp, smooth, wrapAngle } from './util';

export interface Control {
  /** Куди їхати (кут у світі) і наскільки сильно 0..1. */
  dir: number;
  mag: number;
  drift: boolean;
  nitro: boolean;
}

/** Корпус як два кола: [зсув уздовж, радіус]. */
export const CAR_CIRCLES: [number, number][] = [
  [1.3, 1.15],
  [-1.25, 1.15],
];

export class Car {
  x = 0;
  z = 0;
  h = 0;
  vx = 0;
  vz = 0;
  vF = 0;
  vL = 0;
  w = 0;
  /** Заряд нітро 0..1 і чи горить зараз. */
  nitro = 1;
  boosting = false;
  mesh = new THREE.Group();
  hover = false;
  private ox = 0;
  private oz = 0;
  private oh = 0;
  private body = new THREE.Group();
  private front: THREE.Object3D[] = [];
  private wheels: { m: THREE.Mesh; r: number }[] = [];
  private spin = 0;
  private lastVF = 0;
  private pitch = 0;
  private y = 0;
  private vy = 0;
  private kickT = 1;

  constructor(private mat: THREE.Material) {
    this.mesh.add(this.body);
  }

  place(x: number, z: number, h: number): void {
    Object.assign(this, { x, z, h, ox: x, oz: z, oh: h, vx: 0, vz: 0, w: 0 });
  }

  setTruck(id: TruckId): void {
    const def = TRUCKS.find((t) => t.id === id) ?? TRUCKS[0];
    this.mesh.clear();
    this.body.clear();
    this.mesh.add(this.body);
    this.front = [];
    this.wheels = [];
    const add = (name: string) => {
      const m = new THREE.Mesh(model(name), this.mat);
      m.castShadow = true;
      return m;
    };
    this.body.add(add(id));
    this.hover = !def.wheels.length;
    for (const [x, z, r, big] of def.wheels) {
      const w = add(big ? 'wheel_big' : 'wheel');
      const pivot = new THREE.Group();
      pivot.position.set(x, r, z);
      pivot.add(w);
      this.mesh.add(pivot);
      this.wheels.push({ m: w, r });
      if (z > 0) this.front.push(pivot);
    }
  }

  /** Підскок: зачепив річ, купив прокачку, переїхав бордюр. */
  kick(v = 3): void {
    this.vy = Math.max(this.vy, v);
    this.kickT = 0;
  }

  update(dt: number, t: Tuning, s: Stats, mf: number, c: Control, slip: number): void {
    this.ox = this.x;
    this.oz = this.z;
    this.oh = this.h;
    const fx = Math.sin(this.h);
    const fz = Math.cos(this.h);
    let vF = this.vx * fx + this.vz * fz;
    let vL = this.vx * fz - this.vz * fx;

    // нітро: кнопка тримається, заряд тане; порожній має набратись хоч трохи
    if (c.nitro && this.nitro > (this.boosting ? 0 : 0.15) && c.mag > 0) {
      this.boosting = true;
      this.nitro = Math.max(0, this.nitro - dt / s.nitroTime);
      if (!this.nitro) this.boosting = false;
    } else this.boosting = false;

    const heavy = 1 / Math.sqrt(mf);
    const top = Math.max(9, s.maxSpeed * heavy) * (this.boosting ? s.nitroPow : 1);
    const acc = Math.max(10, s.accel * lerp(heavy, 1, 0.3)) * (this.boosting ? 2.2 : 1);

    let diff = 0;
    if (c.mag > 0) {
      diff = wrapAngle(c.dir - this.h);
      const ad = Math.abs(diff);
      // прямо — повний газ; що крутіше — скидаємо швидкість, щоб не кружляти довкола цілі
      const want = top * c.mag * (c.drift ? Math.max(0.6, Math.cos(diff)) : lerp(1, 0.2, smooth(clamp((ad - 0.35) / 1.05, 0, 1))));
      if (vF < want) vF = Math.min(want, vF + acc * dt);
      else vF += (want - vF) * Math.min(1, (ad > 0.6 ? 6 : 1.6) * dt);
    } else {
      vF *= Math.exp(-1.7 * dt);
      if (Math.abs(vF) < 0.15) vF = 0;
    }

    // кермо: швидко наводиться й не коливається
    const sp = Math.abs(vF);
    const maxW = t.turn * (c.drift ? 1.35 : 1) * lerp(0.75, 1, clamp(sp / 7, 0, 1)) * lerp(1, 0.82, clamp((sp - 20) / 20, 0, 1));
    const wantW = c.mag > 0 ? clamp(diff * 7, -maxW, maxW) : 0;
    this.w += (wantW - this.w) * Math.min(1, 14 * dt);
    this.h = wrapAngle(this.h + this.w * dt);

    // на великій швидкості крутий поворот сам зривається в легкий занос
    const hard = clamp((Math.abs(this.w) - 2) / 1.5, 0, 1) * clamp((sp - 14) / 10, 0, 1);
    const grip = (c.drift ? t.driftGrip : lerp(t.grip, t.grip * 0.45, hard)) * slip;
    vL *= Math.exp(-grip * dt);
    // занос не з'їдає швидкість повністю: частина бічної переходить уперед
    if (c.drift) vF += Math.abs(vL) * 0.35 * dt;

    this.vx = fx * vF + fz * vL;
    this.vz = fz * vF - fx * vL;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.vF = vF;
    this.vL = vL;
  }

  get drifting(): boolean {
    return Math.abs(this.vL) > 4.5 && Math.abs(this.vF) > 4;
  }

  /** a — частка кроку фізики між кадрами: рух плавний і на 144 Гц. */
  sync(dt: number, a: number, ground: number, time: number): void {
    const m = this.mesh;
    m.position.x = lerp(this.ox, this.x, a);
    m.position.z = lerp(this.oz, this.z, a);
    const h = this.oh + wrapAngle(this.h - this.oh) * a;
    m.rotation.y = h;
    // пружина: бордюри й підскоки
    const base = this.hover ? ground + 0.45 + Math.sin(time * 3) * 0.12 : ground;
    if (this.y > base + 0.01 || this.vy > 0) {
      this.vy -= 30 * dt;
      this.y += this.vy * dt;
      if (this.y <= base) {
        this.y = base;
        this.vy = 0;
      }
    } else this.y += (base - this.y) * Math.min(1, 20 * dt);
    m.position.y = this.y;

    const b = this.body;
    const roll = clamp(-this.vL * 0.028 - this.w * clamp(this.vF / 20, -1, 1) * 0.035, -0.18, 0.18);
    b.rotation.z += (roll * (this.hover ? 2 : 1) - b.rotation.z) * Math.min(1, 9 * dt);
    const acc = dt > 0 ? (this.vF - this.lastVF) / dt : 0;
    this.lastVF = this.vF;
    this.pitch += (clamp(-acc * 0.0035, -0.1, 0.1) - this.pitch) * Math.min(1, 8 * dt);
    b.rotation.x = this.pitch;
    this.kickT = Math.min(1, this.kickT + dt * 3.5);
    const sq = Math.sin(this.kickT * Math.PI) * 0.12;
    b.scale.set(1 + sq, 1 - sq, 1 + sq);
    this.spin += this.vF * dt;
    for (const w of this.wheels) w.m.rotation.x = this.spin / w.r;
    for (const p of this.front) p.rotation.y = clamp(this.w * 0.2, -0.55, 0.55);
  }
}
