// Портрети моделей для гаража й завдань: рендеримо їх один раз при завантаженні в маленькі PNG.
import * as THREE from 'three';
import { model } from './assets';
import { TRUCKS } from './economy';
import { KINDS } from './items';

export function renderThumbs(): Record<string, string> {
  const out: Record<string, string> = {};
  const S = 160;
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(S, S, false);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8aa98, 2));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
  sun.position.set(-3, 6, 5);
  scene.add(sun);
  const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const shot = (key: string, parts: [string, number, number, number][]) => {
    const g = new THREE.Group();
    for (const [name, x, y, z] of parts) {
      const m = new THREE.Mesh(model(name), mat);
      m.position.set(x, y, z);
      g.add(m);
    }
    scene.add(g);
    const s = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere());
    cam.position.copy(s.center).add(new THREE.Vector3(0.75, 0.55, 1).normalize().multiplyScalar(s.radius * 4));
    cam.lookAt(s.center);
    r.render(scene, cam);
    out[key] = r.domElement.toDataURL();
    scene.remove(g);
  };
  const wheels = (id: string) => TRUCKS.find((q) => q.id === id)!.wheels.map(([x, z, rr, big]): [string, number, number, number] => [big ? 'wheel_big' : 'wheel', x, rr, z]);
  for (const d of TRUCKS) shot(d.id, [[d.id, 0, 0, 0], ...wheels(d.id)]);
  shot('truck_helper', [['truck_helper', 0, 0, 0], ...wheels('truck')]);
  for (const k of KINDS) shot(k.id, [[k.models[0], 0, 0, 0]]);
  mat.dispose();
  r.dispose();
  r.forceContextLoss();
  return out;
}
