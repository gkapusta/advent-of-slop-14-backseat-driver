// The road: a loop through the snow, and everything that stands beside it.
import * as THREE from 'three';

export const LANES = 4;
export const LANE_W = 3.6;
const HALF = (LANES * LANE_W) / 2;

/** Sideways position of a lane's middle, in metres from the middle of the road. */
export function laneX(lane: number): number {
  return (lane - (LANES - 1) / 2) * LANE_W;
}

// The loop goes once round the origin, so its distance from there is known for every bearing.
const RADII = [215, 250, 205, 150, 185, 245, 235, 170, 135, 195, 255, 230, 180, 205];
const HEIGHTS = [0, 3, 8, 6, 1, -2, 2, 8, 12, 7, 1, -2, 2, 1];
const curve = new THREE.CatmullRomCurve3(
  RADII.map((r, i) => {
    const a = (i / RADII.length) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * r, HEIGHTS[i]!, Math.sin(a) * r);
  }),
  true,
  'centripetal',
);

export const LEN = curve.getLength();
const N = Math.round(LEN / 2);
const P = curve.getSpacedPoints(N).slice(0, N);
const T: THREE.Vector3[] = [];
const R: THREE.Vector3[] = [];
const UP = new THREE.Vector3(0, 1, 0);
for (let i = 0; i < N; i++) {
  const t = P[(i + 1) % N]!.clone().sub(P[(i + N - 1) % N]!).normalize();
  T.push(t);
  R.push(new THREE.Vector3().crossVectors(t, UP).normalize());
}

export interface Frame {
  pos: THREE.Vector3;
  fwd: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
}
export function frame(): Frame {
  return { pos: new THREE.Vector3(), fwd: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3() };
}

/** Where the road is, and which way it points, s metres along it. */
export function at(s: number, out: Frame): void {
  const f = (((s % LEN) + LEN) % LEN) / LEN * N;
  const i = Math.floor(f) % N;
  const j = (i + 1) % N;
  const k = f - Math.floor(f);
  out.pos.lerpVectors(P[i]!, P[j]!, k);
  out.fwd.lerpVectors(T[i]!, T[j]!, k).normalize();
  out.right.lerpVectors(R[i]!, R[j]!, k).normalize();
  out.up.crossVectors(out.right, out.fwd);
}

// Height of the road and its distance from the origin, by bearing.
const BINS = 720;
const roadR = new Float32Array(BINS);
const roadH = new Float32Array(BINS);
for (let i = 0; i < N; i++) {
  const p = P[i]!;
  const b = Math.floor(((Math.atan2(p.z, p.x) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * BINS) % BINS;
  roadR[b] = Math.hypot(p.x, p.z);
  roadH[b] = p.y;
}
for (let pass = 0; pass < 2; pass++) {
  for (let b = 0; b < BINS; b++) {
    if (roadR[b] === 0) {
      roadR[b] = roadR[(b + BINS - 1) % BINS]!;
      roadH[b] = roadH[(b + BINS - 1) % BINS]!;
    }
  }
}
function bin(x: number, z: number): number {
  return Math.floor(((Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * BINS) % BINS;
}
/** Height of the land at a place: the height of the road on that bearing, flattening out towards the middle. */
function land(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const k = Math.max(0, Math.min(1, (r - 20) / 70));
  return roadH[bin(x, z)]! * k * k * (3 - 2 * k) - 0.35;
}
function offRoad(x: number, z: number): number {
  return Math.abs(Math.hypot(x, z) - roadR[bin(x, z)]!);
}

function canvas(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  paint(cv.getContext('2d')!);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** A strip along the road between two sideways offsets, each with its own height above the road. */
function ribbon(x0: number, y0: number, x1: number, y1: number, vScale: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const p = P[i % N]!;
    const r = R[i % N]!;
    pos.push(p.x + r.x * x0, p.y + y0, p.z + r.z * x0, p.x + r.x * x1, p.y + y1, p.z + r.z * x1);
    const v = ((i / N) * LEN) / vScale;
    uv.push(0, v, 1, v);
    if (i < N) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// A small random number generator with a seed, so the trees stand in the same places every time.
let seed = 14;
function rnd(): number {
  seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
  return (seed >>> 0) / 4294967296;
}

export function build(scene: THREE.Scene): void {
  // Asphalt with packed snow, three dashed lines and two solid ones.
  const road = canvas(256, 256, (c) => {
    c.fillStyle = '#4a5060';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = `rgb(255 255 255 / ${0.03 + rnd() * 0.08})`;
      c.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 3, 1 + rnd() * 5);
    }
    c.fillStyle = '#f4f6fa';
    c.fillRect(4, 0, 6, 256);
    c.fillRect(246, 0, 6, 256);
    for (let l = 1; l < LANES; l++) c.fillRect((256 * l) / LANES - 2.5, 0, 5, 120);
  });
  scene.add(new THREE.Mesh(ribbon(-HALF - 0.4, 0, HALF + 0.4, 0, 9), new THREE.MeshLambertMaterial({ map: road })));

  const kerb = canvas(32, 64, (c) => {
    c.fillStyle = '#e03a3a';
    c.fillRect(0, 0, 32, 32);
    c.fillStyle = '#f7f7f7';
    c.fillRect(0, 32, 32, 32);
  });
  const kerbMat = new THREE.MeshLambertMaterial({ map: kerb });
  scene.add(new THREE.Mesh(ribbon(-HALF - 1.8, 0.12, -HALF - 0.4, 0.02, 4), kerbMat));
  scene.add(new THREE.Mesh(ribbon(HALF + 0.4, 0.02, HALF + 1.8, 0.12, 4), kerbMat));
  // Ploughed snow on both sides.
  const snow = new THREE.MeshLambertMaterial({ color: '#f4f8ff' });
  scene.add(new THREE.Mesh(ribbon(-HALF - 6, 1.5, -HALF - 1.8, 0.1, 9), snow));
  scene.add(new THREE.Mesh(ribbon(HALF + 1.8, 0.1, HALF + 6, 1.5, 9), snow));
  scene.add(new THREE.Mesh(ribbon(-HALF - 14, -1.6, -HALF - 6, 1.5, 9), snow));
  scene.add(new THREE.Mesh(ribbon(HALF + 6, 1.5, HALF + 14, -1.6, 9), snow));

  // The land.
  const ground = new THREE.PlaneGeometry(2400, 2400, 150, 150);
  ground.rotateX(-Math.PI / 2);
  const gp = ground.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < gp.count; i++) gp.setY(i, land(gp.getX(i), gp.getZ(i)) - 0.4);
  ground.computeVertexNormals();
  scene.add(new THREE.Mesh(ground, new THREE.MeshLambertMaterial({ color: '#e9f0fa' })));

  // Spruces with snow on them.
  const COUNT = 520;
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.45, 2, 6), new THREE.MeshLambertMaterial({ color: '#5b3d25' }), COUNT);
  const cone = new THREE.ConeGeometry(2.6, 7, 7);
  cone.translate(0, 5, 0);
  const green = new THREE.InstancedMesh(cone, new THREE.MeshLambertMaterial({ color: '#1f6b46', flatShading: true }), COUNT);
  const cap = new THREE.ConeGeometry(1.5, 3.4, 7);
  cap.translate(0, 7.2, 0);
  const white = new THREE.InstancedMesh(cap, new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), COUNT);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (let i = 0; i < COUNT; ) {
    const a = rnd() * Math.PI * 2;
    const near = rnd() < 0.7;
    const r = near ? roadR[Math.floor((a / (Math.PI * 2)) * BINS) % BINS]! + (rnd() < 0.5 ? -1 : 1) * (24 + rnd() * 60) : 40 + rnd() * 520;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (r < 15 || offRoad(x, z) < 23) continue;
    const s = 0.8 + rnd() * 1.1;
    m.compose(new THREE.Vector3(x, land(x, z) + s, z), q.setFromAxisAngle(UP, rnd() * 6), new THREE.Vector3(s, s, s));
    trunk.setMatrixAt(i, m);
    green.setMatrixAt(i, m);
    white.setMatrixAt(i, m);
    i++;
  }
  scene.add(trunk, green, white);

  // Wooden houses with steep roofs.
  const wood = new THREE.MeshLambertMaterial({ color: '#7a4a2a' });
  const roofSnow = new THREE.MeshLambertMaterial({ color: '#f8fbff', flatShading: true });
  const glow = new THREE.MeshBasicMaterial({ color: '#ffd36b' });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    const r = roadR[Math.floor((a / (Math.PI * 2)) * BINS) % BINS]! + (i % 2 === 0 ? 34 : -32);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const house = new THREE.Group();
    const walls = new THREE.Mesh(new THREE.BoxGeometry(9, 4.5, 7), wood);
    walls.position.y = 2.2;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(7.6, 7, 4), roofSnow);
    roof.rotation.y = Math.PI / 4;
    roof.scale.z = 0.82;
    roof.position.y = 8;
    house.add(walls, roof);
    for (const wx of [-2.4, 2.4]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), glow);
      win.position.set(wx, 2.6, 3.52);
      const back = win.clone();
      back.position.z = -3.52;
      back.rotation.y = Math.PI;
      house.add(win, back);
    }
    house.position.set(x, land(x, z) + 0.3, z);
    house.rotation.y = -a + (i % 2 === 0 ? Math.PI / 2 : -Math.PI / 2);
    scene.add(house);
  }

  // Mountains all round, far off.
  const rock = new THREE.MeshLambertMaterial({ color: '#8d9bb8', flatShading: true });
  const peak = new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rnd() * 0.15;
    const r = 760 + rnd() * 260;
    const h = 170 + rnd() * 210;
    const w = 190 + rnd() * 150;
    const mt = new THREE.Mesh(new THREE.ConeGeometry(w, h, 6), rock);
    mt.position.set(Math.cos(a) * r, h / 2 - 12, Math.sin(a) * r);
    mt.rotation.y = rnd() * 3;
    const top = new THREE.Mesh(new THREE.ConeGeometry(w * 0.42, h * 0.42, 6), peak);
    top.position.set(mt.position.x, h * 0.79 - 11, mt.position.z);
    top.rotation.y = mt.rotation.y;
    scene.add(mt, top);
  }

  // The line, and the arch over it.
  const fr = frame();
  at(0, fr);
  const check = canvas(64, 16, (c) => {
    for (let y = 0; y < 2; y++) for (let x = 0; x < 8; x++) {
      c.fillStyle = (x + y) % 2 === 0 ? '#111' : '#fff';
      c.fillRect(x * 8, y * 8, 8, 8);
    }
  });
  check.repeat.set(3, 1);
  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, 2.4), new THREE.MeshBasicMaterial({ map: check }));
  const arch = new THREE.Group();
  stripe.rotation.x = -Math.PI / 2;
  stripe.position.y = 0.03;
  arch.add(stripe);
  const post = new THREE.MeshLambertMaterial({ color: '#c8102e' });
  for (const side of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 9, 0.9), post);
    p.position.set(side * (HALF + 2.4), 4.5, 0);
    arch.add(p);
  }
  const banner = canvas(512, 64, (c) => {
    c.fillStyle = '#c8102e';
    c.fillRect(0, 0, 512, 64);
    c.fillStyle = '#fff';
    c.font = '800 44px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('START  ·  META', 256, 34);
  });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 + 5.7, 2.2, 0.5), [post, post, post, post, new THREE.MeshBasicMaterial({ map: banner }), new THREE.MeshBasicMaterial({ map: banner })]);
  sign.position.y = 8.4;
  arch.add(sign);
  arch.position.copy(fr.pos);
  arch.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(fr.right, fr.up, fr.fwd.clone().negate()));
  scene.add(arch);
}
