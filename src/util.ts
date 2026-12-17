export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => t * t * (3 - 2 * t);

export function wrapAngle(a: number): number {
  a = (a + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
}

/** Детермінований генератор (mulberry32): місто однакове при кожному запуску. */
export function rng(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Прямокутник на землі (стіна, будинок). stamp — щоб не перевіряти той самий двічі за запит. */
export interface Box {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  stamp: number;
  /** Вимкнений: паркан уже відкритого району. */
  off?: boolean;
}

export interface Contact {
  nx: number;
  nz: number;
  pen: number;
}

/** Спільний буфер контактів: world.contacts() заповнює його й повертає кількість. */
export const CONTACTS: Contact[] = Array.from({ length: 8 }, () => ({ nx: 0, nz: 0, pen: 0 }));

/** Коло проти прямокутника: нормаль від стіни до кола і глибина проникнення. */
export function circleBox(x: number, z: number, r: number, b: Box, out: Contact): boolean {
  const cx = clamp(x, b.minX, b.maxX);
  const cz = clamp(z, b.minZ, b.maxZ);
  const dx = x - cx;
  const dz = z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 > r * r) return false;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    out.nx = dx / d;
    out.nz = dz / d;
    out.pen = r - d;
    return true;
  }
  // Центр усередині: виштовхуємо через найближчу грань
  const l = x - b.minX;
  const rr = b.maxX - x;
  const t = z - b.minZ;
  const bt = b.maxZ - z;
  const m = Math.min(l, rr, t, bt);
  if (m === l) Object.assign(out, { nx: -1, nz: 0, pen: l + r });
  else if (m === rr) Object.assign(out, { nx: 1, nz: 0, pen: rr + r });
  else if (m === t) Object.assign(out, { nx: 0, nz: -1, pen: t + r });
  else Object.assign(out, { nx: 0, nz: 1, pen: bt + r });
  return true;
}

let stampN = 0;
export const nextStamp = () => ++stampN;

/** Рівномірна сітка для пошуку сусідів (статичні стіни, ліхтарі, вільні речі). */
export class Grid<T> {
  readonly n: number;
  readonly cells: T[][];
  constructor(
    readonly half: number,
    readonly cell: number,
  ) {
    this.n = Math.ceil((half * 2) / cell);
    this.cells = Array.from({ length: this.n * this.n }, () => []);
  }
  private ci(v: number): number {
    return clamp(Math.floor((v + this.half) / this.cell), 0, this.n - 1);
  }
  add(x: number, z: number, o: T): void {
    this.cells[this.ci(z) * this.n + this.ci(x)].push(o);
  }
  addBox(b: Box, o: T): void {
    for (let j = this.ci(b.minZ); j <= this.ci(b.maxZ); j++)
      for (let i = this.ci(b.minX); i <= this.ci(b.maxX); i++) this.cells[j * this.n + i].push(o);
  }
  clear(): void {
    for (const c of this.cells) c.length = 0;
  }
  query(x: number, z: number, r: number, out: T[]): T[] {
    out.length = 0;
    const i0 = this.ci(x - r);
    const i1 = this.ci(x + r);
    const j0 = this.ci(z - r);
    const j1 = this.ci(z + r);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const c = this.cells[j * this.n + i];
        for (let k = 0; k < c.length; k++) out.push(c[k]);
      }
    return out;
  }
}
