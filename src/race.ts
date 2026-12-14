// The race, in numbers: how far along the road everybody is, and in which lane.
import { LANES, LEN, laneX } from './track';
import type { Cmd } from './voice';

export const LAPS = 3;
/** Top speed in metres a second. */
export const V = 46;
const SPIN = 1.4;

export interface Car {
  i: number;
  ai: boolean;
  /** Metres from the line, laps included. */
  s: number;
  lane: number;
  x: number;
  vx: number;
  v: number;
  base: number;
  skill: number;
  spin: number;
  boost: number;
  cool: number;
  think: number;
  /** A hazard this driver has failed to notice. */
  blind: Thing | null;
  /** Place at the finish, 0 while racing. */
  done: number;
}

export interface Thing {
  kind: 'snowman' | 'pad';
  s: number;
  lane: number;
  /** Seconds until a flattened snowman is rebuilt. */
  gone: number;
}

export interface Shot {
  s: number;
  x: number;
  v: number;
  life: number;
  owner: number;
  warned: boolean;
}

export const cars: Car[] = [];
export const things: Thing[] = [];
export const shots: Shot[] = [];
export const race = { phase: 'idle' as 'idle' | 'count' | 'race' | 'done', t: 0, finished: 0, rank: 6 };
/** What happened, for the picture and the sound: drained by the page every frame. */
export const events: { what: string; car: number; s: number; x: number }[] = [];

let seed = 2026;
function fixed(): number {
  seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
  return (seed >>> 0) / 4294967296;
}
const rnd = Math.random;

// What stands on the road: the same every race, so it can be learned.
for (let s = 110; s < LEN - 50; s += 60 + fixed() * 22) {
  const r = fixed();
  const lane = Math.floor(fixed() * LANES);
  const add = (kind: Thing['kind'], l: number): void => {
    things.push({ kind, s, lane: ((l % LANES) + LANES) % LANES, gone: 0 });
  };
  if (r < 0.28) add('snowman', lane);
  else if (r < 0.5) {
    add('snowman', lane);
    add('snowman', lane + 1);
  } else if (r < 0.62) {
    add('snowman', lane);
    add('snowman', lane + 1);
    add('snowman', lane + 2);
  } else if (r < 0.85) add('pad', lane);
  else {
    add('pad', lane);
    add('snowman', lane + 2);
  }
}

const BASE = [1, 1, 0.985, 0.97, 0.955, 0.94];
const SKILL = [1, 0.92, 0.88, 0.84, 0.8, 0.75];

export function reset(): void {
  cars.length = 0;
  shots.length = 0;
  race.finished = 0;
  race.rank = 6;
  for (const th of things) th.gone = 0;
  for (let i = 0; i < 6; i++) {
    // Babcia starts at the back.
    const slot = i === 0 ? 5 : i - 1;
    const lane = 1 + (slot % 2);
    cars.push({
      i, ai: i !== 0, s: -8 - Math.floor(slot / 2) * 7, lane, x: laneX(lane), vx: 0, v: 0, base: BASE[i]!, skill: SKILL[i]!,
      spin: 0, boost: 0, cool: i === 0 ? 0 : 1 + rnd() * 3, think: rnd() * 0.2, blind: null, done: 0,
    });
  }
}

function say(what: string, c: Car): void {
  events.push({ what, car: c.i, s: c.s, x: c.x });
}

function wrap(d: number): number {
  return ((((d + LEN / 2) % LEN) + LEN) % LEN) - LEN / 2;
}

function fire(c: Car): boolean {
  if (c.cool > 0 || c.spin > 0) return false;
  c.cool = c.ai ? 4 + rnd() * 3 : 1.1;
  shots.push({ s: c.s + 2.5, x: laneX(c.lane), v: c.v + 52, life: 1.7, owner: c.i, warned: false });
  say('fire', c);
  return true;
}

/** A word from the back seat. */
export function command(cmd: Cmd): void {
  const me = cars[0];
  if (me === undefined || race.phase !== 'race' || me.done > 0) return;
  if (cmd === 'fire') {
    if (!fire(me)) say('notyet', me);
  } else {
    const to = me.lane + (cmd === 'left' ? -1 : 1);
    if (to < 0 || to >= LANES) say(cmd === 'left' ? 'edgeleft' : 'edgeright', me);
    else {
      me.lane = to;
      say('steer', me);
    }
  }
}

/** How far ahead of a car the next trouble in a lane is. */
function trouble(c: Car, lane: number): number {
  let best = Infinity;
  for (const th of things) {
    if (th.kind !== 'snowman' || th.lane !== lane || th.gone > 0 || th === c.blind) continue;
    const d = wrap(th.s - c.s);
    if (d > 0 && d < best) best = d;
  }
  for (const o of cars) {
    if (o === c || o.lane !== lane) continue;
    const d = o.s - c.s;
    if (d > -5 && d < 16 && (d < 5 || o.v < c.v - 2) && d < best) best = Math.max(0, d);
  }
  return best;
}

function padAhead(c: Car, lane: number): number {
  let best = Infinity;
  for (const th of things) {
    if (th.kind !== 'pad' || th.lane !== lane) continue;
    const d = wrap(th.s - c.s);
    if (d > 8 && d < best) best = d;
  }
  return best;
}

function think(c: Car): void {
  const here = trouble(c, c.lane);
  if (here < 42) {
    // Seen in time, or not.
    const th = things.find((t) => t.kind === 'snowman' && t.lane === c.lane && t.gone <= 0 && Math.abs(wrap(t.s - c.s) - here) < 0.5);
    if (th !== undefined && rnd() > c.skill) {
      c.blind = th;
      return;
    }
    let to = -1;
    let score = -1;
    for (const l of [c.lane - 1, c.lane + 1]) {
      if (l < 0 || l >= LANES) continue;
      const t = trouble(c, l);
      if (t < 46) continue;
      const sc = (padAhead(c, l) < 60 ? 2 : 1) + rnd() * 0.5;
      if (sc > score) {
        score = sc;
        to = l;
      }
    }
    if (to >= 0) c.lane = to;
  } else if (rnd() < 0.2) {
    for (const l of [c.lane - 1, c.lane + 1]) {
      if (l >= 0 && l < LANES && padAhead(c, l) < 55 && trouble(c, l) > 70) {
        c.lane = l;
        break;
      }
    }
  }
  // Somebody straight ahead: a pieróg for them. Babcia gets fewer.
  if (c.cool <= 0 && c.spin <= 0) {
    for (const o of cars) {
      const d = o.s - c.s;
      if (o !== c && o.lane === c.lane && d > 10 && d < 55 && o.done === 0 && rnd() < (o.ai ? 0.3 : 0.1)) {
        fire(c);
        break;
      }
    }
  }
}

export function update(dt: number): void {
  race.t += dt;
  if (race.phase === 'count' && race.t >= 3.6) {
    race.phase = 'race';
    race.t = 0;
    events.push({ what: 'go', car: 0, s: 0, x: 0 });
  }
  if (race.phase === 'done' && race.t >= 11) {
    reset();
    race.phase = 'count';
    race.t = 0;
  }
  if (race.phase !== 'race' && race.phase !== 'done') return;
  const me = cars[0]!;

  for (const th of things) if (th.gone > 0) th.gone -= dt;

  for (const c of cars) {
    if (c.ai) {
      c.think -= dt;
      if (c.think <= 0) {
        c.think = 0.2;
        think(c);
      }
    }
    c.cool -= dt;
    // The others wait for Babcia a little when ahead, and hurry when behind.
    const band = c.ai ? Math.max(0.96, Math.min(1.08, 1 - (c.s - me.s) / 600)) : 1;
    let top = V * c.base * band * (c.boost > 0 ? 1.45 : 1);
    if (c.done > 0) top *= 0.55;
    if (c.spin > 0) top = V * 0.25;
    c.v += (top - c.v) * Math.min(1, dt * (c.spin > 0 ? 5 : top < c.v ? 1.2 : 1.7));
    // Nobody drives through anybody.
    for (const o of cars) {
      const d = o.s - c.s;
      if (o !== c && d > 0 && d < 3.8 && Math.abs(o.x - c.x) < 1.9 && c.v > o.v) c.v = o.v;
    }
    const was = c.s;
    c.s += c.v * dt;
    const nx = c.x + (laneX(c.lane) - c.x) * Math.min(1, dt * 6.5);
    c.vx = (nx - c.x) / Math.max(dt, 0.001);
    c.x = nx;
    c.spin = Math.max(0, c.spin - dt);
    c.boost = Math.max(0, c.boost - dt);

    for (const th of things) {
      const d = wrap(th.s - c.s);
      if (Math.abs(c.x - laneX(th.lane)) > 1.75) continue;
      if (th.kind === 'snowman' && th.gone <= 0 && Math.abs(d) < 2.2) {
        th.gone = 14;
        c.spin = SPIN;
        c.boost = 0;
        if (c.blind === th) c.blind = null;
        say('crash', c);
      } else if (th.kind === 'pad' && d < 0 && d > -7 && c.boost < 1.2 && c.spin <= 0) {
        c.boost = 1.7;
        say('boost', c);
      }
    }
    if (race.phase === 'race' && c.done === 0) {
      if (Math.floor(c.s / LEN) > Math.floor(was / LEN) && was >= 0 && c.s < LAPS * LEN) say('lap', c);
      if (c.s >= LAPS * LEN) {
        c.done = ++race.finished;
        say('finish', c);
        if (c === me) {
          race.phase = 'done';
          race.t = 0;
        }
      }
    }
  }

  for (let k = shots.length - 1; k >= 0; k--) {
    const sh = shots[k]!;
    sh.s += sh.v * dt;
    sh.life -= dt;
    let spent = sh.life <= 0;
    for (const c of cars) {
      if (spent || c.i === sh.owner) continue;
      const d = c.s - sh.s;
      if (Math.abs(d) < 2.4 && Math.abs(c.x - sh.x) < 1.6) {
        c.spin = SPIN;
        c.boost = 0;
        spent = true;
        say(sh.owner === 0 ? 'hit' : c.i === 0 ? 'ouch' : 'splat', c);
      } else if (!sh.warned && c.i === 0 && d > 0 && d < 45 && Math.abs(c.x - sh.x) < 1.7) {
        sh.warned = true;
        say('incoming', c);
      }
    }
    for (const th of things) {
      if (spent || th.kind !== 'snowman' || th.gone > 0) continue;
      if (Math.abs(wrap(th.s - sh.s)) < 2.2 && Math.abs(laneX(th.lane) - sh.x) < 1.6) {
        th.gone = 14;
        spent = true;
        events.push({ what: 'smash', car: sh.owner, s: th.s, x: laneX(th.lane) });
      }
    }
    if (spent) shots.splice(k, 1);
  }

  if (race.phase === 'race') {
    let rank = 1;
    for (const c of cars) if (c !== me && c.s > me.s) rank++;
    if (rank !== race.rank && race.t > 1.5) say(rank < race.rank ? 'pass' : 'passed', me);
    race.rank = rank;
  }
}

export function begin(): void {
  if (race.phase !== 'idle') return;
  race.phase = 'count';
  race.t = 0;
}

reset();
