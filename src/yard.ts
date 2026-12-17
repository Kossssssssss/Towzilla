// Звалище: магніт знімає речі з хвоста → прес чавить → куб їде конвеєром → летить у робота, і той росте.
import * as THREE from 'three';
import { buildMaterial, cutawayMaterial, model } from './assets';
import { ROBOT, robotNeed } from './economy';
import { GOLD, IS, KINDS, type Item } from './items';
import { YARD, inSell } from './layout';
import type { Game } from './main';
import { clamp, lerp, smooth } from './util';

/** За кожну наступну річ за один раз — плюс до ціни: довгий хвіст вигідніший. */
const STREAK = 0.03;
const MOUTH_Y = 5.4;
const BELT_Y = 1.95;
const ROBOT_SCALE = 0.85;
const ROBOT_BASE = 0.62;
const ROBOT_H = 14.8 * ROBOT_SCALE;
const CUBES = 60;
/** Висота зрізу гаража: закритий (вище даху) і відкритий (лише стіни). */
const ROOF = 7;
const ROOF_CUT = 3.4;

interface Flying {
  it: Item;
  t: number;
  x: number;
  y: number;
  z: number;
  money: number;
  kg: number;
  mine: boolean;
  n: number;
}
interface Cube {
  on: boolean;
  t: number;
  kg: number;
  color: number;
  tx: number;
  spin: number;
}

export class Yard {
  /** Машина у дворі. */
  inside = false;
  /** Триває розвантаження: трос у цей час не рветься. */
  selling = false;
  /** Робот ожив: святкування, 0 — ні. */
  finale = 0;
  /** Висота готової частини робота (світова y) — сюди летять куби. */
  private uH = { value: 0 };
  private flying: Flying[] = [];
  private cubes: Cube[] = Array.from({ length: CUBES }, () => ({ on: false, t: 0, kg: 0, color: 0, tx: 0, spin: 0 }));
  private cubeMesh: THREE.InstancedMesh;
  private jaws: THREE.Mesh[] = [];
  private magnet: THREE.Mesh;
  private crane: THREE.Mesh;
  private robot = new THREE.Group();
  private arms: THREE.Group[] = [];
  private pad: THREE.Mesh;
  private garage: THREE.Mesh;
  private uCut = { value: ROOF };
  private arrows: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private next = 0;
  private streak = 0;
  private total = 0;
  private bite = 0;
  private hum = 0;
  private bump = 0;
  private d = new THREE.Object3D();
  private c = new THREE.Color();

  constructor(scene: THREE.Scene, mat: THREE.Material) {
    const put = (name: string, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(model(name), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
      return m;
    };
    const { press, robot, garage, crane, pad } = YARD;
    put('press', press.x, 0.12, press.z);
    for (const s of [-1, 1]) {
      const j = put('press_jaw', press.x + s * 1.5, 1.0, press.z);
      if (s > 0) j.rotation.y = Math.PI;
      this.jaws.push(j);
    }
    this.magnet = put('magnet', press.x, 9.4, press.z);
    this.crane = put('crane', crane.x, 0.1, crane.z);
    this.garage = put('garage', garage.x, 0.1, garage.z);
    this.garage.material = cutawayMaterial(this.uCut);
    const belt = put('conveyor', (press.x + 2.4 + robot.x - 4.4) / 2, 0.1, press.z);
    belt.scale.x = robot.x - 4.4 - (press.x + 2.4);

    const solid = buildMaterial(this.uH, true);
    const ghost = buildMaterial(this.uH, false);
    for (const m of [solid, ghost]) {
      const mesh = new THREE.Mesh(model('robot_body'), m);
      mesh.castShadow = m === solid;
      this.robot.add(mesh);
    }
    for (const s of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(s * 3.75, 9.2, 0);
      for (const m of [solid, ghost]) arm.add(new THREE.Mesh(model('robot_arm'), m));
      this.robot.add(arm);
      this.arms.push(arm);
    }
    this.robot.position.set(robot.x, ROBOT_BASE, robot.z);
    this.robot.scale.setScalar(ROBOT_SCALE);
    scene.add(this.robot);

    this.cubeMesh = new THREE.InstancedMesh(model('cube'), new THREE.MeshLambertMaterial({ vertexColors: true }), CUBES);
    this.cubeMesh.frustumCulled = false;
    this.cubeMesh.castShadow = true;
    this.cubeMesh.setColorAt(0, this.c.set(0xffffff));
    this.cubeMesh.count = 0;
    scene.add(this.cubeMesh);

    this.pad = new THREE.Mesh(
      new THREE.RingGeometry(2.2, 2.8, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2).scale(1.75, 1, 1.45),
      new THREE.MeshBasicMaterial({ color: 0x4fc3ff, transparent: true, opacity: 0.9, depthWrite: false }),
    );
    this.pad.position.set(pad.x, 0.26, pad.z);
    scene.add(this.pad);
    // стрілки на землі, що біжать у ворота гаража
    const tri = new THREE.Shape([[-1.7, 0], [0, 1.5], [1.7, 0], [1.7, 0.85], [0, 2.35], [-1.7, 0.85]].map(([x, y]) => new THREE.Vector2(x, y)));
    const ag = new THREE.ShapeGeometry(tri).rotateX(-Math.PI / 2);
    for (let k = 0; k < 4; k++) {
      const a = new THREE.Mesh(ag, new THREE.MeshBasicMaterial({ color: 0x4fc3ff, transparent: true, depthWrite: false }));
      a.position.set(pad.x, 0.24, 1.6 - k * 2.1);
      scene.add(a);
      this.arrows.push(a);
    }
  }

  /** Вказівник над гаражем: над дахом, а коли дах знято — над самим місцем. */
  get markerY(): number {
    return this.uCut.value + 1.6;
  }

  onPad(x: number, z: number): boolean {
    return Math.abs(x - YARD.pad.x) < 4.2 && Math.abs(z - YARD.pad.z) < 2.7;
  }

  /** Куди на роботі зараз кладуться куби (частка висоти 0..1). */
  private progress(g: Game): number {
    const s = g.save;
    const a = s.stage ? ROBOT[s.stage - 1].h : 0;
    return lerp(a, ROBOT[s.stage].h, clamp(s.stageKg / robotNeed(s.stage, s.robotN), 0, 1));
  }

  /** Показати робота одразу таким, яким він є в збереженні. */
  snap(g: Game): void {
    this.uH.value = ROBOT_BASE + this.progress(g) * ROBOT_H;
  }

  /** Річ летить у прес. mine — з хвоста гравця (рахується в серію). */
  launch(it: Item, money: number, mine: boolean): void {
    it.state = IS.Press;
    this.flying.push({ it, t: 0, x: it.rx, y: it.ry, z: it.rz, money, kg: KINDS[it.kind].kg, mine, n: mine ? this.streak : 0 });
  }

  update(dt: number, g: Game): void {
    const tail = g.tail;
    // гараж — теж двір: хвіст продається до кінця, навіть якщо машина вже заїхала всередину
    const { x, z } = g.car;
    this.inside = inSell(x, z) || (Math.abs(x - YARD.pad.x) < 5 && z < -3 && z > -15);
    this.selling = this.inside && tail.links.length > 0;
    if (this.selling) {
      this.next -= dt;
      if (this.next <= 0) {
        const it = tail.takeFirst(g);
        if (it) {
          const k = KINDS[it.kind];
          const money = Math.max(1, Math.round(k.price * (it.gold ? GOLD : 1) * g.st.price * (1 + STREAK * this.streak)));
          this.launch(it, money, true);
          this.streak++;
          this.total += money;
          this.next = Math.max(0.055, 0.24 - this.streak * 0.009) / g.st.sellRate;
          g.sfx.lift(this.streak);
        }
      }
    } else if (this.streak && !this.flying.some((f) => f.mine)) {
      g.onSold(this.streak, this.total, STREAK * (this.streak - 1));
      this.streak = 0;
      this.total = 0;
    }

    // політ до преса
    const { press, robot } = YARD;
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt / 0.62;
      const s = smooth(Math.min(1, f.t));
      const it = f.it;
      it.rx = lerp(f.x, press.x, s);
      it.rz = lerp(f.z, press.z, s);
      it.ry = lerp(f.y, MOUTH_Y, s) + Math.sin(Math.PI * Math.min(1, f.t)) * 4;
      it.yaw += dt * 7;
      it.lyaw = it.yaw;
      it.roll = Math.sin(f.t * 5) * 0.6;
      it.scale = f.t < 0.6 ? 1 : lerp(1, 0.45, (f.t - 0.6) / 0.4);
      if (f.t < 1) continue;
      this.flying.splice(i, 1);
      it.state = IS.Off;
      this.bite = 1;
      const k = KINDS[it.kind];
      g.earn(f.money, f.mine);
      if (f.mine || g.seen(press.x, press.z, 0)) {
        g.fx.text(press.x + (Math.random() - 0.5) * 4, 7 + Math.random() * 2, press.z + 1, `+$${f.money}`, it.gold ? '#ffd23f' : '#8dff8a');
        g.fx.emit(press.x, 5, press.z, k.color, 7, 5, 8, 0.35);
        g.fx.emit(press.x, 5, press.z, 0xffc04a, 4, 6, 9, 0.16);
        g.sfx.crush(f.n);
      }
      if (f.mine) {
        g.goals.on('sell', 1, k.id);
        g.fx.shake = Math.min(0.5, g.fx.shake + 0.12);
      }
      const c = this.cubes.find((q) => !q.on);
      if (c) Object.assign(c, { on: true, t: 0, kg: f.kg, color: it.gold ? 0xffc21a : k.color, tx: (Math.random() - 0.5) * 3.4, spin: Math.random() * 6 });
      else this.feed(f.kg, g);
    }

    // куби: конвеєр, потім стрибок на робота
    for (const c of this.cubes) {
      if (!c.on) continue;
      c.t += dt;
      if (c.t < 1.25) continue;
      c.on = false;
      this.feed(c.kg, g);
      this.bump = 1;
      if (g.seen(robot.x, robot.z, 0)) g.fx.emit(robot.x + c.tx, this.uH.value, robot.z + 1.6, 0xffd27a, 5, 4, 4, 0.16);
    }
    if (this.finale > 0) this.runFinale(dt, g);
  }

  /** Брухт доїхав до робота. */
  private feed(kg: number, g: Game): void {
    if (this.finale > 0) return;
    const s = g.save;
    s.stageKg += kg;
    const need = robotNeed(s.stage, s.robotN);
    if (s.stageKg < need) return;
    s.stageKg = Math.min(s.stageKg - need, need);
    g.onStage(s.stage);
    if (s.stage + 1 < ROBOT.length) {
      s.stage++;
      g.applyStats();
      return;
    }
    this.finale = 0.001;
    g.onRobotDone();
  }

  private runFinale(dt: number, g: Game): void {
    const t = (this.finale += dt);
    const r = this.robot;
    const { robot } = YARD;
    this.uH.value = 999;
    if (t < 5.5) {
      // танок
      r.position.y = ROBOT_BASE + Math.abs(Math.sin(t * 6)) * 1.2;
      r.rotation.y = Math.sin(t * 3) * 0.5;
      if (Math.random() < dt * 14) g.fx.confetti(robot.x + (Math.random() - 0.5) * 12, 10 + Math.random() * 5, robot.z + 3);
    } else {
      // зліт
      const q = t - 5.5;
      r.position.y = ROBOT_BASE + q * q * 9;
      r.rotation.y += dt * 4 * q;
      for (const s of [-1, 1]) g.fx.emit(robot.x + s * 1.3, r.position.y, robot.z, Math.random() < 0.5 ? 0xffa02e : 0xffe08a, 2, 2, -10, 0.7, -2, 0.6);
      g.fx.shake = Math.max(g.fx.shake, 0.4);
      if (q > 3.2) {
        this.finale = 0;
        r.position.y = ROBOT_BASE;
        r.rotation.y = 0;
        const s = g.save;
        s.robotN++;
        s.stage = 0;
        s.stageKg = 0;
        this.snap(g);
        g.applyStats();
        g.onNextRobot();
      }
    }
  }

  sync(dt: number, time: number, g: Game): void {
    const { press, robot } = YARD;
    // щелепи преса: рот відкритий, укус — різко до центру й повільно назад
    this.bite = Math.max(0, this.bite - dt * 5);
    const b = Math.sin(Math.min(1, this.bite) * Math.PI * 0.5);
    this.jaws[0].position.x = press.x - 1.5 + b * 1.1;
    this.jaws[1].position.x = press.x + 1.5 - b * 1.1;
    this.hum += ((this.flying.length ? 1 : 0) - this.hum) * Math.min(1, 6 * dt);
    this.magnet.position.y = 9.4 + Math.sin(time * 2) * 0.2 - this.hum * 0.8;
    this.magnet.rotation.y = time * (0.4 + this.hum * 5);
    this.crane.rotation.y = -0.1 + Math.sin(time * 0.35) * 0.55;
    this.pad.scale.setScalar(1 + Math.sin(time * 4) * 0.04);
    // дах знімається, коли машина під'їжджає; стрілки яскраві, коли є що купити
    const near = Math.hypot(g.car.x - YARD.pad.x, g.car.z - YARD.pad.z) < 15;
    this.uCut.value += ((near ? ROOF_CUT : ROOF) - this.uCut.value) * Math.min(1, 5 * dt);
    this.garage.castShadow = this.uCut.value > 5;
    const glow = g.toGarage || g.canUpgrade() ? 1 : 0.35;
    this.arrows.forEach((a, k) => (a.material.opacity = glow * (0.3 + 0.7 * Math.max(0, Math.sin(time * 6 - k * 1.1)))));

    if (!this.finale) {
      const want = ROBOT_BASE + this.progress(g) * ROBOT_H;
      this.uH.value += (want - this.uH.value) * Math.min(1, 5 * dt);
      this.bump = Math.max(0, this.bump - dt * 6);
      const k = ROBOT_SCALE * (1 + this.bump * 0.012);
      this.robot.scale.set(k, ROBOT_SCALE, k);
    }
    const f = this.finale;
    this.arms.forEach((a, i) => {
      const s = i ? 1 : -1;
      a.rotation.z = f ? s * (2.4 + Math.sin(f * 12) * 0.35) : s * (0.08 + Math.sin(time * 1.3) * 0.02);
      a.rotation.x = f ? 0 : Math.sin(time * 1.1 + i) * 0.05;
    });

    let n = 0;
    const x0 = press.x + 1.6;
    const x1 = robot.x - 3.4;
    for (const c of this.cubes) {
      if (!c.on) continue;
      const d = this.d;
      d.rotation.set(0, 0, 0);
      let sc = 1.15;
      if (c.t < 0.7) {
        d.position.set(lerp(x0, x1, c.t / 0.7), BELT_Y, press.z);
        sc *= Math.min(1, c.t * 8);
      } else {
        const q = (c.t - 0.7) / 0.55;
        d.position.set(lerp(x1, robot.x + c.tx, q), lerp(BELT_Y, this.uH.value, q) + Math.sin(q * Math.PI) * 3.2, lerp(press.z, robot.z + 1.2, q));
        d.rotation.set(q * 5, c.spin + q * 6, 0);
        sc *= 1 - q * 0.35;
      }
      d.scale.setScalar(sc);
      d.updateMatrix();
      this.cubeMesh.setMatrixAt(n, d.matrix);
      this.cubeMesh.setColorAt(n++, this.c.set(c.color));
    }
    this.cubeMesh.count = n;
    if (n) {
      this.cubeMesh.instanceMatrix.needsUpdate = true;
      this.cubeMesh.instanceColor!.needsUpdate = true;
    }
  }
}
