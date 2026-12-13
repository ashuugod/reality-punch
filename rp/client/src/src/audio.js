// Original synthesized audio (WebAudio) - no asset files, no licensing issues.
let ctx, master, vol = .7, cr;
const C = () => ctx || (ctx = new (window.AudioContext || window.webkitAudioContext)(), master = ctx.createGain(), master.gain.value = vol, master.connect(ctx.destination), ctx);
export const unlock = () => C().resume();
export const setVolume = v => { vol = v; if (master) master.gain.value = v; };
function noise(dur, f, type = 'lowpass', g = .5, loop = false) { const c = C(), b = c.createBuffer(1, c.sampleRate*dur, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random()*2-1) * (loop ? 1 : 1 - i/d.length);
  const s = c.createBufferSource(); s.buffer = b; s.loop = loop; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; const gn = c.createGain(); gn.gain.value = g;
  s.connect(fl); fl.connect(gn); gn.connect(master); s.start(); return s; }
function tone(f0, f1, dur, g = .4, type = 'sine') { const c = C(), o = c.createOscillator(), gn = c.createGain(), t = c.currentTime; o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); gn.gain.setValueAtTime(g, t); gn.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(gn); gn.connect(master); o.start(); o.stop(t + dur); }
const seq = (fs, step, dur, type) => fs.forEach((f, i) => setTimeout(() => tone(f, f, dur, .3, type), i*step));
export const sfx = {
  whoosh: () => noise(.18, 1800, 'bandpass', .25), hit: () => { noise(.15, 700, 'lowpass', .9); tone(140, 50, .18, .8); },
  block: () => { noise(.08, 3000, 'highpass', .4); tone(300, 150, .08, .3, 'square'); },
  bell: (n = 1) => { for (let i = 0; i < n; i++) setTimeout(() => { tone(880, 870, 1.2, .35, 'triangle'); tone(1320, 1300, 1, .2); }, i*350); },
  ko: () => { tone(200, 40, 1.2, .9, 'sawtooth'); noise(.6, 300, 'lowpass', .9); },
  win: () => seq([523, 659, 784, 1047], 150, .4, 'triangle'), lose: () => seq([392, 330, 262], 250, .5, 'sawtooth'),
  crowd: on => { if (on && !cr) cr = noise(2, 500, 'lowpass', .07, true); if (!on && cr) { cr.stop(); cr = null; } } };
