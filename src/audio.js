// Natural Vietnamese HoaiMyNeural (vi-VN-HoaiMyNeural) MP3 voice clips + Web Audio 3D arcade SFX

const VOICE_FILES = {
  intro: './audio/intro.mp3',
  start: './audio/start.mp3',
  wave2: './audio/wave2.mp3',
  wave3: './audio/wave3.mp3',
  boss: './audio/boss.mp3',
  wave5: './audio/wave5.mp3',
  wave6: './audio/wave6.mp3',
  wave_endless: './audio/wave_endless.mp3',
  wave_clear: './audio/wave_clear.mp3',
  rage_full: './audio/rage_full.mp3',
  smash: './audio/smash.mp3',
  clap: './audio/clap.mp3',
  airslam: './audio/airslam.mp3',
  combo: './audio/combo.mp3',
  pickup_food: './audio/pickup_food.mp3',
  pickup_gamma: './audio/pickup_gamma.mp3',
  pickup_cash: './audio/pickup_cash.mp3',
  low_hp: './audio/low_hp.mp3',
  pause: './audio/pause.mp3',
  resume: './audio/resume.mp3',
  victory: './audio/victory.mp3',
  gameover: './audio/gameover.mp3',
  sound_on: './audio/sound_on.mp3',
  guide_me_kieu: './audio/guide_me_kieu.mp3',
  coop_host: './audio/coop_host.mp3',
  coop_joined: './audio/coop_joined.mp3',
  pick_hulk: './audio/pick_hulk.mp3',
  pick_superman: './audio/pick_superman.mp3',
  laser: './audio/laser.mp3',
  ally_down: './audio/ally_down.mp3',
  ally_revived: './audio/ally_revived.mp3',
  coop_error: './audio/coop_error.mp3',
};

let audioCtx = null;
let soundEnabled = true;
let activeVoiceAudio = null;
let lastVoiceTime = 0;
const voiceCache = new Map();

export function isSoundEnabled() {
  return soundEnabled;
}

export function toggleSound() {
  soundEnabled = !soundEnabled;
  if (!soundEnabled && activeVoiceAudio) {
    try {
      activeVoiceAudio.pause();
      activeVoiceAudio.currentTime = 0;
    } catch {
      // ignore
    }
  }
  return soundEnabled;
}

export function unlockAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  // Preload HoaiMyNeural voice elements cleanly on first gesture
  if (voiceCache.size === 0) {
    for (const [key, src] of Object.entries(VOICE_FILES)) {
      const el = new Audio(src);
      el.preload = 'auto';
      el.playsInline = true;
      voiceCache.set(key, el);
    }
  }
  return audioCtx;
}

let activeEndedHandler = null;

export function playVoice(key, force = false, onEnded = null) {
  if (!soundEnabled) {
    if (typeof onEnded === 'function') setTimeout(onEnded, 0);
    return;
  }
  const src = VOICE_FILES[key];
  if (!src) {
    if (typeof onEnded === 'function') setTimeout(onEnded, 0);
    return;
  }
  const now = performance.now();
  if (!force && now - lastVoiceTime < 2200) return;

  unlockAudio();
  lastVoiceTime = now;

  if (activeVoiceAudio) {
    try {
      if (activeEndedHandler) {
        activeVoiceAudio.removeEventListener('ended', activeEndedHandler);
        activeEndedHandler = null;
      }
      activeVoiceAudio.pause();
      activeVoiceAudio.currentTime = 0;
    } catch {
      // ignore
    }
  }

  let audio = voiceCache.get(key);
  if (!audio) {
    audio = new Audio(src);
    audio.playsInline = true;
    voiceCache.set(key, audio);
  }
  activeVoiceAudio = audio;
  audio.volume = 0.95;

  if (typeof onEnded === 'function') {
    const handler = () => {
      audio.removeEventListener('ended', handler);
      if (activeEndedHandler === handler) activeEndedHandler = null;
      onEnded();
    };
    activeEndedHandler = handler;
    audio.addEventListener('ended', handler, { once: true });
  }

  try {
    audio.currentTime = 0;
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        if (typeof onEnded === 'function') setTimeout(onEnded, 0);
      });
    }
  } catch {
    if (typeof onEnded === 'function') setTimeout(onEnded, 0);
  }
}

export function vibrate(ms = 18) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(ms);
    } catch {
      // ignore
    }
  }
}

function playTone(freqStart, freqEnd, duration, type = 'sawtooth', gainVal = 0.14, delay = 0) {
  if (!soundEnabled) return;
  const ac = unlockAudio();
  if (!ac) return;
  const now = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainVal, now + Math.min(0.015, duration * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playNoise(duration = 0.12, gainVal = 0.16, filterFreq = 900, delay = 0) {
  if (!soundEnabled) return;
  const ac = unlockAudio();
  if (!ac) return;
  const now = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * duration));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
  }
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(filterFreq, now);
  const gain = ac.createGain();
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  src.start(now);
  src.stop(now + duration + 0.02);
}

export const SFX = {
  swing() {
    playTone(250, 105, 0.08, 'triangle', 0.09);
  },
  hit() {
    playTone(155, 45, 0.11, 'square', 0.14);
    playNoise(0.09, 0.15, 1200);
    vibrate(14);
  },
  heavyHit() {
    playTone(125, 30, 0.22, 'sawtooth', 0.2);
    playNoise(0.18, 0.22, 750);
    vibrate(28);
  },
  thunderclap() {
    playTone(220, 36, 0.3, 'sawtooth', 0.22);
    playNoise(0.26, 0.28, 1800);
    vibrate(32);
  },
  smashUlt() {
    playTone(160, 24, 0.58, 'sawtooth', 0.26);
    playTone(88, 22, 0.62, 'square', 0.18);
    playNoise(0.46, 0.32, 920);
    vibrate([40, 30, 60]);
  },
  jump() {
    playTone(145, 320, 0.13, 'sine', 0.1);
  },
  hurt() {
    playTone(185, 70, 0.14, 'sawtooth', 0.13);
    vibrate(22);
  },
  block() {
    playTone(460, 230, 0.09, 'triangle', 0.13);
    vibrate(12);
  },
  ko() {
    playTone(290, 60, 0.24, 'square', 0.13);
  },
  pickup() {
    playTone(540, 880, 0.12, 'sine', 0.13, 0);
    playTone(760, 1180, 0.13, 'sine', 0.12, 0.08);
  },
  bomb() {
    playTone(110, 28, 0.32, 'sawtooth', 0.22);
    playNoise(0.28, 0.26, 650);
    vibrate(35);
  },
  wave() {
    playTone(330, 440, 0.14, 'triangle', 0.12, 0);
    playTone(440, 660, 0.22, 'triangle', 0.13, 0.12);
  },
};
