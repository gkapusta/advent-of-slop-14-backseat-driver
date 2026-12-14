// Karts and the people in them, all from boxes, balls and cones. The front of a kart points down -Z.
import * as THREE from 'three';

function mat(color: string): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({ color, flatShading: true });
}
function box(w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  return b;
}
function ball(r: number, m: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): THREE.Mesh {
  const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m);
  b.position.set(x, y, z);
  b.scale.set(sx, sy, sz);
  return b;
}
function cone(r: number, h: number, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const b = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), m);
  b.position.set(x, y, z);
  return b;
}

const DARK = mat('#22252d');
const SKIN = mat('#f2c7a5');
const INK = mat('#15171f');
const WHITE = mat('#ffffff');

export interface Racer {
  id: string;
  name: string;
  paint: string;
  trim: string;
}

export const RACERS: Racer[] = [
  { id: 'babcia', name: 'Babcia', paint: '#d6223c', trim: '#fff4d6' },
  { id: 'miner', name: 'Górnik', paint: '#2a2c36', trim: '#e8b923' },
  { id: 'sun', name: 'Słońce', paint: '#ffb703', trim: '#fff1a8' },
  { id: 'beaver', name: 'Bóbr', paint: '#2f9e5b', trim: '#d9f2c4' },
  { id: 'pelican', name: 'Pelikan', paint: '#2f7df6', trim: '#ffffff' },
  { id: 'cat', name: 'Kot', paint: '#8a4fd8', trim: '#ffd9f3' },
];

function head(id: string, g: THREE.Group, y: number, z: number): void {
  if (id === 'babcia') {
    g.add(ball(0.46, SKIN, 0, y, z));
    // Headscarf over the top and back, with dots.
    const scarf = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), mat('#c8102e'));
    scarf.position.set(0, y + 0.02, z + 0.05);
    scarf.rotation.x = 0.5;
    g.add(scarf);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      g.add(ball(0.05, WHITE, Math.cos(a) * 0.34, y + 0.36, z + 0.2 + Math.sin(a) * 0.3));
    }
    for (const x of [-0.17, 0.17]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 6, 14), mat('#6b4a2b'));
      rim.position.set(x, y + 0.02, z - 0.42);
      g.add(rim);
    }
  } else if (id === 'you') {
    g.add(ball(0.36, SKIN, 0, y, z));
    const hat = new THREE.Mesh(new THREE.SphereGeometry(0.39, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mat('#ffd23f'));
    hat.position.set(0, y + 0.04, z);
    g.add(hat, ball(0.13, mat('#ffffff'), 0, y + 0.46, z));
    // A megaphone, pointed at the driver.
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.7, 10, 1, true), mat('#ff7a1a'));
    horn.rotation.x = -Math.PI / 2;
    horn.position.set(0.22, y - 0.08, z - 0.62);
    g.add(horn);
  } else if (id === 'miner') {
    g.add(ball(0.46, SKIN, 0, y, z));
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.5, 12), INK);
    hat.position.set(0, y + 0.55, z);
    g.add(hat, box(0.5, 0.1, 0.12, mat('#2a2018'), 0, y - 0.12, z - 0.44));
    for (const dx of [-0.12, 0, 0.12]) g.add(cone(0.1, 0.7, mat('#d1122f'), dx, y + 1.1, z));
  } else if (id === 'sun') {
    const gold = new THREE.MeshBasicMaterial({ color: '#ffd23f' });
    g.add(ball(0.5, gold, 0, y + 0.05, z));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const ray = cone(0.13, 0.42, new THREE.MeshBasicMaterial({ color: '#ffb703' }), Math.cos(a) * 0.72, y + 0.05 + Math.sin(a) * 0.72, z);
      ray.rotation.z = a - Math.PI / 2;
      g.add(ray);
    }
    g.add(box(0.72, 0.16, 0.1, INK, 0, y + 0.12, z - 0.46));
  } else if (id === 'beaver') {
    const fur = mat('#8a5a36');
    g.add(ball(0.48, fur, 0, y, z), ball(0.14, fur, -0.36, y + 0.4, z), ball(0.14, fur, 0.36, y + 0.4, z));
    g.add(ball(0.22, mat('#c69a6d'), 0, y - 0.1, z - 0.38), ball(0.08, INK, 0, y - 0.02, z - 0.58));
    g.add(box(0.2, 0.2, 0.05, WHITE, 0, y - 0.28, z - 0.5));
    g.add(ball(0.09, INK, -0.18, y + 0.14, z - 0.4), ball(0.09, INK, 0.18, y + 0.14, z - 0.4));
  } else if (id === 'pelican') {
    g.add(ball(0.42, WHITE, 0, y, z));
    const beak = box(0.26, 0.2, 1.0, mat('#ff9d1e'), 0, y - 0.08, z - 0.8);
    g.add(beak, ball(0.2, mat('#ffb84a'), 0, y - 0.24, z - 0.7, 0.8, 1, 1.9));
    g.add(ball(0.07, INK, -0.2, y + 0.14, z - 0.34), ball(0.07, INK, 0.2, y + 0.14, z - 0.34));
  } else {
    const fur = mat('#f08a24');
    g.add(ball(0.46, fur, 0, y, z), cone(0.17, 0.34, fur, -0.26, y + 0.5, z), cone(0.17, 0.34, fur, 0.26, y + 0.5, z));
    g.add(ball(0.16, WHITE, 0, y - 0.12, z - 0.38), ball(0.05, mat('#ff7aa8'), 0, y - 0.06, z - 0.52));
    g.add(ball(0.08, mat('#2f9e5b'), -0.18, y + 0.1, z - 0.4), ball(0.08, mat('#2f9e5b'), 0.18, y + 0.1, z - 0.4));
  }
}

const BODY: Record<string, string> = { babcia: '#6d5aa8', miner: '#16161a', sun: '#ff9d1e', beaver: '#8a5a36', pelican: '#f4f4f4', cat: '#f08a24', you: '#1f8f8a' };

export interface Kart {
  root: THREE.Group;
  /** Everything that leans and spins. */
  body: THREE.Group;
  wheels: THREE.Mesh[];
  flame: THREE.Mesh;
}

export function buildKart(r: Racer): Kart {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const paint = mat(r.paint);
  const trim = mat(r.trim);
  const long = r.id === 'babcia' ? 0.55 : 0;
  body.add(box(1.5, 0.34, 2.7 + long, paint, 0, 0.5, long / 2));
  body.add(box(1.1, 0.26, 0.9, paint, 0, 0.44, -1.7));
  body.add(box(1.7, 0.14, 0.34, trim, 0, 0.36, -2.15));
  body.add(box(0.4, 0.3, 1.5, trim, -0.95, 0.5, 0.1), box(0.4, 0.3, 1.5, trim, 0.95, 0.5, 0.1));
  body.add(box(1.5, 0.5, 0.5, DARK, 0, 0.85, 1.25 + long));
  body.add(box(1.9, 0.1, 0.5, trim, 0, 1.4, 1.45 + long), box(0.1, 0.5, 0.1, DARK, -0.6, 1.15, 1.45 + long), box(0.1, 0.5, 0.1, DARK, 0.6, 1.15, 1.45 + long));
  body.add(box(0.9, 0.7, 0.14, DARK, 0, 1.0, 0.5));
  // Number plate colour stripe down the nose.
  body.add(box(0.36, 0.05, 2.2, trim, 0, 0.69, -0.9));
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 6, 12), DARK);
  wheel.position.set(0, 1.05, -0.62);
  wheel.rotation.x = -0.5;
  body.add(wheel);
  // The driver.
  body.add(ball(0.45, mat(BODY[r.id]!), 0, 1.0, 0.08, 1, 1.15, 0.9));
  head(r.id, body, 1.78, 0.05);
  if (r.id === 'babcia') {
    // And you, in the back.
    body.add(box(0.8, 0.6, 0.12, DARK, 0, 0.95, 1.3));
    body.add(ball(0.36, mat(BODY.you!), 0, 0.95, 0.98, 1, 1.1, 0.9));
    head('you', body, 1.58, 0.95);
  }
  if (r.id === 'beaver') body.add(ball(0.4, mat('#4a3323'), 0, 0.9, 1.9, 1, 0.25, 1.6));
  if (r.id === 'cat') {
    const tail = cone(0.1, 1.1, mat('#f08a24'), 0.4, 1.5, 1.4);
    tail.rotation.x = 0.5;
    body.add(tail);
  }
  const wheels: THREE.Mesh[] = [];
  const tyre = new THREE.CylinderGeometry(0.44, 0.44, 0.42, 14);
  tyre.rotateZ(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(0.2, 0.2, 0.44, 8);
  hub.rotateZ(Math.PI / 2);
  for (const [x, z] of [[-1.0, -1.25], [1.0, -1.25], [-1.0, 1.1 + long], [1.0, 1.1 + long]]) {
    const w = new THREE.Mesh(tyre, DARK);
    w.position.set(x!, 0.44, z!);
    w.add(new THREE.Mesh(hub, trim));
    root.add(w);
    wheels.push(w);
  }
  // Exhaust flame for a boost.
  const flame = cone(0.3, 1.6, new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.9 }), 0, 0.8, 2.2 + long);
  flame.rotation.x = Math.PI / 2;
  flame.visible = false;
  body.add(flame);
  // A soft shadow.
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.7, 16), new THREE.MeshBasicMaterial({ color: '#1c2540', transparent: true, opacity: 0.28, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  shadow.scale.set(1, 1.35, 1);
  root.add(shadow);
  return { root, body, wheels, flame };
}

/** A pieróg, for throwing. */
export function buildPierog(): THREE.Group {
  const g = new THREE.Group();
  const dough = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8, 0, Math.PI), mat('#f6e3b4'));
  dough.scale.set(1, 1, 0.45);
  dough.rotation.z = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.09, 6, 14, Math.PI), mat('#e8c98a'));
  rim.rotation.z = Math.PI;
  rim.position.y = 0;
  g.add(dough, rim);
  g.rotation.x = Math.PI / 2;
  const out = new THREE.Group();
  out.add(g);
  return out;
}

export function buildSnowman(): THREE.Group {
  const g = new THREE.Group();
  const snow = mat('#ffffff');
  g.add(ball(0.95, snow, 0, 0.8, 0), ball(0.68, snow, 0, 2.0, 0), ball(0.48, snow, 0, 2.95, 0));
  const nose = cone(0.1, 0.5, mat('#ff7a1a'), 0, 2.95, -0.6);
  nose.rotation.x = -Math.PI / 2;
  g.add(nose, ball(0.06, INK, -0.17, 3.08, -0.42), ball(0.06, INK, 0.17, 3.08, -0.42));
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.5, 10), INK);
  hat.position.y = 3.6;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.06, 10), INK);
  brim.position.y = 3.36;
  g.add(hat, brim, box(0.9, 0.14, 0.9, mat('#c8102e'), 0, 2.48, 0));
  return g;
}
