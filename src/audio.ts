/**
 * Sonido generado en el navegador (WebAudio): sin archivos, sin autoplay (el contexto se crea con el primer
 * gesto del usuario) y con interruptores de efectos y de música guardados.
 */
const STORE = 'traffic.sound.v1';

interface Prefs {
  fx: boolean;
  music: boolean;
}

let prefs: Prefs = { fx: true, music: true };
try {
  const raw = localStorage.getItem(STORE);
  if (raw) prefs = { ...prefs, ...(JSON.parse(raw) as Partial<Prefs>) };
} catch {
  /* sin almacenamiento: valores por defecto */
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicTimer: number | undefined;
let chord = 0;

const save = () => {
  try {
    localStorage.setItem(STORE, JSON.stringify(prefs));
  } catch {
    /* sin almacenamiento */
  }
};

function tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, attack = 0.005) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

const CHORDS = [
  [220, 277.2, 329.6],
  [196, 246.9, 293.7],
  [174.6, 220, 261.6],
  [196, 246.9, 329.6],
];

function playChord() {
  if (!ctx || !prefs.music) return;
  const notes = CHORDS[chord++ % CHORDS.length];
  notes.forEach((f, i) => tone(f, 7, 'sine', 0.018, i * 0.05, 1.8));
}

function startMusic() {
  if (musicTimer !== undefined || !ctx || !prefs.music) return;
  playChord();
  musicTimer = window.setInterval(playChord, 6000);
}

function stopMusic() {
  if (musicTimer !== undefined) window.clearInterval(musicTimer);
  musicTimer = undefined;
}

export const sound = {
  /** Se llama con el primer gesto del usuario: crea el contexto de audio y arranca la música si está activa. */
  unlock(): void {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 1;
      master.connect(ctx.destination);
    }
    void ctx.resume();
    startMusic();
  },
  get fx() {
    return prefs.fx;
  },
  get music() {
    return prefs.music;
  },
  setFx(on: boolean): void {
    prefs.fx = on;
    save();
  },
  setMusic(on: boolean): void {
    prefs.music = on;
    save();
    if (on) startMusic();
    else stopMusic();
  },
  /** Cambio de luz del semáforo. */
  tick(): void {
    if (prefs.fx) tone(880, 0.05, 'triangle', 0.035);
  },
  /** Evento de riesgo: bocinazo corto. */
  horn(): void {
    if (!prefs.fx) return;
    tone(392, 0.28, 'sawtooth', 0.03);
    tone(494, 0.28, 'sawtooth', 0.03);
  },
  /** Fin de corrida: arpegio ascendente según las estrellas (nada si fueron 0). */
  stars(n: number): void {
    if (!prefs.fx) return;
    if (n === 0) {
      tone(220, 0.35, 'sine', 0.05);
      return;
    }
    [523.3, 659.3, 784, 1046.5].slice(0, n + 1).forEach((f, i) => tone(f, 0.4, 'sine', 0.05, i * 0.12));
  },
  /** Sirena de ambulancia (dos tonos alternados). */
  siren(): void {
    if (!prefs.fx) return;
    tone(740, 0.4, 'sine', 0.03);
    tone(988, 0.4, 'sine', 0.03, 0.4);
  },
};
