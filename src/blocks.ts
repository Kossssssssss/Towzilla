// Генератори кварталів п'яти районів + дороги. Кожен квартал малюється в Geo, ставить стіни, об'єкти й місця речей.
import { D } from './economy';
import { Geo } from './geo';
import * as P from './palette';
import { BLOCK, CURB, N, YARD, blockStart, districtAt, roadC, type PropId } from './layout';

/** Куди генератор складає результат (World). */
export interface Site {
  g: Geo;
  r: () => number;
  solid(minX: number, maxX: number, minZ: number, maxZ: number): void;
  prop(type: PropId, x: number, z: number, yaw?: number): void;
  spot(x: number, z: number, kinds: string[], yaw?: number): void;
}

type P3 = [number, number, number];
/** Точка на краю кварталу: сторона s (0 — північ, 1 — південь, 2 — захід, 3 — схід), at уздовж, d від краю. */
function side(x0: number, z0: number, s: number, at: number, d: number): P3 {
  if (s === 0) return [x0 + at, z0 + d, Math.PI];
  if (s === 1) return [x0 + at, z0 + BLOCK - d, 0];
  if (s === 2) return [x0 + d, z0 + at, -Math.PI / 2];
  return [x0 + BLOCK - d, z0 + at, Math.PI / 2];
}

const QUARTERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;
const pick = <T>(r: () => number, a: readonly T[]): T => a[Math.floor(r() * a.length)];

function slab(s: Site, x0: number, z0: number, top: number, inner?: number, inset = 2.5, curb = false): void {
  const c = BLOCK / 2;
  const g = s.g;
  g.box(BLOCK, CURB, BLOCK, x0 + c, CURB / 2, z0 + c, top);
  if (inner !== undefined) g.flat(BLOCK - inset * 2, BLOCK - inset * 2, x0 + c, CURB + 0.015, z0 + c, inner);
  if (!curb) return;
  const h = CURB + 0.03;
  for (const e of [0.175, BLOCK - 0.175]) {
    g.box(BLOCK, h, 0.35, x0 + c, h / 2, z0 + e, P.CURB);
    g.box(0.35, h, BLOCK, x0 + e, h / 2, z0 + c, P.CURB);
  }
}

function house(s: Site, x: number, z: number, w: number, d: number, snow = false): void {
  const { g, r } = s;
  const h = 3.1;
  const col = snow ? pick(r, [0xb07a46, 0x9a6640, 0xc48a55]) : pick(r, P.HOUSES);
  const rc = snow ? P.SNOW : pick(r, P.HOUSE_ROOFS);
  const glass = snow ? 0xffe08a : P.WINDOW;
  s.solid(x - w / 2, x + w / 2, z - d / 2, z + d / 2);
  g.box(w, h, d, x, h / 2 + CURB, z, col);
  const ry = w > d ? Math.PI / 2 : 0;
  const rw = Math.min(w, d) + 1;
  const rl = Math.max(w, d) + 1;
  g.roof(rw, rl, 2.3, x, h + CURB, z, rc, ry);
  g.roof(rw - 1.1, rl - 0.7, 1.9, x, h + CURB, z, col, ry);
  g.box(0.9, 1.9, 0.9, x + w * 0.25, h + 1.6, z - d * 0.15, snow ? 0x8d8680 : 0xb5654a);
  if (snow) g.box(1.05, 0.2, 1.05, x + w * 0.25, h + 2.6, z - d * 0.15, P.SNOW);
  // фасад — на південь, до камери
  const f = z + d / 2;
  g.box(1.1, 2.0, 0.1, x - w * 0.12, 1.0 + CURB, f + 0.03, snow ? 0x5a3a24 : 0x7a5232);
  g.box(1.8, 0.16, 1.0, x - w * 0.12, 0.1 + CURB, f + 0.5, 0xd9d0c0);
  for (const k of [-0.36, 0.14, 0.36]) {
    g.box(1.35, 1.25, 0.06, x + w * k, 1.75, f + 0.02, 0xffffff);
    g.box(1.1, 1.0, 0.08, x + w * k, 1.75, f + 0.03, glass);
  }
  for (const q of [-1, 1]) g.box(0.08, 1.0, 1.4, x + (q * w) / 2, 1.75, z, glass);
}

// ============================================================ передмістя
const LAWN = ['bike', 'doghouse', 'sofa', 'mower', 'cart', 'bath', 'bike', 'cart', 'cow'];

export function suburb(s: Site, x0: number, z0: number, i: number, j: number): void {
  const { g, r } = s;
  slab(s, x0, z0, P.SIDEWALK, P.PARK_GRASS, 2.5, true);
  const cx = x0 + 17;
  const cz = z0 + 17;
  if (i === 2 && j === 4) {
    // майданчик біля старту: відкрите місце, щоб навчитись махати хвостом
    g.disc(9, cx, CURB + 0.03, cz, P.PATH, 28);
    g.disc(5, cx, CURB + 0.04, cz, 0xf08a3c, 28);
    g.disc(4.4, cx, CURB + 0.05, cz, P.PATH, 28);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * 6.28;
      s.prop(k % 2 ? 'cone' : 'bin', cx + Math.sin(a) * 7.5, cz + Math.cos(a) * 7.5);
      if (k % 2) s.spot(cx + Math.sin(a) * 11.5, cz + Math.cos(a) * 11.5, LAWN);
    }
  } else {
    for (const [ox, oz] of QUARTERS) {
      const x = cx + ox * 7.6;
      const z = cz + oz * 7.6;
      if (r() < 0.7) {
        house(s, x, z - 1.2, 8 + r() * 1.5, 6);
        g.flat(1.6, 4, x - 1, CURB + 0.03, z + 4, P.PATH);
        for (const q of [-1, 1]) s.spot(x + q * (3 + r() * 1.5), z + 4 + r(), LAWN);
      } else {
        if (r() < 0.5) {
          g.box(6.5, 0.12, 4.5, x, CURB + 0.04, z, 0xf7f7f2);
          g.flat(5.7, 3.7, x, CURB + 0.11, z, 0x58c4ea);
          s.prop('umbrella', x + 4.4, z - 1, 0.4);
        } else {
          s.prop('tree', x - 2, z - 2, r() * 6);
          s.prop('tree', x + 2.6, z + 1, r() * 6);
        }
        for (let k = 0; k < 4; k++) s.spot(x + (r() - 0.5) * 9, z + (k < 2 ? -3.8 : 3.8) + r() * 0.6, LAWN);
      }
    }
    for (let q = 0; q < 4; q++)
      for (let at = 4; at < 31; at += 2) {
        if (Math.abs(at - 17) < 3 || r() < 0.25) continue;
        const [x, z] = side(x0, z0, q, at, 2.9);
        s.prop('fence', x, z, q < 2 ? 0 : Math.PI / 2);
      }
  }
  for (let q = 0; q < 4; q++) {
    for (const at of [9, 25]) s.prop('lamp', ...side(x0, z0, q, at, 1.0));
    s.prop(r() < 0.6 ? 'mailbox' : 'bin', ...side(x0, z0, q, 13, 1.2));
    if (r() < 0.4) s.prop('hydrant', ...side(x0, z0, q, 21, 1.1));
    if (r() < 0.6) s.prop('tree', ...side(x0, z0, q, 17, 1.6));
  }
}

// ============================================================ центр
export function city(s: Site, x0: number, z0: number, i: number, j: number): void {
  const { r } = s;
  const v = (i * 3 + j * 5) % 7;
  if (v === 2) return park(s, x0, z0);
  if (v === 5) return parking(s, x0, z0);
  slab(s, x0, z0, P.SIDEWALK, undefined, 0, true);
  const ix = x0 + 5;
  const iz = z0 + 5;
  const S = BLOCK - 10;
  const h = S / 2;
  const rects: number[][] = pick(r, [
    [[ix, iz, h, h], [ix + h, iz, h, h], [ix, iz + h, h, h], [ix + h, iz + h, h, h]],
    [[ix, iz, S, h - 2], [ix, iz + h + 2, S, h - 2]],
    [[ix, iz, h - 2, S], [ix + h + 2, iz, h - 2, S]],
    [[ix, iz, S, h], [ix, iz + h, h, h], [ix + h, iz + h, h, h]],
  ]);
  // північні будинки вищі: так вони менше закривають дорогу
  for (const [x, z, w, d] of rects)
    building(s, x + 0.35, z + 0.35, w - 0.7, d - 0.7, z < z0 + 12 ? 3 + Math.floor(r() * 3) : 2 + Math.floor(r() * 2));
  for (let q = 0; q < 4; q++) {
    for (const at of [7, 17, 27]) s.prop('lamp', ...side(x0, z0, q, at, 1.0));
    if (r() < 0.6) s.prop('bench', ...side(x0, z0, q, r() < 0.5 ? 11.5 : 25.5, 2.7));
    if (r() < 0.6) s.prop('bin', ...side(x0, z0, q, r() < 0.5 ? 9.5 : 23.5, 1.1));
    if (r() < 0.4) s.prop('hydrant', ...side(x0, z0, q, 14.5, 1.1));
    const [x, z, yaw] = side(x0, z0, q, 20 + r() * 2, 2.8);
    s.spot(x, z, ['hotdog', 'potty', 'kiosk', 'hotdog'], yaw);
  }
  for (const [ox, oz] of QUARTERS) if (r() < 0.45) s.spot(x0 + 17 + ox * 14.4, z0 + 17 + oz * 14.4, ['kiosk'], Math.floor(r() * 4) * (Math.PI / 2));
}

function building(s: Site, x: number, z: number, w: number, d: number, floors: number): void {
  const { g, r } = s;
  const h = 1.2 + floors * 3.2;
  const cx = x + w / 2;
  const cz = z + d / 2;
  s.solid(x, x + w, z, z + d);
  g.box(w, h, d, cx, h / 2, cz, pick(r, P.BUILDINGS));
  g.box(w + 0.3, 0.4, d + 0.3, cx, h + 0.2, cz, P.ROOF);
  g.flat(w - 0.6, d - 0.6, cx, h + 0.42, cz, P.ROOF_TOP);
  for (let k = Math.floor(r() * 3); k > 0; k--) g.box(1.4, 0.9, 1.4, cx + (r() - 0.5) * (w - 3), h + 0.9, cz + (r() - 0.5) * (d - 3), P.ROOF_BOX);
  // Вітрини на першому поверсі, вікна вище, тенти. Північний бік камера не бачить.
  const faces: [number, number, number, number, number][] = [
    [cx, z + d, w, 0, 0],
    [x, cz, d, -Math.PI / 2, 1],
    [x + w, cz, d, Math.PI / 2, 1],
  ];
  const awning = pick(r, P.AWNINGS);
  for (const [fx, fz, len, ry, axis] of faces) {
    const nx = Math.sin(ry);
    const nz = Math.cos(ry);
    const count = Math.max(1, Math.floor(len / 3.2));
    const step = len / count;
    for (let c = 0; c < count; c++) {
      const at = -len / 2 + step * (c + 0.5);
      const px = axis === 0 ? fx + at : fx + nx * 0.03;
      const pz = axis === 0 ? fz + nz * 0.03 : fz + at;
      g.quad(2.2, 2.0, px, 1.5, pz, P.SHOP_WINDOW, ry);
      for (let f = 1; f < floors; f++) g.quad(1.3, 1.6, px, 1.6 + f * 3.2, pz, r() < 0.2 ? 0xffe9a8 : P.WINDOW, ry);
    }
    if (axis === 0 || r() < 0.5) {
      const aw = len * 0.8;
      g.box(axis === 0 ? aw : 1.4, 0.14, axis === 0 ? 1.4 : aw, fx + nx * 0.7, 3.0, fz + nz * 0.7, awning);
    }
  }
}

function park(s: Site, x0: number, z0: number): void {
  const { g, r } = s;
  const cx = x0 + 17;
  const cz = z0 + 17;
  slab(s, x0, z0, P.SIDEWALK, P.PARK_GRASS, 2.5, true);
  g.flat(BLOCK - 5, 3, cx, CURB + 0.03, cz, P.PATH);
  g.flat(3, BLOCK - 5, cx, CURB + 0.035, cz, P.PATH);
  g.disc(4.5, cx, CURB + 0.04, cz, P.PATH);
  g.cyl(2.4, 2.4, 0.6, cx, 0.4, cz, 0xd8d2c4, 12);
  g.cyl(2.0, 2.0, 0.1, cx, 0.72, cz, 0x58c4ea, 12);
  g.cyl(0.4, 0.3, 1.6, cx, 1.2, cz, 0xd8d2c4, 8);
  s.solid(cx - 1.9, cx + 1.9, cz - 1.9, cz + 1.9);
  for (let q = 0; q < 4; q++)
    for (let at = 4.5; at < BLOCK - 3.5; at += 2) {
      if (Math.abs(at - 17) < 3.2) continue;
      const [x, z] = side(x0, z0, q, at, 2.6);
      s.prop('fence', x, z, q < 2 ? 0 : Math.PI / 2);
    }
  const trees: [number, number][] = [];
  for (let k = 0; k < 40 && trees.length < 8; k++) {
    const x = x0 + 5.5 + r() * (BLOCK - 11);
    const z = z0 + 5.5 + r() * (BLOCK - 11);
    if (Math.abs(x - cx) < 3 || Math.abs(z - cz) < 3 || trees.some(([a, b]) => Math.hypot(a - x, b - z) < 4.5)) continue;
    trees.push([x, z]);
    s.prop('tree', x, z, r() * 6.28);
  }
  for (const [dx, dz, yaw] of [[-8, 2.3, Math.PI], [8, -2.3, 0], [2.3, 8, -Math.PI / 2], [-2.3, -8, Math.PI / 2]]) s.prop('bench', cx + dx, cz + dz, yaw);
  for (const [ox, oz] of QUARTERS) s.spot(cx + ox * 9, cz + oz * 9, ['hotdog', 'kiosk', 'potty']);
  for (const q of [-1, 1]) s.spot(cx + q * 5.5, cz + q * 5.5, ['hotdog', 'kiosk', 'potty']);
}

function parking(s: Site, x0: number, z0: number): void {
  const { g, r } = s;
  slab(s, x0, z0, P.SIDEWALK, P.LOT, 2, true);
  for (const row of [9, 25]) {
    for (let k = 0; k <= 8; k++) g.flat(0.15, 5, x0 + 4 + k * 3.3, CURB + 0.03, z0 + row, P.MARK);
    for (let k = 0; k < 8; k++) s.spot(x0 + 5.65 + k * 3.3, z0 + row, ['car', 'car', 'taxi'], r() < 0.5 ? 0 : Math.PI);
  }
  for (const [ox, oz] of QUARTERS) s.prop('lamp', x0 + 17 + ox * 14.4, z0 + 17 + oz * 14.4, r() * 6.28);
  for (let k = 0; k < 5; k++) s.prop('cone', x0 + 5 + r() * 24, z0 + 16 + r() * 2);
}

// ============================================================ порт і пляж
export function port(s: Site, x0: number, z0: number, i: number, j: number): void {
  const { g, r } = s;
  const cx = x0 + 17;
  const cz = z0 + 17;
  if (i === 0 ? j >= 4 : j === 5) {
    slab(s, x0, z0, P.SAND);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * 6.28 + r();
      s.prop('palm', cx + Math.sin(a) * (12 + r() * 3), cz + Math.cos(a) * (12 + r() * 3), r() * 6);
    }
    for (let k = 0; k < 6; k++) s.prop('umbrella', x0 + 6 + (k % 3) * 10 + r() * 2, z0 + (k < 3 ? 11 : 22) + r() * 2, r() * 6);
    for (let k = 0; k < 9; k++) s.spot(x0 + 5 + (k % 3) * 11 + r() * 2, z0 + 5 + Math.floor(k / 3) * 11.5, ['jetski', 'jetski', 'duck', 'boat', 'icevan']);
    return;
  }
  slab(s, x0, z0, 0xc3bfb6, 0xb3b0aa, 1.5);
  if ((i + j) % 2 === 0) {
    // контейнерний майданчик: ряди-стіни з проїздами
    for (const [ox, oz] of QUARTERS) {
      const x = cx + ox * 10;
      const z = cz + oz * 9.5;
      for (let k = -1; k <= 1; k++)
        for (let q = 0, n = 1 + Math.floor(r() * 2.6); q < n; q++) {
          g.box(6.2, 2.4, 2.35, x, CURB + 1.25 + q * 2.45, z + k * 2.5, pick(r, P.CONTAINERS));
          for (const e of [-1, 1]) g.box(0.15, 2.45, 2.4, x + e * 3.1, CURB + 1.25 + q * 2.45, z + k * 2.5, P.DARK);
        }
      s.solid(x - 3.1, x + 3.1, z - 3.8, z + 3.8);
    }
    for (let k = 0; k < 6; k++) s.spot(cx + (k % 2 ? 2.4 : -2.4), z0 + 4 + k * 5.2, ['container'], 0);
    for (const ox of [-11, 11]) s.spot(cx + ox, cz, ['container', 'boat', 'jetski'], Math.PI / 2);
  } else {
    // склад із круглим дахом
    s.solid(cx - 11, cx + 11, cz - 12, cz - 2);
    g.box(22, 4.4, 10, cx, 2.2, cz - 7, 0x4e8fb5);
    g.vault(5.2, 22.6, 0.5, cx, 4.4, cz - 7, P.STEEL);
    for (const ox of [-7, 0, 7]) {
      g.box(4.5, 3.6, 0.1, cx + ox, 1.9, cz - 1.97, 0xf7f7f2);
      for (let k = 0; k < 4; k++) g.box(4.5, 0.06, 0.04, cx + ox, 0.8 + k * 0.8, cz - 1.9, P.STEEL);
    }
    for (let k = 0; k < 7; k++) s.prop('crate', x0 + 4 + r() * 26, cz + 2 + r() * 3, r());
    for (let k = 0; k < 4; k++) s.prop('barrel', x0 + 5 + k * 8, z0 + BLOCK - 3, r());
    for (let k = 0; k < 6; k++) s.spot(x0 + 5 + k * 5, cz + 10 + (k % 2) * 1.5, ['boat', 'container', 'jetski'], 0);
  }
  for (let q = 0; q < 4; q++) s.prop('lamp', ...side(x0, z0, q, 17, 0.9));
  for (let k = 0; k < 3; k++) s.prop('crate', x0 + 2.5 + k * 1.2, z0 + 2.2, r());
}

// ============================================================ снігове містечко
export function winter(s: Site, x0: number, z0: number, i: number, j: number): void {
  const { g, r } = s;
  const cx = x0 + 17;
  const cz = z0 + 17;
  slab(s, x0, z0, 0xe0eaf2, P.SNOW, 1.5);
  const v = (i + j * 2) % 4;
  if (v === 0) {
    // ковзанка
    g.disc(11, cx, CURB + 0.03, cz, 0xd0e0ec, 28);
    g.disc(10.2, cx, CURB + 0.05, cz, P.ICE, 28);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 6.28;
      s.prop(k % 2 ? 'candy' : 'pine', cx + Math.sin(a) * 13.5, cz + Math.cos(a) * 13.5, a);
      s.spot(cx + Math.sin(a + 0.35) * 8, cz + Math.cos(a + 0.35) * 8, ['sled', 'snowman', 'snowmobile']);
    }
  } else if (v === 1) {
    for (let k = 0; k < 14; k++) s.prop('pine', x0 + 4 + r() * 26, z0 + 4 + r() * 26, r() * 6);
    for (let k = 0; k < 6; k++) s.spot(x0 + 7 + (k % 3) * 10, z0 + 10 + Math.floor(k / 3) * 14, ['snowman', 'snowmobile', 'igloo', 'snowcat']);
  } else {
    for (const [ox, oz] of QUARTERS) {
      if (r() < 0.75) {
        house(s, cx + ox * 8, cz + oz * 8 - 1, 8, 6, true);
        s.spot(cx + ox * 8 + 2.5, cz + oz * 8 + 4.4, ['sled', 'snowman', 'sled']);
      } else {
        s.spot(cx + ox * 8, cz + oz * 8, ['igloo', 'snowcat']);
        s.prop('pine', cx + ox * 8 + 4, cz + oz * 8 - 3, r());
      }
    }
    for (const oz of [-14, 0, 14]) s.spot(cx + (r() - 0.5) * 3, cz + oz, ['snowcat', 'snowmobile', 'snowman']);
  }
  for (let q = 0; q < 4; q++) {
    for (const at of [6, 28]) s.prop(r() < 0.5 ? 'candy' : 'lamp', ...side(x0, z0, q, at, 1));
    if (r() < 0.7) s.prop('pine', ...side(x0, z0, q, 12 + r() * 10, 1.8));
  }
}

// ============================================================ полігон
export function desert(s: Site, x0: number, z0: number, i: number, j: number): void {
  const { g, r } = s;
  const cx = x0 + 17;
  const cz = z0 + 17;
  slab(s, x0, z0, P.DUNE, P.DUNE2, 1);
  const v = (i - 2 + (j - 5) * 3) % 6;
  if (v === 0 || v === 4) {
    // злітна смуга
    g.flat(BLOCK, 12, cx, CURB + 0.03, cz, 0x6c727b);
    for (let k = 0; k < 6; k++) g.flat(3, 0.4, x0 + 3 + k * 5.6, CURB + 0.05, cz, P.MARK);
    for (let k = 0; k < 4; k++) s.spot(x0 + 5 + k * 8, cz + (k % 2 ? 3 : -3), ['jet', 'jet', 'rocket'], Math.PI / 2);
    for (const oz of [-11, 11]) s.spot(cx + (r() - 0.5) * 14, cz + oz, ['tank', 'jet']);
  } else if (v === 1) {
    // кола на полі й тарілки
    for (const [rad, c] of [[12, 0xf2cf94], [9.5, P.DUNE2], [7, 0xf2cf94], [4, P.DUNE2]] as const) g.disc(rad, cx, CURB + 0.03 + (12 - rad) * 0.003, cz, c, 30);
    for (let k = 0; k < 4; k++) s.spot(cx + Math.sin(k * 1.57) * 8, cz + Math.cos(k * 1.57) * 8, ['ufo', 'cow', 'cow', 'ufo']);
    s.spot(cx, cz, ['ufo']);
  } else if (v === 3) {
    // ангар
    s.solid(cx - 9, cx + 9, cz - 12, cz - 2);
    g.vault(5, 18, 1, cx, CURB, cz - 7, 0x8fa07a);
    for (let k = 0; k < 4; k++) s.spot(x0 + 6 + k * 7.4, cz + 6, ['tank', 'tank', 'rocket'], 0);
    for (let k = 0; k < 5; k++) s.prop('barrel', x0 + 5 + k * 6, cz + 13, r());
  } else {
    for (const [ox, oz, sz] of [[-9, -8, 3], [8, -10, 2.2], [10, 8, 2.6]]) {
      const x = cx + ox;
      const z = cz + oz;
      g.cyl(sz * 1.15, sz, 2.2, x, 1.1, z, P.ROCK, 7, r() * 3);
      g.cyl(sz * 0.85, sz * 0.7, 1.6, x, 2.9, z, P.ROCK2, 7, r() * 3);
      s.solid(x - sz * 0.85, x + sz * 0.85, z - sz * 0.85, z + sz * 0.85);
    }
    for (let k = 0; k < 5; k++) s.spot(cx + (k - 2) * 5.5, cz + (k % 2 ? 4 : -1), ['tank', 'rocket', 'cow', 'jet']);
  }
  for (let k = 0; k < 7; k++) s.prop('cactus', x0 + 2 + r() * 30, z0 + (r() < 0.5 ? 1.5 + r() * 3 : 29 + r() * 3), r() * 6);
  for (let k = 0; k < 4; k++) s.prop(r() < 0.6 ? 'barrel' : 'crate', x0 + 3 + r() * 28, z0 + 3 + r() * 2, r());
}

// ============================================================ звалище (рухомі машини й робот — у yard.ts)
export function yard(s: Site): void {
  const { g, r } = s;
  slab(s, -17, -17, 0x8e8578, P.YARD, 0.8);
  const S = YARD.sell;
  const w = S.x1 - S.x0 - 1;
  const d = S.z1 - S.z0 - 1;
  g.flat(w, d, (S.x0 + S.x1) / 2, CURB + 0.03, (S.z0 + S.z1) / 2, 0x8b8576);
  for (let k = 0; k < 22; k++) {
    const c = k % 2 ? P.DARK : P.YELLOW;
    for (const z of [S.z0 + 0.6, S.z1 - 0.6]) g.flat(w / 22, 0.7, S.x0 + 0.5 + (w / 22) * (k + 0.5), CURB + 0.045, z, c);
    for (const x of [S.x0 + 0.6, S.x1 - 0.6]) g.flat(0.7, d / 22, x, CURB + 0.045, S.z0 + 0.5 + (d / 22) * (k + 0.5), c);
  }
  // стрілки: сюди везти
  for (let k = 0; k < 3; k++) for (const q of [-1, 1]) g.flat(3.6, 0.9, -3 + q * 1.15, CURB + 0.05, 13 - k * 4, 0xffffff, q * -0.7);
  const { press, robot, garage, crane } = YARD;
  s.solid(press.x - 2.6, press.x + 2.6, press.z - 2.6, press.z + 2.6);
  s.solid(press.x, robot.x, press.z - 1, press.z + 1);
  s.solid(robot.x - 4.4, robot.x + 4.4, robot.z - 3, robot.z + 3.2);
  g.box(8.8, 0.5, 6.2, robot.x, CURB + 0.25, robot.z + 0.1, 0x8a8f96);
  for (let k = 0; k < 11; k++) g.box(0.8, 0.5, 0.1, robot.x - 4 + k * 0.8, CURB + 0.25, robot.z + 3.25, k % 2 ? P.DARK : P.YELLOW);
  // гараж: задня стіна з верстаком, бічні стіни (справа — шини), стовпи біля в'їзду
  s.solid(garage.x - 5, garage.x + 5, garage.z - 4, garage.z - 2.7);
  s.solid(garage.x - 5, garage.x - 4.6, garage.z - 4, garage.z + 4);
  s.solid(garage.x + 3.8, garage.x + 5, garage.z - 4, garage.z + 4);
  s.solid(garage.x - 5, garage.x - 4, garage.z + 3.6, garage.z + 4);
  s.solid(crane.x - 1.1, crane.x + 1.1, crane.z - 1.1, crane.z + 1.1);
  // паркан із листів заліза
  const cols = [0x9c7a5a, 0xa98a66, 0x8d9499, 0xb0764a];
  const fence = (x0: number, x1: number, z0: number, z1: number) => {
    const along = x1 - x0 > z1 - z0;
    const L = along ? x1 - x0 : z1 - z0;
    const n = Math.round(L / 1.7);
    for (let k = 0; k < n; k++) {
      const h = 2 + r() * 0.7;
      const at = (k + 0.5) * (L / n);
      g.box(along ? L / n : 0.2, h, along ? 0.2 : L / n, along ? x0 + at : x0 + 0.2, h / 2, along ? z0 + 0.2 : z0 + at, pick(r, cols));
    }
    s.solid(x0, x1, z0, z1);
  };
  fence(-17, 17, -17, -16.6);
  fence(-17, -16.6, -16.6, -4);
  fence(16.6, 17, -16.6, -4);
  // купи брухту
  for (const [x, z, n] of [[-15, -5.2, 12], [5.2, -15, 10]]) {
    for (let k = 0; k < n; k++) {
      const lv = Math.floor((k / n) * 3);
      const e = (3 - lv) * 0.9;
      g.box(1, 1, 1, x + (r() - 0.5) * e, CURB + 0.5 + lv * 0.9, z + (r() - 0.5) * e, k % 3 ? pick(r, P.CONTAINERS) : P.STEEL, r() * 1.5);
    }
    s.solid(x - 1.3, x + 1.3, z - 1.3, z + 1.3);
  }
}

// ============================================================ дороги
const ROAD_KINDS = [['bike', 'cart', 'mower', 'car'], ['car', 'car', 'taxi'], ['icevan', 'boat', 'jetski'], ['snowmobile', 'snowcat', 'sled'], ['tank', 'cow', 'rocket']];
const ROAD_DENSITY = [0.2, 0.42, 0.24, 0.28, 0.16];

export function road(s: Site, k: number, vertical: boolean): void {
  const { g, r } = s;
  const c = roadC(k);
  const at = (a: number, b: number): [number, number] => (vertical ? [a, b] : [b, a]);
  const along = vertical ? 0 : Math.PI / 2;
  for (let j = 0; j < N; j++) {
    const s0 = blockStart(j);
    const [mx, mz] = at(c, s0 + 17);
    const d = districtAt(mx, mz);
    if (d !== D.Desert)
      for (let q = 2; q < BLOCK - 2; q += 6) {
        const [x, z] = at(c, s0 + q + 1.5);
        g.flat(vertical ? 0.25 : 3, vertical ? 3 : 0.25, x, 0.015, z, d === D.Winter ? 0xe8f1f8 : P.MARK);
      }
    const nearYard = Math.abs(mx) < 30 && Math.abs(mz) < 30;
    for (const sd of [-1, 1])
      for (let q = 5; q < BLOCK - 4; q += 6.5) {
        if (nearYard || r() > ROAD_DENSITY[d]) continue;
        const [x, z] = at(c + sd * 5.2, s0 + q);
        s.spot(x, z, ROAD_KINDS[d], along + (sd > 0 ? 0 : Math.PI));
      }
    if (d === D.City && r() < 0.35) s.spot(...at(c + 5, s0 + 17), ['bus'], along);
  }
  // пішохідні переходи
  for (let b = 0; b <= N; b++)
    for (const q of [-1, 1]) {
      if ((b === 0 && q < 0) || (b === N && q > 0)) continue;
      const a = roadC(b) + q * 8.6;
      if (districtAt(...at(c, a)) > D.City) continue;
      for (let e = -6; e <= 6; e += 1.6) {
        const [x, z] = at(c + e, a);
        g.flat(vertical ? 0.8 : 2.6, vertical ? 2.6 : 0.8, x, 0.016, z, P.MARK);
      }
    }
}
