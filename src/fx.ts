// «Соковитість»: уламки, дим, монети, що летять до машини, сліди шин, сніг, спливаючі «+$».
import * as THREE from 'three';
import { groundY } from './layout';

const N = 600;
const COINS = 110;
const SKIDS = 420;
const FLAKES = 260;

interface P {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  life: number; max: number; size: number; grav: number; seed: number;
  r: number; g: number; b: number;
}
interface FloatText {
  el: HTMLDivElement;
  x: number;
  y: number;
  z: number;
  t: number;
  on: boolean;
}
interface Coin {
  on: boolean;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  t: number;
  value: number;
}

export class Fx {
  shake = 0;
  private mesh: THREE.InstancedMesh;
  private ps: P[] = [];
  private coinMesh: THREE.InstancedMesh;
  private coins: Coin[] = Array.from({ length: COINS }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, value: 0 }));
  private skid: THREE.InstancedMesh;
  private skidN = 0;
  private flakes: THREE.InstancedMesh;
  private snow = 0;
  private d = new THREE.Object3D();
  private c = new THREE.Color();
  private texts: FloatText[] = [];
  private fountains: { x: number; z: number; t: number }[] = [];
  private v = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    const inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number, count = 0) => {
      const im = new THREE.InstancedMesh(g, m, n);
      im.frustumCulled = false;
      im.count = count;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(im);
      return im;
    };
    this.mesh = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), N);
    this.mesh.setColorAt(0, this.c.set(0xffffff));
    this.coinMesh = inst(new THREE.CylinderGeometry(0.42, 0.42, 0.13, 10).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xffc928, emissive: 0x8a5a00 }), COINS);
    this.skid = inst(
      new THREE.PlaneGeometry(0.34, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x23262b, transparent: true, opacity: 0.28, depthWrite: false }),
      SKIDS,
    );
    this.flakes = inst(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshBasicMaterial({ color: 0xffffff }), FLAKES);
    for (let i = 0; i < 26; i++) {
      const el = document.createElement('div');
      el.className = 'ft';
      el.style.display = 'none';
      document.body.appendChild(el);
      this.texts.push({ el, x: 0, y: 0, z: 0, t: 0, on: false });
    }
  }

  /** grav < 0 — дим: піднімається й росте. */
  emit(x: number, y: number, z: number, color: number, n: number, spd: number, up: number, size = 0.3, grav = 22, life = 0.9): void {
    this.c.set(color);
    for (let k = 0; k < n; k++) {
      if (this.ps.length >= N) this.ps.shift();
      const a = Math.random() * Math.PI * 2;
      const s = spd * (0.4 + 0.6 * Math.random());
      const L = life * (0.7 + Math.random() * 0.6);
      this.ps.push({
        x, y, z, vx: Math.cos(a) * s, vy: up * (0.5 + Math.random() * 0.5), vz: Math.sin(a) * s,
        life: L, max: L, size: size * (0.7 + Math.random() * 0.6), grav, seed: Math.random() * 6, r: this.c.r, g: this.c.g, b: this.c.b,
      });
    }
  }

  confetti(x: number, y: number, z: number): void {
    for (const c of [0xe5533d, 0x3d7fd9, 0xf6c33b, 0x7cc45e, 0xf29bb5]) this.emit(x, y, z, c, 5, 7, 8, 0.28, 9, 1.8);
  }

  blast(x: number, z: number): void {
    this.emit(x, 1, z, 0xffa02e, 18, 10, 12, 0.6, 20, 0.7);
    this.emit(x, 1, z, 0xffe08a, 12, 7, 9, 0.45, 12, 0.5);
    this.emit(x, 1, z, 0x4a4a4a, 12, 4, 5, 0.9, -2, 1.2);
  }

  fountain(x: number, z: number): void {
    this.fountains.push({ x, z, t: 0 });
  }

  /** Монети вилітають і летять до машини. Повертає те, що не вмістилось (зарахувати одразу). */
  dropCoins(x: number, z: number, total: number): number {
    const n = Math.min(6, Math.max(1, Math.round(Math.sqrt(total))));
    let left = Math.round(total);
    for (let k = 0; k < n; k++) {
      const c = this.coins.find((q) => !q.on);
      if (!c) return left;
      const value = k === n - 1 ? left : Math.round(total / n);
      left -= value;
      const a = Math.random() * 6.28;
      const s = 2 + Math.random() * 4;
      Object.assign(c, { on: true, x, y: 1, z, vx: Math.cos(a) * s, vy: 8 + Math.random() * 4, vz: Math.sin(a) * s, t: 0, value });
    }
    return 0;
  }

  /** Слід шин від (x0, z0) до (x1, z1). */
  skidMark(x0: number, z0: number, x1: number, z1: number): void {
    const L = Math.hypot(x1 - x0, z1 - z0);
    if (L < 0.05 || L > 4) return;
    const d = this.d;
    const x = (x0 + x1) / 2;
    const z = (z0 + z1) / 2;
    d.position.set(x, groundY(x, z) + 0.075, z);
    d.rotation.set(0, Math.atan2(x1 - x0, z1 - z0), 0);
    d.scale.set(1, 1, L + 0.1);
    d.updateMatrix();
    this.skid.setMatrixAt(this.skidN % SKIDS, d.matrix);
    this.skidN++;
    this.skid.count = Math.min(SKIDS, this.skidN);
    this.skid.instanceMatrix.needsUpdate = true;
  }

  text(x: number, y: number, z: number, s: string, color = '#ffd23f'): void {
    const f = this.texts.find((q) => !q.on) ?? this.texts.reduce((a, b) => (b.t > a.t ? b : a));
    Object.assign(f, { x, y, z, t: 0, on: true });
    f.el.textContent = s;
    f.el.style.color = color;
    f.el.style.display = 'block';
  }

  update(dt: number, cam: THREE.Camera, car: { x: number; z: number }, snowing: boolean, time: number, take: (v: number) => void): void {
    for (let i = this.fountains.length - 1; i >= 0; i--) {
      const f = this.fountains[i];
      f.t += dt;
      this.emit(f.x, 0.8, f.z, 0x6ec6ff, 2, 1.2, 10, 0.22, 22, 0.9);
      if (f.t > 2.5) this.fountains.splice(i, 1);
    }
    const d = this.d;
    // ---------------- уламки й дим
    const col = this.mesh.instanceColor!.array;
    let n = 0;
    this.ps = this.ps.filter((p) => (p.life -= dt) > 0);
    for (const p of this.ps) {
      p.vy -= p.grav * dt;
      if (p.grav < 0) {
        const f = Math.exp(-2 * dt);
        p.vx *= f;
        p.vz *= f;
        p.vy *= f;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.grav > 0 && p.y < 0.12) {
        p.y = 0.12;
        p.vy *= -0.3;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
      const k = p.life / p.max;
      d.position.set(p.x, p.y, p.z);
      d.rotation.set(p.seed + k * 4, p.seed * 2, 0);
      d.scale.setScalar(p.size * (p.grav < 0 ? (1 + (1 - k) * 0.9) * Math.min(1, k * 2) : Math.min(1, k * 3)));
      d.updateMatrix();
      this.mesh.setMatrixAt(n, d.matrix);
      col[n * 3] = p.r;
      col[n * 3 + 1] = p.g;
      col[n * 3 + 2] = p.b;
      n++;
    }
    this.mesh.count = n;
    if (n) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.mesh.instanceColor!.needsUpdate = true;
    }
    // ---------------- монети
    n = 0;
    for (const c of this.coins) {
      if (!c.on) continue;
      c.t += dt;
      if (c.t < 0.4) {
        c.vy -= 26 * dt;
        c.y = Math.max(0.5, c.y + c.vy * dt);
        c.x += c.vx * dt;
        c.z += c.vz * dt;
      } else {
        const dx = car.x - c.x;
        const dz = car.z - c.z;
        const L = Math.hypot(dx, dz);
        const s = (26 + (c.t - 0.4) * 60) * dt;
        if (L < 1.6 + s || c.t > 4) {
          c.on = false;
          take(c.value);
          continue;
        }
        c.x += (dx / L) * s;
        c.z += (dz / L) * s;
        c.y += (1.6 - c.y) * Math.min(1, 8 * dt);
      }
      d.position.set(c.x, c.y, c.z);
      d.rotation.set(0, c.t * 12, 0);
      d.scale.setScalar(1);
      d.updateMatrix();
      this.coinMesh.setMatrixAt(n++, d.matrix);
    }
    this.coinMesh.count = n;
    if (n) this.coinMesh.instanceMatrix.needsUpdate = true;
    // ---------------- сніг довкола камери
    this.snow += ((snowing ? 1 : 0) - this.snow) * Math.min(1, 1.5 * dt);
    const fl = Math.floor(FLAKES * this.snow);
    for (let i = 0; i < fl; i++) {
      const w = 70;
      const px = i * 37.7 + Math.sin(time + i) * 1.5 + time * 1.5;
      const pz = i * 61.3;
      const wrap = (v: number, o: number) => ((((v - o) % w) + w) % w) - w / 2 + o;
      d.position.set(wrap(px, car.x), 26 - ((time * (4 + (i % 5)) + i * 7.1) % 26), wrap(pz, car.z));
      d.rotation.set(i, time + i, 0);
      d.scale.setScalar(0.7 + (i % 4) * 0.25);
      d.updateMatrix();
      this.flakes.setMatrixAt(i, d.matrix);
    }
    this.flakes.count = fl;
    if (fl) this.flakes.instanceMatrix.needsUpdate = true;
    // ---------------- написи
    for (const f of this.texts) {
      if (!f.on) continue;
      f.t += dt;
      if (f.t > 1.1) {
        f.on = false;
        f.el.style.display = 'none';
        continue;
      }
      this.v.set(f.x, f.y + f.t * 3, f.z).project(cam);
      const sx = ((this.v.x + 1) / 2) * innerWidth;
      const sy = ((1 - this.v.y) / 2) * innerHeight;
      const pop = f.t < 0.15 ? 0.6 + (f.t / 0.15) * 0.6 : 1.2 - Math.min(0.2, f.t - 0.15);
      f.el.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -50%) scale(${pop})`;
      f.el.style.opacity = String(1 - Math.max(0, (f.t - 0.7) / 0.4));
    }
    this.shake *= Math.exp(-7 * dt);
  }
}
