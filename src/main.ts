import './style.css';
import * as THREE from 'three';
import * as track from './track';
import { RACERS, buildKart, buildPierog, buildSnowman, type Kart } from './kart';
import { LAPS, V, begin, cars, command, events, race, shots, things, update } from './race';
import { listen, parse, supported, type Cmd, type Ear, type Lang, type State } from './voice';
import * as sound from './sound';

function el<T extends HTMLElement>(sel: string): T {
  const e = document.querySelector<T>(sel);
  if (e === null) throw new Error(`Missing ${sel} in index.html`);
  return e;
}

const cv = el<HTMLCanvasElement>('#view');
const panel = el<HTMLElement>('#panel');
const goBtn = el<HTMLButtonElement>('#go');
const noteEl = el<HTMLElement>('#note');
const hud = el<HTMLElement>('#hud');
const placeEl = el<HTMLElement>('#place');
const lapEl = el<HTMLElement>('#lap');
const countEl = el<HTMLElement>('#count');
const resultEl = el<HTMLElement>('#result');
const micEl = el<HTMLElement>('#mic');
const youEl = el<HTMLElement>('#you');
const herEl = el<HTMLElement>('#her');
const soundBtn = el<HTMLButtonElement>('#sound');
const langBtns = [...document.querySelectorAll<HTMLButtonElement>('#lang button')];

// The world.
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#dce9f8', 140, 760);
const camera = new THREE.PerspectiveCamera(62, 1, 0.5, 2200);
scene.add(new THREE.HemisphereLight('#dff0ff', '#9fb4d6', 1.9));
const sunLight = new THREE.DirectionalLight('#fff1d0', 2.2);
sunLight.position.set(-300, 420, 180);
scene.add(sunLight);
track.build(scene);

const karts: Kart[] = RACERS.map((r) => {
  const k = buildKart(r);
  scene.add(k.root);
  return k;
});

// What stands on the road.
const fr = track.frame();
const basis = new THREE.Matrix4();
const back = new THREE.Vector3();
function place(o: THREE.Object3D, s: number, x: number, y: number): void {
  track.at(s, fr);
  o.position.copy(fr.pos).addScaledVector(fr.right, x).addScaledVector(fr.up, y);
  o.quaternion.setFromRotationMatrix(basis.makeBasis(fr.right, fr.up, back.copy(fr.fwd).negate()));
}
const arrows = (() => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ff7a1a';
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#fff36b';
  g.lineWidth = 9;
  for (const y of [18, 50]) {
    g.beginPath();
    g.moveTo(8, y + 12);
    g.lineTo(32, y - 12);
    g.lineTo(56, y + 12);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 2);
  return t;
})();
const padGeo = new THREE.PlaneGeometry(track.LANE_W * 0.86, 7);
padGeo.rotateX(-Math.PI / 2);
const padMat = new THREE.MeshBasicMaterial({ map: arrows });
const props = things.map((th) => {
  const o = th.kind === 'snowman' ? buildSnowman() : new THREE.Mesh(padGeo, padMat);
  place(o, th.kind === 'pad' ? th.s + 3.5 : th.s, track.laneX(th.lane), th.kind === 'pad' ? 0.06 : 0);
  scene.add(o);
  return o;
});

const pierogi = Array.from({ length: 10 }, () => {
  const p = buildPierog();
  p.visible = false;
  scene.add(p);
  return p;
});

// Bits of snow that fly when something is hit.
const bitGeo = new THREE.SphereGeometry(0.28, 6, 5);
const bitMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
const bits = Array.from({ length: 48 }, () => {
  const m = new THREE.Mesh(bitGeo, bitMat);
  m.visible = false;
  scene.add(m);
  return { m, v: new THREE.Vector3(), life: 0 };
});
function puff(s: number, x: number, n: number, col = '#ffffff'): void {
  track.at(s, fr);
  let made = 0;
  for (const b of bits) {
    if (b.life > 0 || made >= n) continue;
    made++;
    b.life = 0.7 + Math.random() * 0.4;
    b.m.visible = true;
    b.m.position.copy(fr.pos).addScaledVector(fr.right, x).addScaledVector(fr.up, 1 + Math.random() * 2);
    b.v.set((Math.random() - 0.5) * 14, 5 + Math.random() * 9, (Math.random() - 0.5) * 14).addScaledVector(fr.fwd, 12);
    (b.m.material as THREE.MeshLambertMaterial) = col === '#ffffff' ? bitMat : new THREE.MeshLambertMaterial({ color: col });
  }
}

// Falling snow, in a box that goes along with the camera.
const FLAKES = 1400;
const flakes = new Float32Array(FLAKES * 3);
for (let i = 0; i < flakes.length; i++) flakes[i] = Math.random();
const snowGeo = new THREE.BufferGeometry();
snowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FLAKES * 3), 3));
const flake = document.createElement('canvas');
flake.width = flake.height = 32;
const fg = flake.getContext('2d')!;
fg.fillStyle = '#fff';
fg.beginPath();
fg.arc(16, 16, 14, 0, 7);
fg.fill();
const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(flake), color: '#ffffff', size: 0.3, transparent: true, opacity: 0.9, depthWrite: false, alphaTest: 0.3 }));
snow.frustumCulled = false;
scene.add(snow);

function resize(): void {
  renderer.setSize(innerWidth, innerHeight, false);
  cv.style.width = `${innerWidth}px`;
  cv.style.height = `${innerHeight}px`;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
resize();
addEventListener('resize', resize);

// Words.
let lang: Lang = 'en';
const SHOUT: Record<Lang, Record<Cmd, string>> = {
  en: { left: 'LEFT!', right: 'RIGHT!', fire: 'FIRE!' },
  pl: { left: 'W LEWO!', right: 'W PRAWO!', fire: 'OGNIA!' },
};
const NOTE: Record<Lang, string> = {
  en: 'Say LEFT, RIGHT or FIRE. The browser will ask for the microphone.',
  pl: 'Say LEWO, PRAWO or OGNIA. The browser will ask for the microphone.',
};
const LINES: Record<string, string[]> = {
  steer: ['Dobrze, dobrze.', 'I see it.', 'Nie krzycz.', 'Yes, yes.', 'Already going.'],
  edgeleft: ['There is no more left.', 'That is a snowbank, dear.'],
  edgeright: ['There is no more right.', 'That is a snowbank, dear.'],
  fire: ['Smacznego!', 'Fresh pierogi!', 'Eat something!'],
  notyet: ['Still folding.', 'One at a time.'],
  hit: ['He looked hungry.', 'Second helping?'],
  crash: ['Ojej!', 'Who put that there?', 'You said nothing!'],
  boost: ['Jezus Maria!', 'Hold on!'],
  ouch: ['Who throws food?', 'Ojej!'],
  incoming: ['Behind us!'],
  pass: ['Do widzenia!', 'Excuse us.'],
  passed: ['Let him go. He is in a hurry.'],
  go: ['Seat belt.'],
};
const ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'];
const pick = (a: string[]): string => a[Math.floor(Math.random() * a.length)]!;

let herUntil = 0;
let youUntil = 0;
function her(text: string, ms = 1900): void {
  herEl.textContent = text;
  herUntil = performance.now() + ms;
}
function shout(c: Cmd): void {
  youEl.textContent = SHOUT[lang][c];
  youUntil = performance.now() + 900;
}

/** Every command comes through here, whoever gave it. */
function order(c: Cmd): void {
  shout(c);
  command(c);
}

let ear: Ear | null = null;
let heard = '';
let micState: State = supported ? 'off' : 'none';
function showMic(): void {
  const label = micState === 'listening' ? 'listening' : micState === 'denied' ? 'microphone blocked: arrow keys and space work' : micState === 'none' ? 'no speech recognition here: arrow keys and space work' : '';
  micEl.textContent = micState === 'listening' && heard !== '' ? `heard: ${heard}` : label;
  micEl.dataset.state = micState;
}

goBtn.addEventListener('click', () => {
  panel.hidden = true;
  hud.hidden = false;
  if (supported && ear === null) {
    ear = listen(lang, order, (t) => {
      heard = t.split(/\s+/).slice(-6).join(' ');
      showMic();
    }, (s) => {
      micState = s;
      showMic();
      // The lights wait until the microphone question is answered.
      if (s !== 'off') begin();
    });
  } else begin();
  showMic();
});

for (const b of langBtns) {
  b.addEventListener('click', () => {
    lang = b.dataset.lang === 'pl' ? 'pl' : 'en';
    for (const o of langBtns) o.setAttribute('aria-pressed', o === b ? 'true' : 'false');
    if (supported) noteEl.textContent = NOTE[lang];
    ear?.setLang(lang);
  });
}
noteEl.textContent = supported ? NOTE.en : 'This browser has no speech recognition. Arrow keys and space work instead. Chrome listens.';

// A browser plays nothing before a click, so the sound starts off.
let soundOn = false;
soundBtn.addEventListener('click', () => {
  soundOn = !soundOn;
  soundBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
  soundBtn.textContent = soundOn ? 'sound on' : 'sound off';
  sound.setOn(soundOn);
  if (soundOn) sound.wake();
});

// Keys, for browsers that cannot listen.
addEventListener('keydown', (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.target instanceof HTMLButtonElement) return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') order('left');
  else if (e.code === 'ArrowRight' || e.code === 'KeyD') order('right');
  else if (e.code === 'Space') order('fire');
  else return;
  e.preventDefault();
});

function happenings(): void {
  for (const ev of events) {
    const mine = ev.car === 0;
    if (ev.what === 'crash' || ev.what === 'smash') puff(ev.s, ev.x, 12);
    if (ev.what === 'hit' || ev.what === 'ouch' || ev.what === 'splat') puff(ev.s, ev.x, 7, '#f6e3b4');
    if (mine || ev.what === 'hit' || ev.what === 'smash') sound.play(ev.what);
    if (ev.what === 'hit') her(pick(LINES.hit!));
    else if (ev.what === 'lap' && mine) her(`Lap ${Math.floor(ev.s / track.LEN) + 1}.`);
    else if (ev.what === 'finish' && mine) {
      const me = cars[0]!;
      her(me.done === 1 ? 'First! Now we eat.' : `${ORD[me.done]}. With a quieter passenger...`, 5000);
      const order = [...cars].sort((a, b) => (a.done || 99) - (b.done || 99) || b.s - a.s);
      resultEl.replaceChildren(...order.map((c) => {
        const li = document.createElement('li');
        li.textContent = RACERS[c.i]!.name;
        if (c.i === 0) li.className = 'me';
        return li;
      }));
      resultEl.hidden = false;
    } else if (mine && LINES[ev.what] !== undefined) {
      // She does not answer every time she is told to turn.
      if (ev.what !== 'steer' || Math.random() < 0.3) her(pick(LINES[ev.what]!));
    }
  }
  events.length = 0;
}

const v3 = new THREE.Vector3();
const look = new THREE.Vector3();
const want = new THREE.Vector3();
let shownCount = '';
let shownPlace = '';
let wasPhase = race.phase;
let then = performance.now();

function frame(now: number): void {
  const dt = Math.min(0.05, (now - then) / 1000);
  then = now;
  const t = now / 1000;
  update(dt);
  happenings();
  const me = cars[0]!;

  cars.forEach((c, i) => {
    const k = karts[i]!;
    place(k.root, c.s, c.x, 0);
    k.body.rotation.y = -c.vx * 0.045 + (c.spin > 0 ? (c.spin / 1.4) * Math.PI * 4 : 0);
    k.body.rotation.z = -c.vx * 0.012;
    k.body.position.y = Math.sin(t * 31 + i) * 0.025 * (c.v / V);
    for (const w of k.wheels) w.rotation.x -= (c.v * dt) / 0.44;
    k.flame.visible = c.boost > 0;
    k.flame.scale.setScalar(0.8 + Math.random() * 0.5);
  });

  things.forEach((th, i) => {
    const o = props[i]!;
    if (th.kind === 'snowman') {
      const k = th.gone > 0 ? 0 : 1;
      o.scale.setScalar(o.scale.x + (k - o.scale.x) * Math.min(1, dt * 10));
      o.visible = o.scale.x > 0.02;
    }
  });
  arrows.offset.y = -t * 1.6;

  pierogi.forEach((p, i) => {
    const sh = shots[i];
    p.visible = sh !== undefined;
    if (sh === undefined) return;
    place(p, sh.s, sh.x, 1.1 + Math.sin((1.7 - sh.life) * 1.8) * 0.8);
    p.rotateY(t * 14);
  });

  for (const b of bits) {
    if (b.life <= 0) continue;
    b.life -= dt;
    b.v.y -= 26 * dt;
    b.m.position.addScaledVector(b.v, dt);
    b.m.visible = b.life > 0;
  }

  // The camera: round the grid before the start, behind the kart after.
  track.at(me.s, fr);
  if (race.phase === 'idle') {
    const a = t * 0.25;
    want.copy(fr.pos).addScaledVector(fr.right, me.x + Math.sin(a) * 13).addScaledVector(fr.fwd, 8 - Math.cos(a) * 13).addScaledVector(fr.up, 5);
    look.copy(fr.pos).addScaledVector(fr.right, me.x * 0.5).addScaledVector(fr.fwd, 8).addScaledVector(fr.up, 1.2);
  } else {
    want.copy(fr.pos).addScaledVector(fr.right, me.x * 0.8).addScaledVector(fr.fwd, -9).addScaledVector(fr.up, 4.6);
    look.copy(fr.pos).addScaledVector(fr.right, me.x * 0.9).addScaledVector(fr.fwd, 9).addScaledVector(fr.up, 1.6);
  }
  camera.position.lerp(want, wasPhase !== race.phase && race.phase === 'count' ? 0.05 : 1 - Math.exp(-dt * 7));
  camera.lookAt(look);
  const fov = (innerWidth > innerHeight ? 62 : 80) + (me.boost > 0 ? 9 : 0);
  if (Math.abs(camera.fov - fov) > 0.1) {
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 5);
    camera.updateProjectionMatrix();
  }
  wasPhase = race.phase;

  const sp = snowGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < FLAKES; i++) {
    const x = ((flakes[i * 3]! * 90 + t * 1.5 - camera.position.x) % 90 + 90) % 90 - 45;
    const y = ((flakes[i * 3 + 1]! * 40 - t * 5 - camera.position.y) % 40 + 40) % 40 - 14;
    const z = ((flakes[i * 3 + 2]! * 90 - camera.position.z) % 90 + 90) % 90 - 45;
    sp.setXYZ(i, camera.position.x + x, camera.position.y + y, camera.position.z + z);
  }
  sp.needsUpdate = true;

  renderer.render(scene, camera);

  // Words on top.
  const count = race.phase === 'count' ? (race.t < 3 ? String(3 - Math.floor(race.t)) : 'GO!') : race.phase === 'race' && race.t < 0.8 ? 'GO!' : '';
  if (count !== shownCount) {
    shownCount = count;
    countEl.textContent = count;
    countEl.hidden = count === '';
    if (count !== '') sound.play(count === 'GO!' ? 'go' : 'beep');
    if (count === '3') resultEl.hidden = true;
  }
  const lap = Math.min(LAPS, Math.max(1, Math.floor(me.s / track.LEN) + 1));
  const text = `${me.done > 0 ? me.done : race.rank}|${lap}`;
  if (text !== shownPlace) {
    shownPlace = text;
    placeEl.textContent = ORD[me.done > 0 ? me.done : race.rank]!;
    lapEl.textContent = `lap ${lap}/${LAPS}`;
  }
  v3.copy(karts[0]!.root.position).addScaledVector(fr.up, 3.4).project(camera);
  const sx = (v3.x * 0.5 + 0.5) * innerWidth;
  const sy = (-v3.y * 0.5 + 0.5) * innerHeight;
  herEl.hidden = now > herUntil;
  youEl.hidden = now > youUntil;
  herEl.style.transform = `translate(${sx - 16}px, ${sy}px) translate(-100%, -100%)`;
  youEl.style.transform = `translate(${sx + 16}px, ${sy + 6}px) translate(0, -100%)`;
  sound.rev(me.v / V);
  requestAnimationFrame(frame);
}
camera.position.set(0, 50, 0);
requestAnimationFrame(frame);

// For tests: give orders without a microphone, and run the clock.
Object.assign(window, {
  __race: {
    hear(text: string, l: Lang = lang): Cmd[] {
      const cmds = parse(text, l);
      for (const c of cmds) order(c);
      return cmds;
    },
    cars, things, shots, update,
    cmd(c: Cmd): void {
      command(c);
    },
    run(seconds: number): void {
      for (let i = 0; i < seconds * 60; i++) update(1 / 60);
      events.length = 0;
    },
    state(): object {
      const me = cars[0]!;
      return {
        phase: race.phase, t: +race.t.toFixed(1), rank: race.rank, lap: Math.floor(me.s / track.LEN) + 1, s: Math.round(me.s), lane: me.lane,
        v: Math.round(me.v), done: cars.map((c) => c.done), all: cars.map((c) => Math.round(c.s)), len: Math.round(track.LEN),
        things: things.length, shots: shots.length, mic: micState, her: herEl.hidden ? '' : herEl.textContent, you: youEl.hidden ? '' : youEl.textContent,
      };
    },
  },
});
