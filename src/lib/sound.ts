type Cue = 'copy' | 'save' | 'fav' | 'delete' | 'error';

type Settings = {
  muted: boolean;
  tick: boolean;
};

const STORAGE_KEY = 'prompt-library:sound';
const VOLUME = 0.3;

function readSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Settings>;
      return { muted: parsed.muted === true, tick: parsed.tick === true };
    }
  } catch {
    // 读取失败时用默认值
  }
  return { muted: false, tick: false };
}

let settings = readSettings();
let ctx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
  }
  if (ctx.state === 'suspended') {
    void ctx.resume();
  }
  return ctx;
}

function blip(
  ac: AudioContext,
  start: number,
  freq: number,
  duration: number,
  peak: number,
  type: OscillatorType = 'sine'
) {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/** 播放操作音效。浏览器要求用户先交互过一次才能发声。 */
export function play(cue: Cue) {
  if (settings.muted) return;
  const ac = getContext();
  if (!ac) return;
  const t = ac.currentTime + 0.01;

  switch (cue) {
    case 'copy':
      blip(ac, t, 880, 0.07, VOLUME);
      blip(ac, t + 0.07, 1320, 0.09, VOLUME);
      break;
    case 'save':
      blip(ac, t, 660, 0.18, VOLUME * 0.8);
      blip(ac, t + 0.02, 990, 0.22, VOLUME * 0.5);
      break;
    case 'fav':
      blip(ac, t, 1200, 0.05, VOLUME * 0.6);
      break;
    case 'delete':
      blip(ac, t, 180, 0.16, VOLUME, 'triangle');
      blip(ac, t + 0.01, 90, 0.18, VOLUME * 0.8, 'triangle');
      break;
    case 'error':
      blip(ac, t, 220, 0.09, VOLUME * 0.7, 'square');
      blip(ac, t + 0.12, 200, 0.11, VOLUME * 0.7, 'square');
      break;
  }
}

/** 筛选、翻页这类轻操作，默认关闭，可在设置里打开 */
export function tick() {
  if (settings.muted || !settings.tick) return;
  const ac = getContext();
  if (!ac) return;
  blip(ac, ac.currentTime + 0.01, 600, 0.03, VOLUME * 0.35);
}

export function getSoundSettings(): Settings {
  return settings;
}

export function updateSoundSettings(next: Partial<Settings>) {
  settings = { ...settings, ...next };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // 隐私模式下写入失败时仅本次会话生效
  }
}

/** 首次用户交互时调用，解锁移动端音频 */
export function unlockAudio() {
  getContext();
}
