// An engine, a few bleeps and thumps. Kept quiet, because the microphone is listening.
let ac: AudioContext | null = null;
let out: GainNode | null = null;
let engine: OscillatorNode | null = null;
let noise: AudioBuffer | null = null;
let on = false;

export function wake(): void {
  if (ac !== null) {
    if (ac.state === 'suspended') void ac.resume();
    return;
  }
  const c = new AudioContext();
  ac = c;
  out = c.createGain();
  out.gain.value = on ? 0.5 : 0;
  out.connect(c.destination);
  noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  engine = c.createOscillator();
  engine.type = 'sawtooth';
  engine.frequency.value = 60;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 420;
  const g = c.createGain();
  g.gain.value = 0.07;
  engine.connect(lp).connect(g).connect(out);
  engine.start();
}

export function setOn(v: boolean): void {
  on = v;
  if (ac !== null && out !== null) out.gain.setTargetAtTime(v ? 0.5 : 0, ac.currentTime, 0.03);
}

/** Engine note for a speed between 0 and about 1.5 of the top speed. */
export function rev(k: number): void {
  if (ac !== null && engine !== null) engine.frequency.setTargetAtTime(55 + k * 110, ac.currentTime, 0.08);
}

function tone(type: OscillatorType, from: number, to: number, peak: number, len: number): void {
  if (ac === null || out === null) return;
  const t = ac.currentTime;
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  const e = ac.createGain();
  e.gain.setValueAtTime(0.0001, t);
  e.gain.exponentialRampToValueAtTime(peak, t + 0.01);
  e.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(e).connect(out);
  o.start(t);
  o.stop(t + len + 0.02);
}

function burst(freq: number, peak: number, len: number): void {
  if (ac === null || out === null) return;
  const t = ac.currentTime;
  const s = ac.createBufferSource();
  s.buffer = noise;
  const f = ac.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq;
  const e = ac.createGain();
  e.gain.setValueAtTime(peak, t);
  e.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(e).connect(out);
  s.start(t, Math.random() * 0.5);
  s.stop(t + len + 0.02);
}

export function play(what: string): void {
  if (what === 'fire') tone('triangle', 520, 240, 0.2, 0.14);
  else if (what === 'hit' || what === 'ouch' || what === 'splat') burst(1400, 0.35, 0.18);
  else if (what === 'crash' || what === 'smash') burst(600, 0.4, 0.3);
  else if (what === 'boost') tone('sawtooth', 160, 640, 0.12, 0.5);
  else if (what === 'beep') tone('square', 440, 440, 0.12, 0.14);
  else if (what === 'go') tone('square', 880, 880, 0.14, 0.4);
  else if (what === 'finish') {
    tone('square', 660, 660, 0.12, 0.15);
    setTimeout(() => tone('square', 990, 990, 0.12, 0.4), 160);
  }
}
