// Збирач статичної геометрії: коробки, циліндри й дахи пласких кольорів зливаються в один меш.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export class Geo {
  private parts: THREE.BufferGeometry[] = [];
  private c = new THREE.Color();

  add(g: THREE.BufferGeometry, color: number, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0): this {
    if (rz) g.rotateZ(rz);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    const p = g.index ? g.toNonIndexed() : g;
    if (p.hasAttribute('uv')) p.deleteAttribute('uv');
    p.computeVertexNormals();
    this.c.set(color);
    const n = p.getAttribute('position').count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) this.c.toArray(a, i * 3);
    p.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.parts.push(p);
    return this;
  }

  box(w: number, h: number, d: number, x: number, y: number, z: number, color: number, ry = 0, rx = 0, rz = 0): this {
    return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, ry, rx, rz);
  }

  quad(w: number, h: number, x: number, y: number, z: number, color: number, ry: number): this {
    return this.add(new THREE.PlaneGeometry(w, h), color, x, y, z, ry);
  }

  /** Пласка пляма на землі. */
  flat(w: number, d: number, x: number, y: number, z: number, color: number, ry = 0): this {
    return this.add(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), color, x, y, z, ry);
  }

  disc(r: number, x: number, y: number, z: number, color: number, seg = 24): this {
    return this.add(new THREE.CircleGeometry(r, seg).rotateX(-Math.PI / 2), color, x, y, z);
  }

  /** r1 — знизу, r2 — зверху. */
  cyl(r1: number, r2: number, h: number, x: number, y: number, z: number, color: number, seg = 8, ry = 0): this {
    return this.add(new THREE.CylinderGeometry(r2, r1, h, seg), color, x, y, z, ry);
  }

  /** Двосхилий дах: гребінь уздовж z (або x, якщо ry = π/2). */
  roof(w: number, d: number, h: number, x: number, y: number, z: number, color: number, ry = 0): this {
    const a = w / 2;
    const b = d / 2;
    // prettier-ignore
    const v = [
      -a, 0, b, a, 0, b, 0, h, b,
      a, 0, -b, -a, 0, -b, 0, h, -b,
      a, 0, b, a, 0, -b, 0, h, -b, a, 0, b, 0, h, -b, 0, h, b,
      -a, 0, -b, -a, 0, b, 0, h, b, -a, 0, -b, 0, h, b, 0, h, -b,
    ];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
    return this.add(g, color, x, y, z, ry);
  }

  /** Півкруглий дах-ангар уздовж x. */
  vault(r: number, len: number, flat: number, x: number, y: number, z: number, color: number): this {
    const g = new THREE.CylinderGeometry(r, r, len, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, flat, 1);
    return this.add(g, color, x, y, z);
  }

  get empty(): boolean {
    return !this.parts.length;
  }

  build(): THREE.BufferGeometry {
    const g = mergeGeometries(this.parts)!;
    this.parts.forEach((p) => p.dispose());
    this.parts = [];
    g.computeBoundingSphere();
    return g;
  }
}
