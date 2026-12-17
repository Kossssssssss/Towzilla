import './style.css';
import * as THREE from 'three';
import { U, loadModels, xrayMaterial } from './assets';
import { CAR_CIRCLES, Car, type Control } from './car';
import { DEFAULTS, DEV, LOW, MOBILE, STEP, type Tuning } from './config';
import { D, DISTRICTS, TRUCKS, UPGRADES, fmt, newSave, robotNeed, stats, upCost, type Save, type Stats, type TruckId, type UpId } from './economy';
import { Fx } from './fx';
import { Goals, tier } from './goals';
import { Hud } from './hud';
import { lang, setLang, t, type Key } from './i18n';
import { endFrame, key, onFirstInput, tap } from './input';
import { IS, Items, KINDS, type Item, type View } from './items';
import { START, YARD, districtAt, groundY } from './layout';
import { loadDone, loadProgress } from './loader';
import * as P from './palette';
import { Peds } from './peds';
import { portal } from './portal';
import { Props, type Prop, type PropDef } from './props';
import { Ropes } from './rope';
import { Sfx } from './sfx';
import { Tail } from './tail';
import { renderThumbs } from './thumbs';
import { Touch } from './touch';
import { Traffic } from './traffic';
import { CONTACTS, clamp, lerp } from './util';
import { World } from './world';
import { Yard } from './yard';

const SAVE_KEY = 'buksyr.save.v1';
const PITCH = 0.98; // кут камери над горизонтом (~56°)
const SKY = P.ZONE.map((z) => new THREE.Color(z.sky));

function loadSave(): Save {
  const s = newSave();
  try {
    const raw = JSON.parse(portal.read(SAVE_KEY) ?? 'null') as Partial<Save> | null;
    if (raw && raw.v === s.v) return { ...s, ...raw, up: { ...s.up, ...raw.up } };
  } catch {
    /* пошкоджене збереження — починаємо спочатку */
  }
  return s;
}

export class Game {
  t: Tuning = { ...DEFAULTS };
  save = loadSave();
  st: Stats = stats(this.save);
  scene = new THREE.Scene();
  renderer: THREE.WebGLRenderer;
  camera = new THREE.PerspectiveCamera(45, 1, 1, 1200);
  sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
  world: World;
  props: Props;
  items: Items;
  car: Car;
  tail = new Tail();
  fx: Fx;
  sfx = new Sfx();
  yard: Yard;
  traffic: Traffic;
  goals = new Goals(this);
  touch: Touch;
  hud: Hud;
  /** Серія збитих об'єктів: лічильник, частка часу, що лишився, множник монет. */
  combo = 0;
  comboT = 0;
  paused = false;

  private peds: Peds;
  private view: View = { x0: 0, x1: 0, z0: 0, z1: 0 };
  private camDist = 30;
  private focus = new THREE.Vector3();
  private cine: { x: number; z: number; dist: number; t: number } | null = null;
  private ropes: Ropes;
  private marker: THREE.Mesh;
  private target: { x: number; z: number } | null = null;
  private blob: THREE.Mesh;
  private v3 = new THREE.Vector3();
  private q: Item[] = [];
  private time = 0;
  private moved = 0;
  private hookT = 0;
  private warnT = 0;
  private heavyT = 20;
  private smokeT = 0;
  private slowT = 0;
  private saveT = 5;
  private adT = 180;
  private lastSale = 0;
  private padDone = false;
  /** Гравець попросив показати дорогу до гаража. */
  toGarage = false;
  private gateT = 0;
  private tipT = 0;
  private skids: [number, number][] | null = null;
  private fpsN = 0;
  private fpsT = 0;
  private slowSec = 0;
  private shadowSize = 0;
  private mag = 0;

  constructor() {
    const canvas = document.getElementById('c') as HTMLCanvasElement;
    const thumbs = renderThumbs();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !LOW && devicePixelRatio < 1.5, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, LOW ? (MOBILE ? 1.35 : 1) : 1.5));
    this.renderer.shadowMap.enabled = !LOW;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = SKY[0].clone();
    this.scene.fog = new THREE.Fog(P.ZONE[0].sky, 80, 260);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xa89a88, 1.75));
    this.sun.castShadow = !LOW;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.04;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 400;
    this.scene.add(this.sun, this.sun.target);

    const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
    const xray = xrayMaterial();
    this.world = new World(this.scene, xray, this.save.open);
    this.world.refreshSigns(this.save.paid);
    this.props = new Props(this.scene, xray, this.world);
    this.items = new Items(this.scene, LOW);
    this.items.fill(this.world);
    this.yard = new Yard(this.scene, solid);
    this.traffic = new Traffic(this.scene, solid);
    this.peds = new Peds(this.scene, solid);
    this.car = new Car(solid);
    this.car.setTruck(this.save.truck);
    this.scene.add(this.car.mesh);
    this.fx = new Fx(this.scene);

    this.ropes = new Ropes(this.scene);
    this.marker = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.7, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffd23f }));
    this.blob = new THREE.Mesh(
      new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2).scale(1.5, 1, 2.9),
      new THREE.MeshBasicMaterial({ color: 0x1c2636, transparent: true, opacity: 0.28, depthWrite: false }),
    );
    this.blob.visible = LOW;
    this.scene.add(this.marker, this.blob);

    if (this.save.goal > 1) this.car.place(0, 10, 0);
    else this.car.place(START.x, START.z, START.h);
    this.focus.set(this.car.x, 0, this.car.z);
    this.yard.snap(this);

    this.hud = new Hud(this, thumbs);
    this.touch = new Touch(canvas);
    this.sfx.set(this.save.sound, this.save.music);
    for (const ev of ['pointerdown', 'pointerup', 'keydown']) addEventListener(ev, () => this.sfx.unlock());
    onFirstInput(() => {
      this.hud.hideTitle();
      portal.start();
    });
    addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      this.sfx.pause(document.hidden);
      if (document.hidden) this.store();
    });
    addEventListener('pagehide', () => this.store());
    this.resize();
    this.benchmark();
    this.goals.check();
    this.offline();
  }

  private resize(): void {
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }

  // ------------------------------------------------------------ збереження й гроші
  private wiped = false;
  store(): void {
    if (this.wiped) return;
    this.save.seen = Date.now();
    portal.write(SAVE_KEY, JSON.stringify(this.save));
  }
  resetAll(): void {
    this.wiped = true;
    const s = newSave();
    s.lang = this.save.lang;
    portal.write(SAVE_KEY, JSON.stringify(s));
    location.reload();
  }
  private offline(): void {
    const s = this.save;
    if (!s.up.helper || !s.seen) return;
    const sec = Math.min(7200, (Date.now() - s.seen) / 1000);
    const money = Math.floor(this.traffic.income(this) * sec * 0.25);
    if (sec < 120 || money < 1) return;
    s.money += money;
    this.hud.offline(money);
  }

  applyStats(): void {
    this.st = stats(this.save);
  }
  robotNeed(): number {
    return robotNeed(this.save.stage, this.save.robotN);
  }
  addMoney(v: number): void {
    this.save.money += v;
    this.save.earned += v;
  }
  /** Гроші з преса. */
  earn(v: number, mine: boolean): void {
    this.addMoney(v);
    if (mine) this.lastSale += v;
  }

  canUpgrade(): boolean {
    const s = this.save;
    return UPGRADES.some((u) => s.up[u.id] < u.max && s.money >= upCost(u, s.up[u.id]));
  }
  buyUpgrade(id: UpId): void {
    const s = this.save;
    const u = UPGRADES.find((q) => q.id === id)!;
    const cost = upCost(u, s.up[id]);
    if (s.up[id] >= u.max || s.money < cost) {
      this.sfx.deny();
      return;
    }
    s.money -= cost;
    s.up[id]++;
    this.applyStats();
    this.sfx.buy();
    this.celebrate();
    this.goals.on('buy', 1);
    this.store();
  }
  buyTruck(id: TruckId): void {
    const s = this.save;
    const d = TRUCKS.find((q) => q.id === id)!;
    if (s.truck === id) return;
    const fresh = !s.trucks.includes(id);
    if (fresh) {
      if (s.money < d.cost) {
        this.sfx.deny();
        return;
      }
      s.money -= d.cost;
      s.trucks.push(id);
      this.hud.toast(t('new_truck'), '#3d8bff');
      this.sfx.fanfare();
      portal.happy();
    } else this.sfx.buy();
    s.truck = id;
    this.car.setTruck(id);
    this.applyStats();
    this.celebrate();
    this.goals.on('truck', s.trucks.length);
    this.store();
  }
  private celebrate(): void {
    this.car.kick(6);
    this.fx.emit(this.car.x, 1.5, this.car.z, 0xffd23f, 14, 6, 9, 0.22, 16);
    this.fx.emit(this.car.x, 1.5, this.car.z, 0x7dff7a, 10, 5, 8, 0.22, 16);
  }

  // ------------------------------------------------------------ події
  get comboMul(): number {
    return Math.min(5, 1 + Math.floor(this.combo / 8) * 0.5);
  }

  onKnock(p: Prop, d: PropDef, sp: number): void {
    const near = Math.hypot(p.x - this.car.x, p.z - this.car.z) < 140;
    if (!near) return;
    this.combo++;
    this.comboT = 1;
    const v = Math.max(1, Math.round(d.coins * tier(this.save) * this.comboMul * 0.6));
    this.addMoney(this.fx.dropCoins(p.x, p.z, v));
    this.fx.emit(p.x, 0.8, p.z, d.color, 6, 3 + sp * 0.2, 6);
    this.sfx.thump(clamp(sp / 14, 0.3, 1));
    if (d.model === 'hydrant') this.fx.fountain(p.x0, p.z0);
    this.fx.shake = Math.min(0.5, this.fx.shake + 0.05);
    this.goals.on('smash', 1);
  }

  onBlast(x: number, z: number): void {
    this.fx.blast(x, z);
    this.sfx.boom();
    this.fx.shake = Math.min(1.3, this.fx.shake + 0.6);
    this.items.pushFree(x, z, 5, 0, 0, STEP);
    const d = Math.hypot(this.car.x - x, this.car.z - z);
    if (d < 7) this.car.kick(5);
  }

  /** Трос порвався перед lost[0]; prev — остання річ, що лишилась (null — сама машина). */
  onBreak(lost: Item[], v: number, prev: Item | null): void {
    const a = lost[0];
    this.ropes.snap(prev, a);
    // машину відпустило — її кидає вперед
    const kg = lost.reduce((q, it) => q + KINDS[it.kind].kg, 0);
    const push = 3 * (kg / (kg + this.st.pull));
    this.car.vx += Math.sin(this.car.h) * push;
    this.car.vz += Math.cos(this.car.h) * push;
    this.hud.toast(t('snapped'));
    this.sfx.snap();
    this.fx.shake = Math.min(1.2, this.fx.shake + 0.7);
    this.fx.emit(a.x, 1, a.z, 0x4a3524, 12, 5 + v * 0.2, 6, 0.18);
  }

  /** Хвіст збив машину з потоку. */
  onCrash(x: number, z: number, color: number): void {
    this.combo++;
    this.comboT = 1;
    this.fx.emit(x, 1, z, color, 8, 5, 7);
    this.sfx.thump(1);
    this.addMoney(this.fx.dropCoins(x, z, 4 * tier(this.save)));
  }

  onLoot(x: number, z: number, value: number): void {
    this.hud.toast(t('looted'), '#8e5bd0');
    this.sfx.boom();
    this.fx.confetti(x, 2, z);
    this.fx.shake = Math.min(1.2, this.fx.shake + 0.6);
    this.addMoney(this.fx.dropCoins(x, z, Math.max(10, value * 0.25)));
    this.goals.on('rival', 1);
  }

  onSold(count: number, total: number, bonus: number): void {
    const s = this.save;
    s.best = Math.max(s.best, count);
    this.lastSale = total;
    if (count >= 2) this.hud.sale(count, total, bonus, portal.ads && count >= 5);
    if (count >= 10) portal.happy();
    this.goals.on('chain', count);
    this.store();
  }
  doubleSale(): void {
    const v = this.lastSale;
    portal.ad('rewarded', (on) => this.pauseAll(on), (ok) => {
      if (!ok) return;
      this.addMoney(v);
      this.sfx.fanfare();
      this.hud.toast(`+$${fmt(v)}`, '#1f9d45');
      this.hud.hideSale();
      this.store();
    });
  }

  onStage(_stage: number): void {
    this.hud.toast(`${t('stage_done')}\n${t('price_up')}`, '#e08a1c', 2.4);
    this.sfx.fanfare();
    for (let i = 0; i < 4; i++) this.fx.confetti((i - 1.5) * 4, 9, YARD.robot.z + 4);
    portal.happy();
  }
  onRobotDone(): void {
    this.hud.toast(t('robot_done'), '#e08a1c', 5);
    this.sfx.fanfare();
    this.cine = { x: 0, z: -17, dist: 56, t: 9 };
    this.addMoney(100 * tier(this.save) * 10);
    portal.happy();
  }
  onNextRobot(): void {
    this.hud.toast(t('robot_new'), '#3d8bff', 2.5);
    this.store();
  }
  onGoal(reward: number): void {
    if (!this.hud) return;
    this.addMoney(reward);
    this.hud.goalDone();
    this.sfx.buy();
    if (reward) this.fx.text(this.car.x, 4.5, this.car.z, `+$${fmt(reward)}`, '#8dff8a');
    this.store();
  }
  onModalClosed(m: string): void {
    if (m !== 'garage') return;
    this.padDone = true;
    if (portal.ads && this.adT <= 0) {
      this.adT = 240;
      portal.ad('midgame', (on) => this.pauseAll(on), () => {});
    }
  }
  private pauseAll(on: boolean): void {
    this.paused = on;
    this.sfx.pause(on);
    if (on) portal.stop();
    else portal.start();
  }

  /** Чи видно точку в кадрі (з запасом m). */
  seen(x: number, z: number, m: number): boolean {
    const v = this.view;
    return x > v.x0 - m && x < v.x1 + m && z > v.z0 - m && z < v.z1 + m;
  }

  // ------------------------------------------------------------ симуляція
  private control(): Control {
    const c: Control = { dir: this.car.h, mag: 0, brake: key('Space') };
    if (this.cine || (this.hud.modal && this.hud.modal !== 'garage')) return c;
    const s = this.touch;
    if (s.mag > 0) {
      c.dir = Math.atan2(s.x, s.y);
      c.mag = s.mag;
      return c;
    }
    const ix = +(key('KeyD') || key('ArrowRight')) - +(key('KeyA') || key('ArrowLeft'));
    const iz = +(key('KeyS') || key('ArrowDown')) - +(key('KeyW') || key('ArrowUp'));
    if (ix || iz) {
      c.dir = Math.atan2(ix, iz);
      c.mag = 1;
      return c;
    }
    if (s.mouse) {
      const p = this.v3.set(this.car.x, 1, this.car.z).project(this.camera);
      const dx = s.mouse.x - ((p.x + 1) / 2) * innerWidth;
      const dy = (s.mouse.y - ((1 - p.y) / 2) * innerHeight) / Math.sin(PITCH);
      const L = Math.hypot(dx, dy);
      if (L > 28) {
        c.dir = Math.atan2(dx, dy);
        c.mag = clamp(L / 130, 0.4, 1);
      }
    }
    return c;
  }

  step(dt: number): void {
    const car = this.car;
    const c = this.control();
    this.mag = c.mag;
    this.time += dt;
    const mf = 1 + this.tail.kg / this.st.pull;
    const d = districtAt(car.x, car.z);
    const x0 = car.x;
    const z0 = car.z;
    car.update(dt, this.t, this.st, mf, c, d === D.Winter && !car.hover ? 0.55 : 1);
    this.collideCar();
    this.moved += Math.hypot(car.x - x0, car.z - z0);
    this.tail.update(dt, this);
    if (this.tail.strain > 0.3) this.sfx.creak(this.tail.strain);
    this.traffic.update(dt, this);
    this.items.update(dt, this);
    this.props.update(dt, this);
    this.yard.update(dt, this);
    this.world.update(dt, this.time);
    this.pickups(dt);
    this.gates(dt);

    if (this.comboT > 0) {
      this.comboT -= dt / 2.4;
      if (this.comboT <= 0) this.combo = 0;
    }
    const drift = car.drifting;

    this.smokeT -= dt;
    if (this.smokeT <= 0 && drift) {
      this.smokeT = 0.045;
      const fx = Math.sin(car.h);
      const fz = Math.cos(car.h);
      for (const s of [-1, 1]) {
        const x = car.x - fx * 1.7 + fz * s;
        const z = car.z - fz * 1.7 - fx * s;
        this.fx.emit(x, 0.3, z, d === D.Winter ? 0xffffff : d === D.Desert ? 0xe6bd80 : 0xe8e4dc, 1, 0.6, 1.2, 0.42, -1.5, 0.45);
      }
    }
    if (mf > 3.2 && this.mag > 0 && (this.heavyT -= dt) <= 0) {
      this.heavyT = 60;
      this.hud.toast(t('heavy'), '#e08a1c', 2);
    }
  }

  private collideCar(): void {
    const car = this.car;
    const fx = Math.sin(car.h);
    const fz = Math.cos(car.h);
    for (const [off, r] of CAR_CIRCLES) {
      const cx = car.x + fx * off;
      const cz = car.z + fz * off;
      const n = this.world.contacts(cx, cz, r);
      for (let i = 0; i < n; i++) {
        const ct = CONTACTS[i];
        car.x += ct.nx * ct.pen;
        car.z += ct.nz * ct.pen;
        const vn = car.vx * ct.nx + car.vz * ct.nz;
        if (vn < 0) {
          car.vx -= 1.15 * vn * ct.nx;
          car.vz -= 1.15 * vn * ct.nz;
          if (vn < -8) {
            this.fx.shake = Math.min(1, this.fx.shake - vn * 0.025);
            this.sfx.thump(clamp(-vn / 18, 0.2, 1));
            this.fx.emit(cx - ct.nx * r, 0.8, cz - ct.nz * r, 0xd8d2c4, 6, 3, 4, 0.25);
          }
        }
      }
      const slow = this.props.collide(cx, cz, r, car.vx, car.vz, this);
      car.vx *= slow;
      car.vz *= slow;
      const px = this.props.pushX;
      const pz = this.props.pushZ;
      if (px || pz) {
        car.x += px;
        car.z += pz;
        const d = Math.hypot(px, pz);
        const vn = (car.vx * px + car.vz * pz) / d;
        if (vn < 0) {
          car.vx -= (vn * px) / d;
          car.vz -= (vn * pz) / d;
        }
      }
    }
  }

  private pickups(dt: number): void {
    const car = this.car;
    this.hookT -= dt;
    this.warnT -= dt;
    const fx = Math.sin(car.h);
    const fz = Math.cos(car.h);
    const full = this.tail.links.length >= this.st.maxLinks;
    for (const [off, r] of CAR_CIRCLES) {
      const cx = car.x + fx * off;
      const cz = car.z + fz * off;
      const reach = full ? 0.35 : this.st.reach;
      for (const it of this.items.grid.query(cx, cz, r + reach + 2, this.q)) {
        if ((it.state !== IS.Free && it.state !== IS.Drive) || it.cool > 0) continue;
        const k = KINDS[it.kind];
        const rr = r + k.r + reach;
        if ((it.x - cx) ** 2 + (it.z - cz) ** 2 >= rr * rr) continue;
        if (full) {
          if (this.warnT <= 0) {
            this.warnT = 5;
            this.hud.toast(t('full'), '#e08a1c');
          }
          continue;
        }
        if (this.hookT > 0 || this.yard.inside) continue;
        this.hookT = 0.07;
        this.tail.attach(it, this);
        car.kick(2.2);
        this.sfx.clack();
        this.fx.text(it.ox, 2.8, it.oz, `$${fmt(k.price * (it.gold ? 10 : 1) * this.st.price)}`, it.gold ? '#ffd23f' : '#ffffff');
        if (it.gold) {
          this.hud.toast(t('golden'), '#d99a0b');
          this.sfx.buy();
          this.fx.emit(it.ox, 1.5, it.oz, 0xffd23f, 16, 6, 9, 0.25);
        }
        this.goals.on('hook', 1);
        break;
      }
      this.items.pushFree(cx, cz, r, car.vx, car.vz, dt);
    }
  }

  /** Ворота районів: зупинись на колі — гроші самі перетікають. */
  private gates(dt: number): void {
    const s = this.save;
    const car = this.car;
    this.gateT -= dt;
    for (const g of this.world.gates) {
      if (s.open[g.d] || Math.hypot(car.x - g.px, car.z - g.pz) > 5) continue;
      const cost = DISTRICTS[g.d].cost;
      if (Math.abs(car.vF) > 6 || s.money < 1) continue;
      const pay = Math.min(Math.floor(s.money), cost - s.paid[g.d], Math.max(1, Math.ceil((cost * dt) / 1.6)));
      s.money -= pay;
      s.paid[g.d] += pay;
      if (this.gateT <= 0) {
        this.gateT = 0.08;
        this.world.signText(g, cost - s.paid[g.d]);
        this.sfx.coin();
        this.fx.emit(g.x + (Math.random() - 0.5) * 8, 3, g.z, 0xffd23f, 3, 3, 8, 0.24);
      }
      if (s.paid[g.d] < cost) continue;
      this.world.openDistrict(g.d);
      this.world.refreshSigns(s.paid);
      this.hud.toast(`${t('opened')} ${t(DISTRICTS[g.d].id as Key)}`, '#1f9d45', 3);
      this.sfx.fanfare();
      for (let i = 0; i < 5; i++) this.fx.confetti(g.x + (Math.random() - 0.5) * 14, 5, g.z + (Math.random() - 0.5) * 6);
      this.cine = { x: g.x + (g.x - g.px) * 2, z: g.z + (g.z - g.pz) * 2, dist: 62, t: 2.6 };
      this.goals.on('open', g.d);
      portal.happy();
      this.store();
    }
    // місце в гаражі
    const on = this.yard.onPad(car.x, car.z);
    if (!on) {
      if (this.hud.modal === 'garage') this.hud.close();
      this.padDone = false;
    } else if (!this.padDone && !this.hud.modal && Math.abs(car.vF) < 6 && !this.cine && !this.yard.selling) {
      this.toGarage = false;
      this.hud.openGarage();
    }
  }

  /** Кнопка з ключем: прокачка лише в гаражі, тож вона вмикає стрілку туди. На колі — відкриває. */
  garageButton(): void {
    if (this.hud.modal === 'garage') this.hud.close();
    else if (this.yard.onPad(this.car.x, this.car.z)) this.hud.openGarage();
    else {
      this.toGarage = !this.toGarage;
      if (this.toGarage) this.hud.toast(t('to_garage'), '#3d8bff', 2.2);
    }
  }

  // ------------------------------------------------------------ кадр
  render(dt: number, a: number): void {
    if (tap('KeyR')) this.tail.releaseAll(this);
    if (tap('Escape')) this.hud.close();
    if (tap('KeyE') || tap('KeyG')) this.garageButton();
    if (tap('KeyM')) {
      this.save.sound = this.save.music = !this.save.sound;
      this.sfx.set(this.save.sound, this.save.music);
    }
    for (let i = 1; i <= 5; i++) if (tap(`Digit${i}`)) this.hud.digit(i);
    endFrame();

    const car = this.car;
    this.items.sync(a, this.view);
    car.sync(dt, a, groundY(car.x, car.z), this.time);
    this.traffic.sync(a);
    this.yard.sync(dt, this.time, this);
    this.props.sync(this.view);
    this.peds.sync(dt, this.view, car, () => this.sfx.yelp());
    this.syncRopes(dt);
    this.marks();
    this.updateCamera(dt);
    this.fx.update(dt, this.camera, car, districtAt(car.x, car.z) === D.Winter, this.time, (v) => {
      this.addMoney(v);
      this.sfx.coin();
    });
    this.pointer(dt);
    this.hints(dt);
    this.hud.update(dt);
    const sp = Math.hypot(car.vx, car.vz);
    this.sfx.update(clamp(sp / 30, 0, 1), this.mag, car.drifting ? clamp(Math.abs(car.vL) / 12, 0.3, 1) : 0);
    this.renderer.render(this.scene, this.camera);

    this.adT -= dt;
    if ((this.slowT -= dt) <= 0) {
      this.slowT = 0.1;
      this.target = this.yard.selling ? null : this.toGarage ? YARD.pad : this.goals.target();
      this.hud.slow();
    }
    if ((this.saveT -= dt) <= 0) {
      this.saveT = 8;
      this.store();
    }
    this.measure(dt);
  }

  /** Перед стартом міряємо, за скільки відеокарта малює кадр, і одразу ставимо роздільність, яку вона тягне. */
  private benchmark(): void {
    const r = this.renderer;
    const gl = r.getContext();
    const px = new Uint8Array(4);
    this.updateCamera(0);
    const frame = () => {
      const t0 = performance.now();
      r.render(this.scene, this.camera);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // чекаємо, поки GPU домалює
      return performance.now() - t0;
    };
    frame();
    frame();
    const ms = [frame(), frame(), frame(), frame(), frame()].sort((a, b) => a - b)[2];
    if (ms > 10) {
      r.setPixelRatio(Math.max(0.75, r.getPixelRatio() * Math.sqrt(10 / ms)));
      this.resize();
    }
    if (ms > 30) this.sun.castShadow = false;
  }

  /** FPS і автоякість: якщо пристрій не тягне — зменшуємо роздільність, потім вимикаємо тіні. */
  private measure(dt: number): void {
    this.fpsN++;
    this.fpsT += dt;
    if (this.fpsT < 1) return;
    const fps = this.fpsN / this.fpsT;
    this.fpsN = 0;
    this.fpsT = 0;
    if (DEV) {
      const i = this.renderer.info.render;
      this.hud.fps(`${Math.round(fps)} FPS · ${i.calls} dc · ${Math.round(i.triangles / 1000)}k tri · ×${this.renderer.getPixelRatio().toFixed(2)}`);
    }
    // рівно 10 — це стеля dt: вкладку пригальмував браузер, а не відеокарта
    if (document.hidden || this.time < 4 || fps < 10.5) return;
    this.slowSec = fps < 42 ? this.slowSec + 1 : 0;
    if (this.slowSec < 2) return;
    this.slowSec = 0;
    const pr = this.renderer.getPixelRatio();
    if (this.sun.castShadow && pr <= 1) this.sun.castShadow = false;
    else if (pr > 0.75) {
      this.renderer.setPixelRatio(Math.max(0.75, pr * 0.8));
      this.resize();
    }
  }

  private syncRopes(dt: number): void {
    const m = this.car.mesh;
    this.ropes.sync(dt, this);
    this.blob.position.set(m.position.x, groundY(m.position.x, m.position.z) + 0.07, m.position.z);
    this.blob.rotation.y = m.rotation.y;
  }

  /** Сліди шин на заносі. */
  private marks(): void {
    const car = this.car;
    if (!car.drifting || car.hover) {
      this.skids = null;
      return;
    }
    const m = car.mesh;
    const fx = Math.sin(m.rotation.y);
    const fz = Math.cos(m.rotation.y);
    const now = [-1, 1].map((s): [number, number] => [m.position.x - fx * 1.55 + fz * s, m.position.z - fz * 1.55 - fx * s]);
    if (this.skids) {
      if (Math.hypot(now[0][0] - this.skids[0][0], now[0][1] - this.skids[0][1]) < 0.5) return;
      now.forEach((p, i) => this.fx.skidMark(...this.skids![i], ...p));
    }
    this.skids = now;
  }

  private updateCamera(dt: number): void {
    const car = this.car.mesh.position;
    const links = this.tail.links;
    const asp = this.camera.aspect;
    // На вертикальному екрані кадр вузький: відсуваємо камеру, щоб було видно боки
    const portrait = asp < 1 ? Math.pow(1 / asp, 0.88) : 1;
    let want = (25 + 1.9 * Math.sqrt(this.tail.length)) * portrait;
    // Що довший хвіст, то вище камера: це й показник прогресу
    const look = portrait > 1 ? 0.28 : 0.38;
    let fx = car.x + this.car.vx * look;
    let fz = car.z + this.car.vz * look;
    if (links.length) {
      let sx = 0;
      let sz = 0;
      for (const it of links) {
        sx += it.x;
        sz += it.z;
      }
      const w = Math.min(0.25, links.length * 0.02);
      fx = lerp(fx, clamp(sx / links.length, car.x - 18, car.x + 18), w);
      fz = lerp(fz, clamp(sz / links.length, car.z - 12, car.z + 12), w);
    }
    let speed = 4.5;
    if (this.cine) {
      fx = this.cine.x;
      fz = this.cine.z;
      want = this.cine.dist * Math.min(1.35, portrait);
      speed = 3;
      if ((this.cine.t -= dt) <= 0) this.cine = null;
    } else if (this.yard.inside && (this.yard.selling || !this.yard.onPad(car.x, car.z))) {
      // у дворі — щоб було видно і прес, і робота
      fx = lerp(fx, 0, 0.5);
      fz = lerp(fz, -12, 0.74);
      want = Math.max(want, 51 * Math.min(1.35, portrait));
      speed = 3;
    }
    want *= this.t.camZoom;
    this.camDist += (want - this.camDist) * (1 - Math.exp(-(this.cine || this.yard.inside ? 2.5 : 1.4) * dt));
    const k = 1 - Math.exp(-speed * dt);
    this.focus.x += (fx - this.focus.x) * k;
    this.focus.z += (fz - this.focus.z) * k;
    const d = this.camDist;
    const sh = this.fx.shake;
    const jx = (Math.random() - 0.5) * sh;
    const jz = (Math.random() - 0.5) * sh;
    const cam = this.camera;
    cam.position.set(this.focus.x + jx, Math.sin(PITCH) * d, this.focus.z + Math.cos(PITCH) * d + jz);
    cam.lookAt(this.focus.x + jx, 0, this.focus.z + jz);
    cam.updateMatrixWorld();
    U.uEye.value.copy(cam.position);
    U.uCar.value.set(car.x, 1.2, car.z);

    // прямокутник землі, який видно: за ним відсікаємо речі й об'єкти
    const v = this.view;
    v.x0 = v.z0 = 1e9;
    v.x1 = v.z1 = -1e9;
    for (const [nx, ny] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const p = this.v3.set(nx, ny, 0.5).unproject(cam).sub(cam.position);
      const s = p.y < -0.01 ? Math.min(400, -cam.position.y / p.y) : 400;
      const x = cam.position.x + p.x * s;
      const z = cam.position.z + p.z * s;
      v.x0 = Math.min(v.x0, x - 3);
      v.x1 = Math.max(v.x1, x + 3);
      v.z0 = Math.min(v.z0, z - 3);
      v.z1 = Math.max(v.z1, z + 6);
    }

    const sky = this.scene.background as THREE.Color;
    sky.lerp(SKY[districtAt(this.focus.x, this.focus.z)], 1 - Math.exp(-2 * dt));
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(sky);
    fog.near = d * 2;
    fog.far = d * 4.5;
    // Тінь лише навколо того, що видно
    this.sun.position.set(this.focus.x - 40, 90, this.focus.z + 30);
    this.sun.target.position.set(this.focus.x, 0, this.focus.z);
    const s = Math.ceil((d * 1.15) / 5) * 5;
    if (s !== this.shadowSize) {
      this.shadowSize = s;
      const c = this.sun.shadow.camera;
      c.left = c.bottom = -s;
      c.right = c.top = s;
      c.updateProjectionMatrix();
    }
  }

  /** Стрілка до цілі: конус над нею, якщо вона в кадрі, інакше — на краю екрана. */
  private pointer(dt: number): void {
    const g = this.target;
    this.marker.visible = false;
    if (!g || this.cine || this.hud.modal) return this.hud.pointer(null);
    this.v3.set(g.x, 1, g.z).project(this.camera);
    const W = innerWidth;
    const H = innerHeight;
    const x = ((this.v3.x + 1) / 2) * W;
    const y = ((1 - this.v3.y) / 2) * H;
    const top = W <= 700 ? 150 : 96;
    const low = 84;
    const px = 46;
    if (x > px && x < W - px && y > top && y < H - 60) {
      this.marker.visible = true;
      this.marker.position.set(g.x, (g === YARD.pad ? this.yard.markerY : 4.6) + Math.sin(this.time * 5) * 0.4, g.z);
      this.marker.rotation.y += dt * 2.5;
      return this.hud.pointer(null);
    }
    const cx = W / 2;
    const cy = H / 2;
    const dx = x - cx;
    const dy = y - cy;
    const k = Math.min((dx > 0 ? W - px - cx : cx - px) / Math.abs(dx || 1), (dy > 0 ? H - low - cy : cy - top) / Math.abs(dy || 1));
    const dist = Math.hypot(g.x - this.car.x, g.z - this.car.z);
    this.hud.pointer({ x: cx + dx * k, y: cy + dy * k, a: Math.atan2(dx, -dy), text: `${Math.round(dist)} ${lang === 'uk' ? 'м' : 'm'}` });
  }

  private hints(dt: number): void {
    const touch = this.touch.active;
    if (this.hud.modal) return this.hud.hint(null);
    if (this.moved < 14 && this.save.goal === 0) return this.hud.hint(touch ? t('h_touch') : t('h_pc'), touch);
    if (!touch && this.save.goal >= 2 && this.save.goal < 4 && this.tipT < 7) {
      this.tipT += dt;
      return this.hud.hint(t('h_pc2'));
    }
    this.hud.hint(null);
  }
}

async function boot(): Promise<void> {
  loadProgress(0.2);
  await Promise.all([portal.init(), loadModels((p) => loadProgress(0.2 + p * 0.6))]);
  loadProgress(0.8);
  await new Promise((r) => setTimeout(r, 40)); // дати екрану завантаження домалюватись: далі кадр надовго зайнятий
  setLang(loadSave().lang);
  const game = new Game();
  if (DEV) (window as unknown as { game: Game }).game = game;
  let last = performance.now();
  let acc = 0;
  let first = true;
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (game.paused) return;
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      game.step(STEP);
      acc -= STEP;
      steps++;
    }
    if (steps === 5) acc = 0;
    game.render(dt, acc / STEP);
    if (first) {
      first = false;
      loadDone();
    }
  };
  requestAnimationFrame(frame);
}

void boot();
