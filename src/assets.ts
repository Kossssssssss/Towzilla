// Моделі з Blender (blender/build_models.py → src/assets/buksyr.glb, `npm run models`).
// Кожен кореневий вузол GLB зливається в одну геометрію з кольорами матеріалів у вершинах:
// одна модель = один draw call, а InstancedMesh малює сотні копій одним викликом.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import url from './assets/buksyr.glb?url';

const lib = new Map<string, THREE.BufferGeometry>();

function bake(mesh: THREE.Mesh, toRoot: THREE.Matrix4): THREE.BufferGeometry {
  const src = mesh.geometry;
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', src.attributes.position.clone());
  if (src.index) g.setIndex(src.index.clone());
  g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toRoot, mesh.matrixWorld));
  if (g.index) g = g.toNonIndexed();
  g.computeVertexNormals(); // без індексів — пласкі грані
  const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
  const c = mat.color ?? new THREE.Color(1, 1, 1);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

export async function loadModels(progress: (p: number) => void): Promise<void> {
  const gltf = await new GLTFLoader().loadAsync(url, (e) => progress(e.total ? Math.min(1, e.loaded / e.total) : 0.5));
  gltf.scene.updateMatrixWorld(true);
  for (const root of gltf.scene.children) {
    const toRoot = root.matrixWorld.clone().invert();
    const parts: THREE.BufferGeometry[] = [];
    root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) parts.push(bake(o as THREE.Mesh, toRoot));
    });
    if (!parts.length) continue;
    const g = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    if (!g) throw new Error(`Cannot merge model ${root.name}`);
    g.computeBoundingSphere();
    g.computeBoundingBox();
    lib.set(root.name, g);
  }
}

export function model(name: string): THREE.BufferGeometry {
  const g = lib.get(name);
  if (!g) throw new Error(`Model "${name}" is missing in buksyr.glb`);
  return g;
}

// ------------------------------------------------------------ матеріали
/** Спільні змінні шейдерів: камера й машина для «рентгена». */
export const U = { uEye: { value: new THREE.Vector3() }, uCar: { value: new THREE.Vector3() } };

const WORLD_VARY = 'varying vec3 vW;\n';
const WORLD_POS = `#include <project_vertex>
  vec4 wPos = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    wPos = instanceMatrix * wPos;
  #endif
  vW = (modelMatrix * wPos).xyz;`;

function withWorldPos(m: THREE.Material, uniforms: Record<string, THREE.IUniform>, head: string, body: string): void {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = WORLD_VARY + s.vertexShader.replace('#include <project_vertex>', WORLD_POS);
    s.fragmentShader = WORLD_VARY + head + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${body}`);
  };
  m.customProgramCacheKey = () => head + body;
}

/** Будинки й дерева: стають сітчасто-прозорими, коли закривають собою машину. */
export function xrayMaterial(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  withWorldPos(
    m,
    U,
    'uniform vec3 uEye; uniform vec3 uCar;\n',
    `if (vW.y > 1.0) {
      vec3 ax = uCar - uEye; float al = length(ax); ax /= al;
      vec3 b = vW - uEye; float tt = dot(b, ax);
      if (tt < al - 2.5) {
        float dd = length(b - ax * tt);
        vec2 px = mod(floor(gl_FragCoord.xy), 2.0);
        if (dd < 5.0 && px.x + px.y > 0.5) discard;
        if (dd < 7.0 && px.x + px.y > 1.5) discard;
      }
    }`,
  );
  return m;
}

/** Речі: колір копії r > 1.5 означає «золота». */
export function itemMaterial(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      '#include <color_vertex>',
      `#include <color_vertex>
      #ifdef USE_INSTANCING_COLOR
        if (instanceColor.r > 1.5) {
          float lum = dot(color.rgb, vec3(0.34, 0.4, 0.26));
          vColor.rgb = mix(vec3(0.55, 0.2, 0.0), vec3(1.5, 1.0, 0.2), clamp(lum * 1.2 + 0.15, 0.0, 1.0));
        }
      #endif`,
    );
  };
  m.customProgramCacheKey = () => 'gold';
  return m;
}

/** Гараж: усе вище uCut не малюється — дах «знімається», коли машина поруч. */
export function cutawayMaterial(uCut: { value: number }): THREE.Material {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  withWorldPos(m, { uCut }, 'uniform float uCut;\n', 'if (vW.y > uCut) discard;');
  return m;
}

/** Робот, що росте знизу вгору: up = true — готова частина (нижче лінії), false — голограма решти. */
export function buildMaterial(uH: { value: number }, up: boolean): THREE.Material {
  if (up) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    withWorldPos(m, { uH }, 'uniform float uH;\n', 'if (vW.y > uH) discard;');
    return m;
  }
  const m = new THREE.MeshBasicMaterial({ color: 0x55d0ff, transparent: true, opacity: 0.2, depthWrite: false });
  withWorldPos(m, { uH }, 'uniform float uH;\n', 'if (vW.y < uH || mod(vW.y * 3.0, 1.0) < 0.25) discard;');
  return m;
}
