// Малюнок троса: провисає, коли вільний; натягнутий — рівний, тоншає, червоніє й тремтить; порваний — хльостає кінцями.
import * as THREE from 'three';
import { IS, KINDS, type Item } from './items';
import type { Game } from './main';
import { HITCH_BACK } from './tail';
import { clamp } from './util';

const SEG = 4;
const MAX = 360;
const BASE = new THREE.Color(0x4a3524);
const HOT = new THREE.Color(0xff3a1c);

interface Whip {
  /** Чий кінець теліпається: річ (ніс чи корма) або машина. */
  it: Item | null;
  front: boolean;
  t: number;
  side: number;
}

export class Ropes {
  private mesh: THREE.InstancedMesh;
  private whips: Whip[] = [];
  private n = 0;
  private d = new THREE.Object3D();
  private c = new THREE.Color();
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private p = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5), new THREE.MeshLambertMaterial(), MAX);
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, BASE);
    this.mesh.count = 0;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.mesh);
  }

  /** Трос луснув між prev (null — машина) і lost. */
  snap(prev: Item | null, lost: Item): void {
    const side = Math.random() < 0.5 ? -1 : 1;
    this.whips.push({ it: prev, front: false, t: 0, side }, { it: lost, front: true, t: 0, side: -side });
  }

  private seg(from: THREE.Vector3, to: THREE.Vector3, w: number): void {
    if (this.n >= MAX) return;
    const d = this.d;
    d.position.copy(from);
    d.lookAt(to);
    d.scale.set(w, w, from.distanceTo(to) + 0.03);
    d.updateMatrix();
    this.mesh.setMatrixAt(this.n, d.matrix);
    this.mesh.setColorAt(this.n++, this.c);
  }

  /** Гак машини або речі там, де вона зараз намальована. */
  private hook(g: Game, it: Item | null, front: boolean, out: THREE.Vector3): number {
    if (!it) {
      const m = g.car.mesh;
      const h = m.rotation.y;
      out.set(m.position.x - Math.sin(h) * HITCH_BACK, m.position.y + 1.5, m.position.z - Math.cos(h) * HITCH_BACK);
      return h + Math.PI;
    }
    const k = KINDS[it.kind];
    const hh = k.half * (front ? 0.95 : -0.95);
    out.set(it.rx + Math.sin(it.yaw) * hh, it.ry + k.hitchY, it.rz + Math.cos(it.yaw) * hh);
    return front ? it.yaw : it.yaw + Math.PI;
  }

  sync(dt: number, g: Game): void {
    this.n = 0;
    const { a, b, p } = this;
    let prev: Item | null = null;
    for (const it of g.tail.links) {
      this.hook(g, prev, false, a);
      this.hook(g, it, true, b);
      prev = it;
      if (!g.seen(b.x, b.z, 3)) continue;
      const s = it.strain;
      this.c.copy(BASE).lerp(HOT, clamp(s * 1.3, 0, 1));
      const sag = clamp((g.t.gap + 0.15 - Math.hypot(b.x - a.x, b.z - a.z)) * 0.8, 0, 0.5) * (1 - s);
      const w = 0.13 * (1 - 0.4 * s);
      const x0 = a.x;
      const y0 = a.y;
      const z0 = a.z;
      for (let k = 1; k <= SEG; k++) {
        const f = k / SEG;
        const bow = 4 * f * (1 - f);
        const shake = s > 0.15 ? (Math.random() - 0.5) * 0.22 * s * bow : 0;
        p.set(x0 + (b.x - x0) * f + shake, Math.max(0.1, y0 + (b.y - y0) * f - sag * bow + shake), z0 + (b.z - z0) * f + shake);
        this.seg(a, p, w);
        a.copy(p);
      }
    }
    this.c.copy(BASE);
    for (let i = this.whips.length - 1; i >= 0; i--) {
      const q = this.whips[i];
      q.t += dt / 0.55;
      if (q.t >= 1 || (q.it && q.it.state === IS.Off)) {
        this.whips.splice(i, 1);
        continue;
      }
      // кінець закручується батогом і коротшає
      let yaw = this.hook(g, q.it, q.front, a) + Math.sin(q.t * 14) * 1.3 * (1 - q.t) * q.side;
      const len = 0.75 * (1 - q.t * 0.7);
      for (let k = 0; k < SEG; k++) {
        yaw += q.side * (0.35 + q.t * 1.1);
        p.set(a.x + Math.sin(yaw) * len, Math.max(0.12, a.y + (0.5 - q.t * 1.5) * len), a.z + Math.cos(yaw) * len);
        this.seg(a, p, 0.11);
        a.copy(p);
      }
    }
    this.mesh.count = this.n;
    if (!this.n) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}
