// Світ: земля районів, квартали (blocks.ts), краї мапи, паркани між районами й ворота з ціною.
// Кожен квартал — один меш, тож камера відсікає все, чого не видно.
import * as THREE from 'three';
import * as blocks from './blocks';
import { D, DISTRICTS, fmt } from './economy';
import { Geo } from './geo';
import { t, type Key } from './i18n';
import { BLOCK, EDGE, HALF, N, START, STARTERS, blockStart, districtAt, type PropId } from './layout';
import * as P from './palette';
import { CONTACTS, Grid, circleBox, nextStamp, rng, type Box } from './util';

export interface PropPlace {
  type: PropId;
  x: number;
  z: number;
  yaw: number;
}
export interface Spot {
  x: number;
  z: number;
  yaw: number;
  kinds: string[];
  d: number;
}
export interface Gate {
  d: number;
  x: number;
  z: number;
  /** Куди ставати, щоб платити (з боку передмістя). */
  px: number;
  pz: number;
  sign: THREE.Sprite;
  pad: THREE.Mesh;
}
interface Wall {
  a: number;
  b: number;
  box: Box;
  mesh: THREE.Mesh;
  t: number; // 0 — стоїть, 1 — під землею
}

export class World implements blocks.Site {
  grid = new Grid<Box>(HALF + 8, 8);
  props: PropPlace[] = [];
  spots: Spot[] = [];
  gates: Gate[] = [];
  g = new Geo();
  r = rng(11);
  private walls: Wall[] = [];
  private buf: Box[] = [];

  constructor(
    private scene: THREE.Scene,
    private mat: THREE.Material,
    readonly open: boolean[],
  ) {
    this.ground();
    const gen = [blocks.suburb, blocks.city, blocks.port, blocks.winter, blocks.desert];
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x0 = blockStart(i);
        const z0 = blockStart(j);
        if (i === 3 && j === 3) blocks.yard(this);
        else gen[districtAt(x0 + BLOCK / 2, z0 + BLOCK / 2)](this, x0, z0, i, j);
        this.flush();
      }
    for (let k = 0; k <= N; k++)
      for (const v of [true, false]) {
        blocks.road(this, k, v);
        this.flush(false);
      }
    this.horizon();
    this.borders();
    this.spots = this.spots.filter((s) => STARTERS.every(([x, z]) => Math.hypot(x - s.x, z - s.z) > 5) && Math.hypot(s.x - START.x, s.z - START.z) > 16);
  }

  private flush(shadow = true): void {
    if (this.g.empty) return;
    const m = new THREE.Mesh(this.g.build(), this.mat);
    m.castShadow = shadow;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    this.scene.add(m);
  }

  /** Контакти кола зі стінами й будинками → CONTACTS[0..n). */
  contacts(x: number, z: number, r: number): number {
    const s = nextStamp();
    let n = 0;
    for (const b of this.grid.query(x, z, r, this.buf)) {
      if (b.stamp === s || b.off) continue;
      b.stamp = s;
      if (circleBox(x, z, r, b, CONTACTS[n])) if (++n === CONTACTS.length) break;
    }
    return n;
  }

  solid(minX: number, maxX: number, minZ: number, maxZ: number): Box {
    const b: Box = { minX, maxX, minZ, maxZ, stamp: 0, off: false };
    this.grid.addBox(b, b);
    return b;
  }
  prop(type: PropId, x: number, z: number, yaw = 0): void {
    this.props.push({ type, x, z, yaw });
  }
  spot(x: number, z: number, kinds: string[], yaw = this.r() * 6.28): void {
    this.spots.push({ x, z, yaw, kinds, d: districtAt(x, z) });
  }

  // ------------------------------------------------------------ земля
  private ground(): void {
    const F = 900;
    const E = EDGE;
    const H = HALF;
    const plane = (x0: number, x1: number, z0: number, z1: number, y: number, c: number) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2),
        new THREE.MeshLambertMaterial({ color: c }),
      );
      m.receiveShadow = true;
      this.scene.add(m);
    };
    plane(-E, E, -E, E, 0, P.ZONE[0].road);
    plane(-H, H, -H, -E, 0, P.ZONE[1].road);
    plane(-H, -E, -E, H, 0, P.ZONE[2].road);
    plane(E, H, -E, H, 0, P.ZONE[3].road);
    plane(-E, E, E, H, 0, P.ZONE[4].road);
    plane(-F, F, -F, -E, -0.3, P.ZONE[1].far);
    plane(-F, -E, -E, F, -0.3, P.SEA);
    plane(E, F, -E, F, -0.3, P.ZONE[3].far);
    plane(-E, E, E, F, -0.3, P.ZONE[4].far);
    plane(-H - 9, -H, -E, H, -0.1, P.SAND);
  }

  // ------------------------------------------------------------ те, що видно за краєм мапи
  private horizon(): void {
    const H = HALF;
    const { g, r } = this;
    this.solid(-H - 4, H + 4, -H - 4, -H);
    this.solid(-H - 4, H + 4, H, H + 4);
    this.solid(-H - 4, -H, -H, H);
    this.solid(H, H + 4, -H, H);
    for (let k = 0; k < 2 * H; k += 4) {
      const c = Math.floor(k / 4) % 2 ? 0xffffff : P.RED;
      const p = -H + k + 2;
      for (const q of [-H - 0.3, H + 0.3]) {
        g.box(4, 0.9, 0.5, p, 0.45, q, c);
        g.box(0.5, 0.9, 4, q, 0.45, p, c);
      }
    }
    this.flush();
    // північ: хмарочоси
    for (let k = 0; k < 34; k++) {
      const x = -H + 5 + k * 10.6;
      const h = 14 + r() * 34;
      const z = -H - 14 - r() * 14;
      g.box(9, h, 9, x, h / 2, z, P.BUILDINGS[Math.floor(r() * P.BUILDINGS.length)]);
      for (let f = 0; f < h / 4 - 1; f++) g.quad(7.4, 1.5, x, 3 + f * 4, z + 4.53, P.WINDOW, 0);
    }
    this.flush();
    // схід: гори
    for (let k = 0; k < 16; k++) {
      const s = 14 + r() * 16;
      const x = H + 28 + r() * 40;
      const z = -EDGE + k * 18;
      g.cyl(s, s * 0.35, s * 0.9, x, s * 0.45 - 1, z, 0x93a7ba, 7, r());
      g.cyl(s * 0.36, 0.2, s * 0.6, x, s * 1.2 - 1, z, 0xffffff, 7, r());
      for (let q = 0; q < 3; q++) g.cyl(1.8, 0.1, 5, H + 5 + r() * 10, 2.5, z + q * 6, 0x5fae4e, 7);
    }
    this.flush();
    // захід: кораблі й маяк
    for (let k = 0; k < 4; k++) {
      const x = -H - 34 - r() * 25;
      const z = -50 + k * 62;
      g.box(9, 4, 30, x, 1, z, [P.RED, 0x3d7fd9, 0x2c3238, P.RED][k]);
      g.box(7, 7, 6, x, 5, z + 10, 0xf7f7f2);
      for (let q = 0; q < 6; q++) g.box(7, 2.6, 2.8, x, 4 + (q % 2) * 2.6, z - 12 + Math.floor(q / 2) * 6, P.CONTAINERS[q % 5]);
    }
    for (let k = 0; k < 5; k++) g.cyl(2.6 - k * 0.3, 2.3 - k * 0.3, 4, -H - 16, 2 + k * 4, 150, k % 2 ? 0xffffff : P.RED, 10);
    g.cyl(1.4, 1.4, 2, -H - 16, 21, 150, 0xfff1b0, 8);
    this.flush();
    // південь: низькі скелі, щоб не закривали камеру
    for (let k = 0; k < 14; k++) {
      const s = 3 + r() * 5;
      g.cyl(s * 1.2, s, 2.6, -EDGE + k * 12, 1, H + 12 + r() * 30, k % 2 ? P.ROCK : P.ROCK2, 7, r());
    }
    this.flush();
  }

  // ------------------------------------------------------------ паркани між районами й ворота
  private borders(): void {
    const E = EDGE;
    const H = HALF;
    const segs: [number, number, number, number, number, number][] = [
      [D.Suburb, D.City, -E, -E, E, -E],
      [D.Suburb, D.Port, -E, -E, -E, E],
      [D.Suburb, D.Winter, E, -E, E, E],
      [D.Suburb, D.Desert, -E, E, E, E],
      [D.City, D.Port, -H, -E, -E, -E],
      [D.City, D.Winter, E, -E, H, -E],
      [D.Port, D.Desert, -E, E, -E, H],
      [D.Winter, D.Desert, E, E, E, H],
    ];
    for (const [a, b, x0, z0, x1, z1] of segs) {
      const g = new Geo();
      const along = x1 !== x0;
      const L = along ? x1 - x0 : z1 - z0;
      const n = Math.round(L / 3.2);
      for (let k = 0; k < n; k++) {
        const at = (k + 0.5) * (L / n);
        const x = along ? x0 + at : x0;
        const z = along ? z0 : z0 + at;
        g.box(along ? 3.1 : 0.3, 1.5, along ? 0.3 : 3.1, x, 1.0, z, k % 2 ? 0xf7f7f2 : 0xf08a3c);
        g.box(along ? 0.25 : 0.5, 2.1, along ? 0.5 : 0.25, along ? x - 1.6 : x, 1.05, along ? z : z - 1.6, P.DARK);
      }
      const mesh = new THREE.Mesh(g.build(), this.mat);
      mesh.castShadow = true;
      this.scene.add(mesh);
      const box = along ? this.solid(x0, x1, z0 - 0.35, z0 + 0.35) : this.solid(x0 - 0.35, x0 + 0.35, z0, z1);
      const opened = this.open[a] && this.open[b];
      box.off = opened;
      mesh.visible = !opened;
      this.walls.push({ a, b, box, mesh, t: opened ? 1 : 0 });
    }
    const ring = new THREE.RingGeometry(3.4, 4.2, 40).rotateX(-Math.PI / 2);
    const defs: [number, number, number, number, number, number][] = [
      [D.City, 24, -E, 24, -E + 8, 0x3d7fd9],
      [D.Port, -E, 24, -E + 8, 24, 0x3fb6b2],
      [D.Winter, E, 24, E - 8, 24, 0x8fd3e8],
      [D.Desert, -24, E, -24, E - 8, 0xe0863c],
    ];
    for (const [d, x, z, px, pz, col] of defs) {
      const g = new Geo();
      const along = d === D.City || d === D.Desert;
      for (const s of [-1, 1]) {
        const ax = along ? x + s * 7.8 : x;
        const az = along ? z : z + s * 7.8;
        g.box(1.3, 6.4, 1.3, ax, 3.2, az, col);
        g.box(1.7, 0.5, 1.7, ax, 6.5, az, 0xffffff);
        this.solid(ax - 0.65, ax + 0.65, az - 0.65, az + 0.65);
      }
      g.box(along ? 17 : 1, 1.1, along ? 1 : 17, x, 7.2, z, col);
      const arch = new THREE.Mesh(g.build(), this.mat);
      arch.castShadow = true;
      this.scene.add(arch);
      const sign = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true }));
      sign.scale.set(11, 5.5, 1);
      sign.position.set(x, 10.2, z);
      this.scene.add(sign);
      const pad = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: 0x7dff7a, transparent: true, opacity: 0.85, depthWrite: false }));
      pad.position.set(px, 0.05, pz);
      this.scene.add(pad);
      this.gates.push({ d, x, z, px, pz, sign, pad });
    }
  }

  /** Табличка воріт: скільки ще платити (−1 — відкрито). */
  signText(gate: Gate, left: number): void {
    const m = gate.sign.material as THREE.SpriteMaterial;
    m.map?.dispose();
    m.map = signTexture(gate.d, left);
    m.needsUpdate = true;
    gate.pad.visible = left >= 0;
  }

  refreshSigns(paid: number[]): void {
    for (const g of this.gates) this.signText(g, this.open[g.d] ? -1 : DISTRICTS[g.d].cost - paid[g.d]);
  }

  /** Відкрити район: паркани, в яких обидва боки вже відкриті, опускаються під землю. */
  openDistrict(d: number): void {
    this.open[d] = true;
    for (const w of this.walls) if (this.open[w.a] && this.open[w.b]) w.box.off = true;
  }

  update(dt: number, time: number): void {
    for (const w of this.walls)
      if (w.box.off && w.t < 1) {
        w.t = Math.min(1, w.t + dt * 0.6);
        w.mesh.position.y = -3 * w.t * w.t;
        if (w.t >= 1) w.mesh.visible = false;
      }
    for (const g of this.gates) if (g.pad.visible) g.pad.scale.setScalar(1 + Math.sin(time * 4) * 0.05);
  }
}

function signTexture(d: number, left: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const x = c.getContext('2d')!;
  const open = left < 0;
  const round = (a: number, b: number, w: number, h: number, r: number, fill: string) => {
    x.fillStyle = fill;
    x.beginPath();
    x.roundRect(a, b, w, h, r);
    x.fill();
  };
  round(8, open ? 60 : 8, 496, open ? 136 : 240, 36, '#ffffff');
  round(20, open ? 72 : 20, 472, open ? 112 : 108, 28, ['#7cc45e', '#3d7fd9', '#2aa5a0', '#58a9d6', '#d9772b'][d]);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = '#fff';
  const name = t(DISTRICTS[d].id as Key);
  let size = 64;
  do x.font = `900 ${size}px system-ui, 'Segoe UI', sans-serif`;
  while (x.measureText(name).width > 440 && (size -= 4) > 20);
  x.fillText(name, 256, open ? 130 : 76);
  if (!open) {
    x.fillStyle = '#1f9d45';
    x.font = `900 92px system-ui, 'Segoe UI', sans-serif`;
    x.fillText(`$${fmt(left)}`, 256, 190);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
