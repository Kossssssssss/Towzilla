// Перехожі: гуляють тротуарами довкола кварталів і смішно відстрибують від машини. Нікого не збиваємо.
import * as THREE from 'three';
import { model } from './assets';
import { BLOCK, CURB, N, blockStart, districtAt } from './layout';
import type { View } from './items';

const MODELS = ['ped_a', 'ped_b', 'ped_c', 'ped_d'];
const PER_BLOCK = [2, 3, 2, 2, 0];
const INSET = 1.7;
const SIDE = BLOCK - INSET * 2;

interface Ped {
  m: number;
  x0: number;
  z0: number;
  u: number; // шлях по периметру
  dir: number;
  ox: number; // відстрибнув від тротуару
  oz: number;
  vx: number;
  vz: number;
  hop: number;
  t: number;
  x: number;
  z: number;
  yaw: number;
}

export class Peds {
  private list: Ped[] = [];
  private meshes: THREE.InstancedMesh[];
  private d = new THREE.Object3D();

  constructor(scene: THREE.Scene, mat: THREE.Material) {
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        if (i === 3 && j === 3) continue;
        const x0 = blockStart(i);
        const z0 = blockStart(j);
        for (let k = 0; k < PER_BLOCK[districtAt(x0 + 17, z0 + 17)]; k++)
          this.list.push({
            m: Math.floor(Math.random() * MODELS.length), x0: x0 + INSET, z0: z0 + INSET, u: Math.random() * SIDE * 4,
            dir: Math.random() < 0.5 ? -1 : 1, ox: 0, oz: 0, vx: 0, vz: 0, hop: 0, t: Math.random() * 9, x: 0, z: 0, yaw: 0,
          });
      }
    this.meshes = MODELS.map((name, i) => {
      const im = new THREE.InstancedMesh(model(name), mat, Math.max(1, this.list.filter((p) => p.m === i).length));
      im.castShadow = true;
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(im);
      return im;
    });
  }

  /** Усе в кадрі малювання: на фізику перехожі не впливають. scare(x, z) — зойк. */
  sync(dt: number, v: View, car: { x: number; z: number; vx: number; vz: number }, scare: (x: number, z: number) => void): void {
    const n = MODELS.map(() => 0);
    const fast = Math.hypot(car.vx, car.vz);
    for (const p of this.list) {
      p.t += dt;
      const away = p.hop > 0 || p.ox * p.ox + p.oz * p.oz > 0.2;
      if (!away) p.u = (p.u + p.dir * 1.3 * dt + SIDE * 4) % (SIDE * 4);
      const s = Math.floor(p.u / SIDE);
      const q = p.u - s * SIDE;
      const bx = p.x0 + (s === 0 ? q : s === 1 ? SIDE : s === 2 ? SIDE - q : 0);
      const bz = p.z0 + (s === 0 ? 0 : s === 1 ? q : s === 2 ? SIDE : SIDE - q);
      p.x = bx + p.ox;
      p.z = bz + p.oz;
      if (p.x < v.x0 || p.x > v.x1 || p.z < v.z0 || p.z > v.z1) {
        p.ox = p.oz = p.hop = 0;
        continue;
      }
      let dx = p.x - car.x;
      let dz = p.z - car.z;
      const d = Math.hypot(dx, dz) || 1;
      if (fast > 4 && d < 7 && p.hop <= 0) {
        // стрибок убік від траєкторії машини
        const side = Math.sign(dx * car.vz - dz * car.vx) || 1;
        dx = dx / d + ((car.vz / fast) * side) * 1.4;
        dz = dz / d - ((car.vx / fast) * side) * 1.4;
        const L = Math.hypot(dx, dz) || 1;
        p.vx = (dx / L) * 8;
        p.vz = (dz / L) * 8;
        p.hop = 0.55;
        if (Math.random() < 0.35) scare(p.x, p.z);
      }
      if (p.hop > 0) {
        p.hop -= dt;
        p.ox += p.vx * dt;
        p.oz += p.vz * dt;
        p.yaw = Math.atan2(-p.vx, -p.vz);
      } else if (away) {
        const L = Math.hypot(p.ox, p.oz);
        const k = Math.min(1, (2.2 * dt) / L);
        p.yaw = Math.atan2(-p.ox, -p.oz);
        p.ox -= p.ox * k;
        p.oz -= p.oz * k;
      } else p.yaw = [Math.PI / 2, 0, -Math.PI / 2, Math.PI][s] + (p.dir < 0 ? Math.PI : 0);
      const o = this.d;
      const hop = p.hop > 0 ? Math.sin((1 - p.hop / 0.55) * Math.PI) * 1.4 : Math.abs(Math.sin(p.t * 7)) * 0.1;
      o.position.set(p.x, CURB + hop, p.z);
      o.rotation.set(0, p.yaw, p.hop > 0 ? Math.sin(p.t * 30) * 0.3 : Math.sin(p.t * 7) * 0.07);
      o.updateMatrix();
      this.meshes[p.m].setMatrixAt(n[p.m]++, o.matrix);
    }
    this.meshes.forEach((m, i) => {
      m.count = n[i];
      if (n[i]) m.instanceMatrix.needsUpdate = true;
    });
  }
}
