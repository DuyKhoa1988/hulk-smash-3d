import * as THREE from 'three';
import { buildArenaScene } from './scene.js';
import {
  createHulkMesh,
  createSupermanMesh,
  createEnemyMesh,
  createPickupMesh,
  createBombMesh,
} from './characters.js';
import { CoopManager } from './coop.js';
import { SFX, playVoice, unlockAudio, toggleSound, isSoundEnabled } from './audio.js';

// Arena bounds in 3D world units
const MIN_X = -15.5;
const MAX_X = 15.5;
const MIN_Z = -3.8;
const MAX_Z = 5.0;

// DOM references
const canvas = document.getElementById('game-canvas');
const fxLayer = document.getElementById('fx-layer');
const flashLayer = document.getElementById('flash-layer');
const hpFill = document.getElementById('hp-fill');
const hpText = document.getElementById('hp-text');
const rageFill = document.getElementById('rage-fill');
const rageText = document.getElementById('rage-text');
const rageLabel = document.getElementById('rage-label');
const waveBadge = document.getElementById('wave-badge');
const enemyCountEl = document.getElementById('enemy-count');
const scoreText = document.getElementById('score-text');
const comboBadge = document.getElementById('combo-badge');
const comboNum = document.getElementById('combo-num');
const waveBanner = document.getElementById('wave-banner');
const bannerTitle = document.getElementById('banner-title');
const bannerSub = document.getElementById('banner-sub');
const bossBar = document.getElementById('boss-bar');
const bossNameEl = document.getElementById('boss-name');
const bossHpText = document.getElementById('boss-hp-text');
const bossHpFill = document.getElementById('boss-hp-fill');

const overlay = document.getElementById('overlay');
const ovBadge = document.getElementById('ov-badge');
const ovTitle = document.getElementById('ov-title');
const ovDesc = document.getElementById('ov-desc');
const ovStats = document.getElementById('ov-stats');
const stScore = document.getElementById('st-score');
const stKills = document.getElementById('st-kills');
const stCombo = document.getElementById('st-combo');
const btnStart = document.getElementById('btn-start');
const btnEndless = document.getElementById('btn-endless');
const btnSound = document.getElementById('btn-sound');
const btnGuide = document.getElementById('btn-guide');
const btnOpenGuide = document.getElementById('btn-open-guide');
const guideModal = document.getElementById('guide-modal');
const btnGuideReplay = document.getElementById('btn-guide-replay');
const btnGuideClose = document.getElementById('btn-guide-close');
const btnTouch = document.getElementById('btn-touch');
const btnPause = document.getElementById('btn-pause');
const btnRestart = document.getElementById('btn-restart');

const heroNameEl = document.getElementById('hero-name');
const allyHud = document.getElementById('ally-hud');
const allyNameEl = document.getElementById('ally-name');
const allyHpText = document.getElementById('ally-hp-text');
const allyHpFill = document.getElementById('ally-hp-fill');
const allyStatusEl = document.getElementById('ally-status');

const pickHulkBtn = document.getElementById('pick-hulk');
const pickSupermanBtn = document.getElementById('pick-superman');
const btnCoopHost = document.getElementById('btn-coop-host');
const btnCoopJoin = document.getElementById('btn-coop-join');
const coopCodeInput = document.getElementById('coop-code-input');
const coopStatusEl = document.getElementById('coop-status');

const touchUI = document.getElementById('touch-ui');
const joystickZone = document.getElementById('joystick-zone');
const joystickKnob = document.getElementById('joystick-knob');
const btnTPunch = document.getElementById('t-punch');
const btnTHeavy = document.getElementById('t-heavy');
const btnTJump = document.getElementById('t-jump');
const btnTBlock = document.getElementById('t-block');
const btnTUlt = document.getElementById('t-ult');

// Initialize 3D Scene
const { scene, camera, renderer, updateEnvironment, craterTex } = buildArenaScene(canvas);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Touch Controls Visibility
const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
let showTouchUI = isTouchDevice;
function syncTouchUI() {
  touchUI.classList.toggle('hidden', !showTouchUI);
}
syncTouchUI();
btnTouch.addEventListener('click', () => {
  unlockAudio();
  showTouchUI = !showTouchUI;
  syncTouchUI();
});

btnSound.addEventListener('click', () => {
  unlockAudio();
  const on = toggleSound();
  btnSound.textContent = on ? '🔊' : '🔇';
  if (on) playVoice('sound_on', true);
});

// Me Kieu Voiced Play Guide (HoaiMyNeural voice)
let wasPlayingBeforeGuide = false;
function openGuide() {
  unlockAudio();
  if (game.state === 'playing') {
    wasPlayingBeforeGuide = true;
    game.state = 'paused';
    btnPause.textContent = '▶️';
  } else {
    wasPlayingBeforeGuide = false;
  }
  guideModal.classList.remove('hidden');
  playVoice('guide_me_kieu', true);
}

function closeGuide() {
  guideModal.classList.add('hidden');
  if (wasPlayingBeforeGuide && game.state === 'paused') {
    wasPlayingBeforeGuide = false;
    game.state = 'playing';
    btnPause.textContent = '⏸️';
    playVoice('resume', true);
  } else if (game.state === 'title') {
    startNewGame(false);
  }
}

btnGuide.addEventListener('click', openGuide);
btnOpenGuide.addEventListener('click', openGuide);
btnGuideReplay.addEventListener('click', () => {
  unlockAudio();
  playVoice('guide_me_kieu', true);
});
btnGuideClose.addEventListener('click', closeGuide);

// ==================== HERO PICKER & 2-PLAYER CO-OP ====================
let selectedHero = 'hulk'; // 'hulk' | 'superman'
const coop = new CoopManager();
let isCoop = false;
let remotePlayer = null;
let netSendTimer = 0;
let worldSendTimer = 0;
let enemySeqId = 1;
let allyDownSpoken = false;
let reviveTimer = 0;

function setCoopStatus(msg, cls = '') {
  if (!coopStatusEl) return;
  coopStatusEl.textContent = msg;
  coopStatusEl.className = `coop-status ${cls}`.trim();
  coopStatusEl.classList.remove('hidden');
}

function updateHeroUI(hero) {
  const isSup = hero === 'superman';
  pickHulkBtn?.classList.toggle('active', !isSup);
  pickSupermanBtn?.classList.toggle('active', isSup);
  heroNameEl.textContent = isSup ? 'SUPERMAN' : 'HULK 3D';
  heroNameEl.style.color = isSup ? '#38bdf8' : '#4ade80';
  const avatarWrap = document.querySelector('.hero-avatar');
  if (avatarWrap) {
    avatarWrap.style.borderColor = isSup ? '#38bdf8' : '#4ade80';
    avatarWrap.style.boxShadow = isSup
      ? '0 0 12px rgba(56, 189, 248, 0.55)'
      : '0 0 12px rgba(34, 197, 94, 0.4)';
  }
  const heavyLbl = btnTHeavy?.querySelector('.pad-lbl');
  if (heavyLbl) heavyLbl.textContent = isSup ? 'TIA NHIỆT' : 'VỖ TAY';
  const kbdHint = document.getElementById('kbd-hint');
  if (kbdHint) {
    kbdHint.innerHTML = isSup
      ? '<span><kbd>WASD</kbd> / Mũi tên: Bay</span><span><kbd>J</kbd>/<kbd>Space</kbd>: Đấm Combo</span><span><kbd>K</kbd>: 🔥 Tia Nhiệt</span><span><kbd>L</kbd>/<kbd>Shift</kbd>: Nhảy</span><span><kbd>I</kbd>: Đỡ</span><span><kbd>U</kbd>: 💥 SUPERMAN SMASH</span>'
      : '<span><kbd>WASD</kbd> / Mũi tên: Đi</span><span><kbd>J</kbd>/<kbd>Space</kbd>: Đấm Combo</span><span><kbd>K</kbd>: Vỗ tay Sấm</span><span><kbd>L</kbd>/<kbd>Shift</kbd>: Nhảy</span><span><kbd>I</kbd>: Đỡ</span><span><kbd>U</kbd>: 💥 HULK SMASH</span>';
  }
}

function selectHero(hero) {
  selectedHero = hero === 'superman' ? 'superman' : 'hulk';
  updateHeroUI(selectedHero);
  playVoice(selectedHero === 'superman' ? 'pick_superman' : 'pick_hulk', true);

  // Live preview swap on title screen!
  if (game.state === 'title' && game.hulk) {
    scene.remove(game.hulk.mesh.root);
    game.hulk = spawnHulk(null, selectedHero);
    game.hulk.x = -2.8;
    game.hulk.z = 0.6;
    game.hulk.rage = 100;
  }
}

pickHulkBtn?.addEventListener('click', () => {
  unlockAudio();
  selectHero('hulk');
});
pickSupermanBtn?.addEventListener('click', () => {
  unlockAudio();
  selectHero('superman');
});

function spawnRemoteHero(heroType) {
  if (remotePlayer?.mesh) scene.remove(remotePlayer.mesh.root);
  const mesh = heroType === 'superman' ? createSupermanMesh() : createHulkMesh();
  mesh.heroType = heroType;
  scene.add(mesh.root);
  remotePlayer = {
    heroType,
    mesh,
    x: -1.5,
    y: 0,
    z: 1.6,
    tx: -1.5,
    ty: 0,
    tz: 1.6,
    facingAngle: Math.PI / 2,
    tfa: Math.PI / 2,
    hp: 220,
    maxHp: 220,
    state: 'idle',
    comboStep: 0,
    downed: false,
    animTime: 0,
    stateTimer: 0.25,
    invuln: 0,
    rage: 0,
    maxRage: 100,
  };
  allyNameEl.textContent = heroType === 'superman' ? 'SUPERMAN' : 'HULK';
  allyHud?.classList.remove('hidden');
}

coop.onReady = (code) => {
  setCoopStatus(`Mã phòng: ${code} — Đang chờ đồng đội...`, '');
  playVoice('coop_host', true);
};

coop.onError = (msg) => {
  setCoopStatus(msg, 'err');
  playVoice('coop_error', true);
};

coop.onClose = () => {
  isCoop = false;
  allyHud?.classList.add('hidden');
  if (remotePlayer?.mesh) {
    scene.remove(remotePlayer.mesh.root);
    remotePlayer = null;
  }
};

coop.onConnected = (role, code) => {
  isCoop = true;
  setCoopStatus(`Đã kết nối phòng ${code}! Xuất phát...`, 'ok');
  if (role === 'guest') {
    coop.send({ t: 'hello', hero: selectedHero });
  }
};

function emitCoopFx(kind, x, y, z, fa, heroType, extra = 0) {
  if (!isCoop || !coop.connected) return;
  coop.send({
    t: 'fx',
    k: kind,
    x: +x.toFixed(2),
    y: +y.toFixed(2),
    z: +z.toFixed(2),
    fa: +fa.toFixed(2),
    ht: heroType,
    ex: extra,
  });
}

function playRemoteFx(d) {
  const fx = Math.sin(d.fa);
  const fz = Math.cos(d.fa);
  const isSup = d.ht === 'superman';
  if (remotePlayer) {
    remotePlayer.tx = d.x;
    remotePlayer.ty = d.y;
    remotePlayer.tz = d.z;
    remotePlayer.tfa = d.fa;
  }

  if (d.k === 'punch') {
    if (remotePlayer) {
      remotePlayer.state = 'punch';
      remotePlayer.comboStep = d.ex || 1;
      remotePlayer.stateTimer = d.ex === 3 ? 0.38 : 0.28;
    }
    SFX.swing();
    spawnParticles(d.x + fx * 1.6, d.y + 1.8, d.z + fz * 1.6, isSup ? '#38bdf8' : '#fde047', 6, 4.5);
  } else if (d.k === 'clap') {
    if (remotePlayer) {
      remotePlayer.state = 'heavy';
      remotePlayer.stateTimer = 0.48;
    }
    SFX.thunderclap();
    const px = d.x + fx * 1.9;
    const pz = d.z + fz * 1.9;
    addShockwave(px, pz, 5.2, '#86efac');
    spawnParticles(px, 1.8, pz, '#bbf7d0', 18, 8);
    addPopup(px, 3.6, pz, 'VỖ TAY SẤM!', '#86efac', 22);
    game.shake = Math.max(game.shake, 0.35);
  } else if (d.k === 'laser') {
    if (remotePlayer) {
      remotePlayer.state = 'heavy';
      remotePlayer.stateTimer = 0.52;
      remotePlayer.laserTimer = 0.52;
    }
    SFX.thunderclap();
    addPopup(d.x + fx * 2.2, 3.8, d.z + fz * 2.2, 'TIA NHIỆT!', '#f87171', 24);
    spawnParticles(d.x + fx * 3.8, 2.3, d.z + fz * 3.8, '#ef4444', 16, 7);
    game.shake = Math.max(game.shake, 0.28);
  } else if (d.k === 'airslam') {
    SFX.heavyHit();
    game.shake = Math.max(game.shake, 0.65);
    addCrater(d.x, d.z, 3.6);
    addShockwave(d.x, d.z, 5.8, isSup ? '#38bdf8' : '#4ade80');
    spawnParticles(d.x, 0.4, d.z, '#94a3b8', 16, 8);
    addPopup(d.x, 3.4, d.z, 'ĐẬP THIÊN THẠCH!', isSup ? '#38bdf8' : '#4ade80', 24);
  } else if (d.k === 'ult_jump') {
    if (remotePlayer) {
      remotePlayer.state = 'ult';
      remotePlayer.stateTimer = 0.85;
    }
    SFX.jump();
    addPopup(d.x, 4.2, d.z, isSup ? 'SUPERMAN SMASH!!!' : 'HULK SMASH!!!', isSup ? '#38bdf8' : '#4ade80', 32);
  } else if (d.k === 'ult_land') {
    SFX.smashUlt();
    game.shake = Math.max(game.shake, 1.0);
    flashScreen(isSup ? '#38bdf8' : '#4ade80', 0.35);
    addCrater(d.x, d.z, 5.4);
    addShockwave(d.x, d.z, 11.5, isSup ? '#38bdf8' : '#4ade80');
    addShockwave(d.x, d.z, 8.2, '#fef08a');
    spawnParticles(d.x, 0.5, d.z, isSup ? '#38bdf8' : '#4ade80', 30, 11);
    spawnParticles(d.x, 0.5, d.z, '#94a3b8', 18, 9);
    addPopup(d.x, 4.0, d.z, 'RẦM!!!', isSup ? '#38bdf8' : '#4ade80', 38);
  }
}

function sendCoopEnd(outcome) {
  if (!isCoop || !coop.connected) return;
  coop.send({
    t: 'end',
    o: outcome,
    sc: game.score,
    kl: game.kills,
    mc: game.maxCombo,
  });
}

coop.onData = (data) => {
  if (!data || !data.t) return;
  if (data.t === 'hello' && coop.role === 'host') {
    const guestHero = data.hero === 'superman' ? 'superman' : 'hulk';
    coop.send({ t: 'start', hostHero: selectedHero, guestHero });
    playVoice('coop_joined', true);
    startCoopMatch(selectedHero, guestHero);
  } else if (data.t === 'start' && coop.role === 'guest') {
    playVoice('coop_joined', true);
    startCoopMatch(data.guestHero, data.hostHero);
  } else if (data.t === 'restart' && coop.role === 'guest') {
    startNewGame(false);
  } else if (data.t === 'endless' && coop.role === 'guest') {
    startNewGame(true);
  } else if (data.t === 'fx') {
    playRemoteFx(data);
  } else if (data.t === 'end') {
    game.score = data.sc ?? game.score;
    game.kills = data.kl ?? game.kills;
    game.maxCombo = data.mc ?? game.maxCombo;
    if (data.o === 'victory' && game.state !== 'victory') {
      game.state = 'victory';
      SFX.wave();
      playVoice('victory', true);
      showOverlay(
        'CHIẾN THẮNG VẺ VANG!',
        'HAI BỐ CON QUÁ ĐỈNH!',
        'Hulk và Superman đã đập tan toàn bộ <strong>6 đợt băng trộm</strong> cùng Song Trùm Bố Già Sắt! Thử sức tiếp ở Chế Độ Vô Tận nhé!',
        true,
        '🔄 CHƠI LẠI TỪ ĐẦU',
        coop.role === 'host'
      );
    } else if (data.o === 'gameover' && game.state !== 'gameover') {
      game.state = 'gameover';
      playVoice('gameover', true);
      showOverlay(
        'THẤT BẠI',
        'CẢ HAI BỐ CON ĐỀU BỊ NGÃ!',
        'Băng trộm quá đông! Bấm chơi lại để Hulk & Superman phục thù nhé!',
        true,
        '👊 CHIẾN ĐẤU LẠI',
        false
      );
    }
  } else if (data.t === 'p' && remotePlayer) {
    remotePlayer.tx = data.x;
    remotePlayer.ty = data.y;
    remotePlayer.tz = data.z;
    remotePlayer.tfa = data.fa;
    // Preserve active local FX stateTimer until it finishes so remote punches/lasers never cut short
    if (!remotePlayer.laserTimer || remotePlayer.laserTimer <= 0) {
      if (data.st !== remotePlayer.state) {
        remotePlayer.state = data.st;
        remotePlayer.stateTimer = data.st === 'punch' ? (data.cs === 3 ? 0.38 : 0.28) : (data.st === 'heavy' ? 0.48 : 0.25);
      }
      remotePlayer.comboStep = data.cs || 0;
    }
    remotePlayer.hp = data.hp;
    remotePlayer.maxHp = data.mhp || 220;
    remotePlayer.downed = Boolean(data.dn);
  } else if (data.t === 'hit' && coop.role === 'host') {
    const target = game.enemies.find((en) => en.netId === data.id);
    if (target) {
      damageEnemy(target, data.d, data.kx, data.kz, data.ky, data.hvy, data.lbl);
    }
  } else if (data.t === 'revive') {
    if (game.hulk && game.hulk.downed) {
      game.hulk.downed = false;
      game.hulk.hp = Math.round(game.hulk.maxHp * 0.65);
      addPopup(game.hulk.x, 3.6, game.hulk.z, 'ĐÃ HỒI SINH!', '#4ade80', 26);
      playVoice('ally_revived', true);
    }
  } else if (data.t === 'w' && coop.role === 'guest') {
    applyWorldSnapshot(data);
  }
};

function startCoopMatch(myHero, partnerHero) {
  selectedHero = myHero;
  updateHeroUI(myHero);
  isCoop = true;
  allyDownSpoken = false;
  reviveTimer = 0;
  startNewGame(false);
  spawnRemoteHero(partnerHero);
}

btnCoopHost?.addEventListener('click', () => {
  unlockAudio();
  coop.createRoom();
});

btnCoopJoin?.addEventListener('click', () => {
  unlockAudio();
  coop.joinRoom(coopCodeInput?.value || '');
});

// On title screen, first tap anywhere greets the child with Ha My's voice
let introSpoken = false;
overlay.addEventListener('pointerdown', (e) => {
  if (
    game.state === 'title' &&
    !introSpoken &&
    e.target !== btnStart && !btnStart.contains(e.target) &&
    e.target !== btnOpenGuide && !btnOpenGuide.contains(e.target) &&
    !e.target.closest?.('.hero-picker') &&
    !e.target.closest?.('.coop-box')
  ) {
    introSpoken = true;
    unlockAudio();
    playVoice('intro', true);
  }
});

// Waves Configuration (6 escalating stages — Waves 5 & 6 feature more & stronger enemies!)
const WAVES = [
  {
    title: 'ĐỢT 1: ĐỘT KÍCH NGÂN HÀNG',
    sub: 'Ngăn chặn lũ trộm vặt vừa phá két sắt!',
    enemies: ['mugger', 'mugger', 'looter', 'mugger'],
    hpScale: 1.0,
    dmgScale: 1.0,
  },
  {
    title: 'ĐỢT 2: BĂNG ĐẢNG HẺM TỐI',
    sub: 'Coi chừng tên trộm ném bom và gã đô con!',
    enemies: ['mugger', 'looter', 'bomber', 'bruiser', 'mugger', 'looter'],
    hpScale: 1.0,
    dmgScale: 1.0,
  },
  {
    title: 'ĐỢT 3: TỨ ĐẠI ĐẠO CHÍCH',
    sub: 'Chúng kéo thêm viện binh hung hãn hơn!',
    enemies: ['bruiser', 'bomber', 'looter', 'mugger', 'bruiser', 'bomber', 'looter', 'mugger'],
    hpScale: 1.08,
    dmgScale: 1.05,
  },
  {
    title: 'ĐỢT 4: TRÙM BỐ GIÀ SẮT',
    sub: 'Hạ gục tên trùm khổng lồ để tiến tiếp!',
    enemies: ['boss', 'mugger', 'looter', 'bomber', 'bruiser'],
    hpScale: 1.12,
    dmgScale: 1.1,
  },
  {
    title: 'ĐỢT 5: ĐẠI ĐỘI BĂNG ĐẢNG THÉP',
    sub: 'Quái cực đông và trâu hơn nhiều — cẩn thận bom!',
    enemies: ['bruiser', 'bomber', 'bruiser', 'looter', 'bomber', 'boss', 'mugger', 'bruiser', 'bomber', 'looter'],
    hpScale: 1.32,
    dmgScale: 1.2,
  },
  {
    title: 'ĐỢT 6: TRẬN CHIẾN CUỐI — SONG TRÙM!',
    sub: '2 Trùm Bố Già Sắt + đội quân tinh nhuệ — đánh hết sức!',
    enemies: ['boss', 'bruiser', 'bomber', 'looter', 'bruiser', 'bomber', 'boss', 'bruiser', 'bomber', 'looter', 'bruiser', 'bomber'],
    hpScale: 1.5,
    dmgScale: 1.3,
  },
];

// Game State
let nextAttackId = 1;
const game = {
  state: 'title', // title, playing, wave_clear, paused, victory, gameover
  endless: false,
  waveIndex: 0,
  score: 0,
  kills: 0,
  combo: 0,
  maxCombo: 0,
  comboTimer: 0,
  comboVoiceSpoken: false,
  rageFullSpoken: false,
  lowHpSpoken: false,
  lastClapVoice: 0,
  hitStop: 0,
  shake: 0,
  time: 0,
  bannerTimer: 0,
  waveClearTimer: 0,
  spawnQueue: [],
  spawnTimer: 0,
  hulk: null,
  enemies: [],
  projectiles: [],
  pickups: [],
  particles: [],
  shockwaves: [],
  craters: [],
  popups: [],
  camX: 0,
};

// Input State
const keys = {};
const joy = { active: false, id: null, dx: 0, dy: 0 };
let touchBlockHeld = false;

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
    if (game.state === 'playing' || game.state === 'wave_clear') e.preventDefault();
  }
  if (!keys[code]) {
    keys[code] = true;
    onKeyPress(code);
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

function onKeyPress(code) {
  unlockAudio();
  if (code === 'KeyP' || code === 'Escape') {
    togglePause();
    return;
  }
  if (game.state !== 'playing') {
    if (code === 'Enter' && (game.state === 'title' || game.state === 'gameover' || game.state === 'victory')) {
      startNewGame(false);
    }
    return;
  }
  if (code === 'KeyJ' || code === 'KeyZ' || code === 'Space') triggerPunch();
  else if (code === 'KeyK' || code === 'KeyX') triggerHeavy();
  else if (code === 'KeyL' || code === 'KeyC' || code === 'ShiftLeft' || code === 'ShiftRight') triggerJump();
  else if (code === 'KeyU' || code === 'KeyE' || code === 'Enter') triggerUlt();
}

// Virtual Analog Joystick Handling
function resetJoystick() {
  joy.active = false;
  joy.id = null;
  joy.dx = 0;
  joy.dy = 0;
  joystickKnob.style.transform = 'translate(0px, 0px)';
}

function updateJoystickFromPoint(clientX, clientY) {
  const rect = joystickZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = 42;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  joy.dx = dist > 7 ? dx / maxR : 0;
  joy.dy = dist > 7 ? dy / maxR : 0;
}

joystickZone.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  unlockAudio();
  joystickZone.setPointerCapture(e.pointerId);
  joy.active = true;
  joy.id = e.pointerId;
  updateJoystickFromPoint(e.clientX, e.clientY);
});

joystickZone.addEventListener('pointermove', (e) => {
  if (!joy.active || e.pointerId !== joy.id) return;
  e.preventDefault();
  updateJoystickFromPoint(e.clientX, e.clientY);
});

joystickZone.addEventListener('pointerup', (e) => {
  if (e.pointerId === joy.id) resetJoystick();
});
joystickZone.addEventListener('pointercancel', resetJoystick);

// Touch Action Buttons
btnTPunch.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  unlockAudio();
  if (game.state === 'playing') triggerPunch();
});
btnTHeavy.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  unlockAudio();
  if (game.state === 'playing') triggerHeavy();
});
btnTJump.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  unlockAudio();
  if (game.state === 'playing') triggerJump();
});
btnTUlt.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  unlockAudio();
  if (game.state === 'playing') triggerUlt();
});
const stopBlock = () => { touchBlockHeld = false; };
btnTBlock.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  unlockAudio();
  touchBlockHeld = true;
});
btnTBlock.addEventListener('pointerup', stopBlock);
btnTBlock.addEventListener('pointerleave', stopBlock);
btnTBlock.addEventListener('pointercancel', stopBlock);

// Helper: Flash screen
function flashScreen(color, opacity = 0.28) {
  flashLayer.style.background = color;
  flashLayer.style.opacity = String(opacity);
  setTimeout(() => {
    flashLayer.style.opacity = '0';
  }, 110);
}

// Helper: 3D-projected Comic Popup
const projVec = new THREE.Vector3();
function addPopup(wx, wy, wz, text, color = '#fde047', size = 24) {
  const el = document.createElement('div');
  el.className = 'popup-text';
  el.textContent = text;
  el.style.color = color;
  el.style.fontSize = `${size}px`;
  fxLayer.appendChild(el);
  game.popups.push({
    el,
    x: wx,
    y: wy,
    z: wz,
    vy: 1.9,
    life: 0.85,
    maxLife: 0.85,
  });
}

// Helper: 3D Particle Burst
const partGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
function spawnParticles(x, y, z, color, count = 10, speed = 6) {
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
    const mesh = new THREE.Mesh(partGeo, mat);
    mesh.position.set(x, y, z);
    const s = 0.6 + Math.random() * 0.9;
    mesh.scale.setScalar(s);
    scene.add(mesh);

    const ang = Math.random() * Math.PI * 2;
    const spd = (0.35 + Math.random() * 0.85) * speed;
    game.particles.push({
      mesh,
      vx: Math.cos(ang) * spd,
      vy: 2.8 + Math.random() * speed * 0.75,
      vz: Math.sin(ang) * spd,
      life: 0.4 + Math.random() * 0.35,
      maxLife: 0.75,
    });
  }
}

// Helper: 3D Expanding Shockwave Ring
function addShockwave(x, z, maxRadius, color = '#4ade80') {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 0.85, 32),
    new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.08, z);
  scene.add(mesh);
  game.shockwaves.push({ mesh, maxRadius, life: 0.42, maxLife: 0.42 });
}

// Helper: Ground Impact Crater Decal
function addCrater(x, z, size = 3.2) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({
      map: craterTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = Math.random() * Math.PI * 2;
  mesh.position.set(x, 0.04, z);
  scene.add(mesh);
  game.craters.push({ mesh, life: 8.5, maxLife: 8.5 });
  if (game.craters.length > 10) {
    const old = game.craters.shift();
    scene.remove(old.mesh);
  }
}

// Clear all dynamic 3D entities from scene
function clearEntities(keepHulk = false) {
  if (!keepHulk && game.hulk) scene.remove(game.hulk.mesh.root);
  for (const e of game.enemies) scene.remove(e.mesh.root);
  for (const p of game.projectiles) {
    scene.remove(p.mesh.group);
    scene.remove(p.mesh.ring);
  }
  for (const pk of game.pickups) scene.remove(pk.mesh.group);
  for (const pt of game.particles) scene.remove(pt.mesh);
  for (const sw of game.shockwaves) scene.remove(sw.mesh);
  for (const cr of game.craters) scene.remove(cr.mesh);
  for (const pop of game.popups) pop.el.remove();

  game.enemies = [];
  game.projectiles = [];
  game.pickups = [];
  game.particles = [];
  game.shockwaves = [];
  game.craters = [];
  game.popups = [];
}

// Create Local Hero Entity (Hulk or Superman)
function spawnHulk(reuseMesh = null, heroType = selectedHero) {
  const canReuse = reuseMesh && reuseMesh.heroType === heroType;
  const mesh = canReuse ? reuseMesh : (heroType === 'superman' ? createSupermanMesh() : createHulkMesh());
  mesh.heroType = heroType;
  if (!canReuse) {
    if (reuseMesh) scene.remove(reuseMesh.root);
    scene.add(mesh.root);
  }
  const h = {
    heroType,
    mesh,
    x: heroType === 'superman' ? -1.5 : -3.5,
    y: 0,
    z: heroType === 'superman' ? 1.8 : 0.6,
    vx: 0,
    vy: 0,
    vz: 0,
    facingAngle: Math.PI / 2,
    hp: heroType === 'superman' ? 210 : 230,
    maxHp: heroType === 'superman' ? 210 : 230,
    rage: 30,
    maxRage: 100,
    speed: heroType === 'superman' ? 8.4 : 7.4,
    state: 'idle', // idle, walk, punch, heavy, airslam, ult, hurt, block
    stateTimer: 0,
    comboStep: 0,
    comboWindow: 0,
    attackId: 0,
    attackActive: false,
    heavyCd: 0,
    invuln: 0,
    animTime: 0,
    ultPhase: 0,
    downed: false,
  };
  mesh.root.position.set(h.x, 0, h.z);
  mesh.bodyPivot.rotation.y = h.facingAngle;
  return h;
}

// Create Robber Entity
function spawnEnemy(type, side, forcedNetId = null) {
  const waveDef = WAVES[game.waveIndex];
  const baseHpScale = waveDef
    ? (waveDef.hpScale || 1)
    : 1.55 + Math.max(0, game.waveIndex - WAVES.length + 1) * 0.18;
  const baseDmgScale = waveDef
    ? (waveDef.dmgScale || 1)
    : 1.32 + Math.max(0, game.waveIndex - WAVES.length + 1) * 0.08;
  const scaleHp = baseHpScale * (isCoop ? 1.25 : 1);
  const specs = {
    mugger: { name: 'Trộm Vặt', hp: 66, speed: 4.0, damage: 11, range: 2.35, score: 130 },
    looter: { name: 'Trộm Túi Tiền', hp: 58, speed: 4.9, damage: 9, range: 2.1, score: 200 },
    bruiser: { name: 'Đầu Gấu Đô Con', hp: 150, speed: 3.1, damage: 20, range: 2.75, score: 280 },
    bomber: { name: 'Trộm Ném Bom', hp: 70, speed: 3.6, damage: 17, range: 8.8, score: 240 },
    boss: { name: 'TRÙM BỐ GIÀ SẮT', hp: 480, speed: 3.5, damage: 24, range: 3.15, score: 1400 },
  };
  const s = specs[type];
  const mesh = createEnemyMesh(type);
  const spawnX = side < 0 ? MIN_X - 2.5 - Math.random() * 2 : MAX_X + 2.5 + Math.random() * 2;
  const spawnZ = MIN_Z + 0.8 + Math.random() * (MAX_Z - MIN_Z - 1.6);
  mesh.root.position.set(spawnX, 0, spawnZ);
  scene.add(mesh.root);

  const maxHp = Math.round(s.hp * scaleHp);
  const scaledDmg = Math.round(s.damage * baseDmgScale);
  return {
    netId: forcedNetId ?? enemySeqId++,
    type,
    name: s.name,
    mesh,
    x: spawnX,
    y: 0,
    z: spawnZ,
    vx: 0,
    vy: 0,
    vz: 0,
    facingAngle: side < 0 ? Math.PI / 2 : -Math.PI / 2,
    hp: maxHp,
    maxHp,
    speed: s.speed,
    damage: scaledDmg,
    range: s.range,
    score: s.score,
    state: 'approach', // approach, windup, attack, charge, hurt, knockdown, dead
    stateTimer: 0,
    aiCooldown: 0.45 + Math.random() * 0.75,
    lastHitAttackId: 0,
    flashTimer: 0,
    animTime: Math.random() * 10,
    preferredZOffset: (Math.random() - 0.5) * 1.4,
    hasHitThisSwing: false,
  };
}

// Overlay helpers
function showOverlay(badge, title, desc, showStats, startText, showEndless = false) {
  ovBadge.textContent = badge;
  ovTitle.textContent = title;
  ovDesc.innerHTML = desc;
  ovStats.classList.toggle('hidden', !showStats);
  if (showStats) {
    stScore.textContent = game.score.toLocaleString('vi-VN');
    stKills.textContent = String(game.kills);
    stCombo.textContent = `${game.maxCombo}x`;
  }
  btnStart.textContent = startText;
  btnEndless.classList.toggle('hidden', !showEndless);
  overlay.classList.remove('hidden');
}

function hideOverlay() {
  overlay.classList.add('hidden');
}

function showBanner(title, sub, duration = 2.6) {
  bannerTitle.textContent = title;
  bannerSub.textContent = sub;
  waveBanner.classList.remove('hidden');
  game.bannerTimer = duration;
}

// Start / Restart Game
function startNewGame(endless = false) {
  unlockAudio();
  const existingMesh = game.hulk ? game.hulk.mesh : null;
  clearEntities(Boolean(existingMesh));
  game.state = 'playing';
  game.endless = endless;
  game.waveIndex = endless ? WAVES.length : 0;
  if (!endless) {
    game.score = 0;
    game.kills = 0;
    game.maxCombo = 0;
  }
  game.combo = 0;
  game.comboTimer = 0;
  game.comboVoiceSpoken = false;
  game.rageFullSpoken = false;
  game.lowHpSpoken = false;
  game.lastClapVoice = 0;
  game.hitStop = 0;
  game.shake = 0;
  allyDownSpoken = false;
  reviveTimer = 0;
  game.hulk = spawnHulk(existingMesh);
  if (isCoop && remotePlayer) {
    remotePlayer.downed = false;
    remotePlayer.hp = remotePlayer.maxHp || 220;
    remotePlayer.state = 'idle';
    remotePlayer.laserTimer = 0;
  }
  game.camX = game.hulk.x * 0.45;
  hideOverlay();
  btnPause.textContent = '⏸️';
  beginWave(game.waveIndex, !endless);
}

function beginWave(idx, speakStart = false) {
  game.waveIndex = idx;
  game.state = 'playing';
  let waveDef;
  if (idx < WAVES.length) {
    waveDef = WAVES[idx];
    game.spawnQueue = [...waveDef.enemies];
  } else {
    const count = 8 + Math.min(8, idx - WAVES.length + 2);
    const pool = ['mugger', 'looter', 'bruiser', 'bomber'];
    const list = [];
    if (idx % 2 === 0) list.push('boss');
    for (let i = list.length; i < count; i++) {
      list.push(pool[Math.floor(Math.random() * pool.length)]);
    }
    waveDef = {
      title: `ĐỢT VÔ TẬN #${idx + 1}`,
      sub: 'Băng trộm kéo tới liên tục — đập hết chúng!',
      enemies: list,
    };
    game.spawnQueue = list;
  }

  game.spawnTimer = 0.25;
  showBanner(waveDef.title, waveDef.sub, 4.8);
  SFX.wave();

  if (speakStart || idx === 0) {
    playVoice('start', true);
  } else if (idx === 1) {
    playVoice('wave2', true);
  } else if (idx === 2) {
    playVoice('wave3', true);
  } else if (idx === 4) {
    playVoice('wave5', true);
  } else if (idx === 5) {
    playVoice('wave6', true);
  } else if (waveDef.enemies.includes('boss')) {
    playVoice('boss', true);
  } else {
    playVoice('wave_endless', true);
  }
}

function togglePause() {
  if (game.state === 'playing') {
    game.state = 'paused';
    btnPause.textContent = '▶️';
    playVoice('pause', true);
    showOverlay(
      'TẠM DỪNG',
      'NGHỈ LẤY SỨC',
      'Nhấn <strong>Tiếp tục</strong> hoặc phím <strong>P</strong> để quay lại trận chiến!',
      true,
      '▶️ TIẾP TỤC',
      false
    );
  } else if (game.state === 'paused') {
    game.state = 'playing';
    btnPause.textContent = '⏸️';
    playVoice('resume', true);
    hideOverlay();
  }
}

btnStart.addEventListener('click', () => {
  if (game.state === 'paused') {
    togglePause();
  } else {
    if (isCoop && coop.role === 'host') coop.send({ t: 'restart' });
    startNewGame(false);
  }
});
btnEndless.addEventListener('click', () => {
  if (isCoop && coop.role === 'host') coop.send({ t: 'endless' });
  startNewGame(true);
});
btnPause.addEventListener('click', togglePause);
btnRestart.addEventListener('click', () => {
  if (isCoop && coop.role === 'host') coop.send({ t: 'restart' });
  startNewGame(false);
});

// Gentle kid-friendly auto-aim toward nearby robber when attacking (great for iPad!)
function autoFaceNearestEnemy(h, maxDist = 5.2) {
  let best = null;
  let bestDist = maxDist;
  for (const e of game.enemies) {
    if (e.state === 'dead') continue;
    const d = Math.hypot(e.x - h.x, e.z - h.z);
    if (d < bestDist) {
      bestDist = d;
      best = e;
    }
  }
  if (best) {
    h.facingAngle = Math.atan2(best.x - h.x, best.z - h.z);
  }
}

// ==================== HULK / SUPERMAN COMBAT ACTIONS ====================
function triggerPunch() {
  const h = game.hulk;
  if (!h || h.downed || h.state === 'hurt' || h.state === 'ult') return;

  // Air Meteor Slam if mid-air!
  if (h.y > 0.65) {
    if (h.state !== 'airslam') {
      h.state = 'airslam';
      h.vy = -24;
      h.attackId = nextAttackId++;
      SFX.swing();
    }
    return;
  }

  if (h.state === 'punch' && h.stateTimer > 0.11) return;
  if (h.state === 'heavy') return;

  autoFaceNearestEnemy(h, 4.8);

  h.comboStep = h.comboWindow > 0 && h.comboStep < 3 ? h.comboStep + 1 : 1;
  h.state = 'punch';
  h.stateTimer = h.comboStep === 3 ? 0.38 : 0.28;
  h.comboWindow = 0.68;
  h.attackId = nextAttackId++;
  h.attackActive = true;

  const forwardX = Math.sin(h.facingAngle);
  const forwardZ = Math.cos(h.facingAngle);
  const lunge = h.comboStep === 3 ? 9.5 : 4.8;
  h.vx = forwardX * lunge;
  h.vz = forwardZ * lunge;
  SFX.swing();
  emitCoopFx('punch', h.x, h.y, h.z, h.facingAngle, h.heroType, h.comboStep);
}

function triggerHeavy() {
  const h = game.hulk;
  if (!h || h.downed || h.state === 'hurt' || h.state === 'ult' || h.state === 'heavy') return;
  if (h.y > 0.65) {
    triggerPunch();
    return;
  }
  if (h.heavyCd > 0) return;

  autoFaceNearestEnemy(h, h.heroType === 'superman' ? 9.5 : 5.8);

  h.state = 'heavy';
  h.stateTimer = 0.48;
  h.heavyCd = h.heroType === 'superman' ? 1.05 : 1.25;
  h.attackId = nextAttackId++;
  h.attackActive = true;
  h.comboStep = 0;

  if (h.heroType === 'superman') {
    SFX.thunderclap();
    emitCoopFx('laser', h.x, h.y, h.z, h.facingAngle, h.heroType);
    if (game.time - game.lastClapVoice > 4.2) {
      game.lastClapVoice = game.time;
      playVoice('laser', false);
    }
    const fx = Math.sin(h.facingAngle);
    const fz = Math.cos(h.facingAngle);
    addPopup(h.x + fx * 2.2, 3.8, h.z + fz * 2.2, 'TIA NHIỆT!', '#f87171', 24);
    spawnParticles(h.x + fx * 3.5, 2.3, h.z + fz * 3.5, '#ef4444', 14, 7);
    game.shake = Math.max(game.shake, 0.35);
    // Laser beam hits all robbers in a straight corridor up to 9.4 units!
    for (const e of game.enemies) {
      if (e.state === 'dead') continue;
      const dx = e.x - h.x;
      const dz = e.z - h.z;
      const along = dx * fx + dz * fz;
      const perp = Math.abs(dx * fz - dz * fx);
      if (along > 0.3 && along < 9.4 && perp < 1.85) {
        damageEnemy(e, 42, fx * 9.5, fz * 9.5, 6.5, true, 'CHÁY!');
      }
    }
    return;
  }

  SFX.thunderclap();
  emitCoopFx('clap', h.x, h.y, h.z, h.facingAngle, h.heroType);
  if (game.time - game.lastClapVoice > 5.5) {
    game.lastClapVoice = game.time;
    playVoice('clap', false);
  }
  const fx = h.x + Math.sin(h.facingAngle) * 1.9;
  const fz = h.z + Math.cos(h.facingAngle) * 1.9;
  addShockwave(fx, fz, 5.2, '#86efac');
  spawnParticles(fx, 1.8, fz, '#bbf7d0', 18, 8);
  addPopup(fx, 3.6, fz, 'VỖ TAY SẤM!', '#86efac', 22);
  game.shake = Math.max(game.shake, 0.45);
}

function triggerJump() {
  const h = game.hulk;
  if (!h || h.downed || h.y > 0.05 || h.state === 'hurt' || h.state === 'ult') return;
  h.vy = h.heroType === 'superman' ? 15.4 : 14.2;
  SFX.jump();
  spawnParticles(h.x, 0.2, h.z, '#94a3b8', 8, 4);
}

function triggerUlt() {
  const h = game.hulk;
  if (!h || h.downed || h.rage < h.maxRage || h.state === 'ult') return;

  h.rage = 0;
  game.rageFullSpoken = false;
  h.state = 'ult';
  h.ultPhase = 0;
  h.stateTimer = 0.85;
  h.vy = 16.5;
  h.invuln = 1.2;
  h.attackId = nextAttackId++;
  const isSup = h.heroType === 'superman';
  flashScreen(isSup ? '#38bdf8' : '#22c55e', 0.32);
  addPopup(h.x, 4.2, h.z, isSup ? 'SUPERMAN SMASH!!!' : 'HULK SMASH!!!', isSup ? '#38bdf8' : '#4ade80', 34);
  SFX.jump();
  playVoice('smash', true);
  emitCoopFx('ult_jump', h.x, h.y, h.z, h.facingAngle, h.heroType);
}

function damageEnemy(enemy, dmg, knockX, knockZ, knockY, isHeavy, label) {
  if (enemy.state === 'dead') return;
  if (isCoop && coop.role === 'guest') {
    enemy.flashTimer = 0.14;
    coop.send({ t: 'hit', id: enemy.netId, d: dmg, kx: knockX, kz: knockZ, ky: knockY, hvy: isHeavy, lbl: label });
    const h = game.hulk;
    const wasFull = h.rage >= h.maxRage;
    h.rage = Math.min(h.maxRage, h.rage + (isHeavy ? 12 : 7.5));
    if (!wasFull && h.rage >= h.maxRage && !game.rageFullSpoken) {
      game.rageFullSpoken = true;
      playVoice('rage_full', true);
    }
    spawnParticles(enemy.x, enemy.y + 1.5, enemy.z, isHeavy ? '#4ade80' : '#fde047', isHeavy ? 10 : 6, isHeavy ? 7 : 4);
    addPopup(enemy.x, enemy.y + 2.9, enemy.z, label || `-${dmg}`, isHeavy ? '#4ade80' : '#fef08a', isHeavy ? 24 : 18);
    if (isHeavy) SFX.heavyHit();
    else SFX.hit();
    return;
  }
  enemy.hp -= dmg;
  enemy.flashTimer = 0.14;
  enemy.vx = knockX;
  enemy.vz = knockZ;
  if (knockY > 0) enemy.vy = knockY;

  game.combo++;
  if (game.combo > game.maxCombo) game.maxCombo = game.combo;
  game.comboTimer = 2.8;
  if (game.combo >= 6 && !game.comboVoiceSpoken) {
    game.comboVoiceSpoken = true;
    playVoice('combo', false);
  }

  const h = game.hulk;
  const wasFull = h.rage >= h.maxRage;
  h.rage = Math.min(h.maxRage, h.rage + (isHeavy ? 12 : 7.5));
  if (!wasFull && h.rage >= h.maxRage && !game.rageFullSpoken) {
    game.rageFullSpoken = true;
    playVoice('rage_full', true);
  }

  game.hitStop = isHeavy ? 0.06 : 0.028;
  game.shake = Math.max(game.shake, isHeavy ? 0.55 : 0.22);

  spawnParticles(enemy.x, enemy.y + 1.5, enemy.z, isHeavy ? '#4ade80' : '#fde047', isHeavy ? 14 : 8, isHeavy ? 8 : 5);
  addPopup(enemy.x, enemy.y + 2.9, enemy.z, label || `-${dmg}`, isHeavy ? '#4ade80' : '#fef08a', isHeavy ? 26 : 19);

  if (enemy.hp <= 0) {
    enemy.hp = 0;
    enemy.state = 'dead';
    enemy.stateTimer = 1.2;
    enemy.vy = Math.max(enemy.vy, 11.0);
    enemy.vx = knockX * 1.3;
    enemy.vz = knockZ * 1.3;
    game.kills++;
    const mult = 1 + Math.min(2.5, Math.floor(game.combo / 4) * 0.25);
    const pts = Math.round(enemy.score * mult);
    game.score += pts;
    addPopup(enemy.x, enemy.y + 3.8, enemy.z, `K.O! +${pts}`, '#fb923c', 25);
    SFX.ko();

    const roll = Math.random();
    if (enemy.type === 'looter' || enemy.type === 'boss' || roll < 0.36) {
      let kind = 'cash';
      if (h.hp < h.maxHp * 0.74 && (roll < 0.58 || enemy.type === 'looter')) kind = 'food';
      else if (roll > 0.68) kind = 'gamma';
      const pMesh = createPickupMesh(kind);
      pMesh.group.position.set(enemy.x, 0, enemy.z);
      scene.add(pMesh.group);
      game.pickups.push({
        mesh: pMesh,
        x: enemy.x,
        y: 0.6,
        z: enemy.z,
        vy: 6.5,
        kind,
        life: 15,
      });
    }
  } else {
    if (knockY >= 8) {
      enemy.state = 'knockdown';
      enemy.stateTimer = 0.82;
    } else {
      if (!(enemy.type === 'boss' && enemy.state === 'windup' && !isHeavy)) {
        enemy.state = 'hurt';
        enemy.stateTimer = isHeavy ? 0.42 : 0.26;
      }
    }
    if (isHeavy) SFX.heavyHit();
    else SFX.hit();
  }
}

function damageHulk(dmg, fromX, fromZ) {
  const h = game.hulk;
  if (!h || h.invuln > 0 || h.state === 'ult') return;

  const dx = h.x - fromX;
  const dz = h.z - fromZ;
  const len = Math.hypot(dx, dz) || 1;

  if (h.state === 'block') {
    const reduced = Math.max(2, Math.round(dmg * 0.25));
    h.hp = Math.max(1, h.hp - reduced);
    const wasFull = h.rage >= h.maxRage;
    h.rage = Math.min(h.maxRage, h.rage + 16);
    if (!wasFull && h.rage >= h.maxRage && !game.rageFullSpoken) {
      game.rageFullSpoken = true;
      playVoice('rage_full', true);
    }
    h.vx = (dx / len) * 5.2;
    h.vz = (dz / len) * 5.2;
    SFX.block();
    spawnParticles(h.x, 1.8, h.z, '#60a5fa', 10, 6);
    addPopup(h.x, 3.6, h.z, `ĐỠ! -${reduced}`, '#93c5fd', 21);
    return;
  }

  h.hp = Math.max(0, h.hp - dmg);
  const wasFull = h.rage >= h.maxRage;
  h.rage = Math.min(h.maxRage, h.rage + 13);
  if (!wasFull && h.rage >= h.maxRage && !game.rageFullSpoken) {
    game.rageFullSpoken = true;
    playVoice('rage_full', true);
  }
  if (h.hp > 0 && h.hp / h.maxHp < 0.35 && !game.lowHpSpoken) {
    game.lowHpSpoken = true;
    playVoice('low_hp', true);
  }
  h.invuln = 0.58;
  h.state = 'hurt';
  h.stateTimer = 0.25;
  h.vx = (dx / len) * 7.2;
  h.vz = (dz / len) * 7.2;
  game.combo = 0;
  game.comboVoiceSpoken = false;
  game.shake = Math.max(game.shake, 0.4);
  flashScreen('#ef4444', 0.24);
  SFX.hurt();
  spawnParticles(h.x, 1.9, h.z, '#ef4444', 10, 6);
  addPopup(h.x, 3.6, h.z, `-${dmg}`, '#f87171', 23);

  if (h.hp <= 0) {
    if (isCoop && remotePlayer && !remotePlayer.downed) {
      h.downed = true;
      h.hp = 0;
      h.state = 'hurt';
      addPopup(h.x, 3.8, h.z, 'BỊ NGÃ! ĐỢI ĐỒNG ĐỘI CỨU!', '#fb923c', 22);
      playVoice('ally_down', true);
    } else {
      h.downed = true;
      game.state = 'gameover';
      if (isCoop) sendCoopEnd('gameover');
      playVoice('gameover', true);
      showOverlay(
        'THẤT BẠI',
        isCoop ? 'CẢ HAI BỐ CON ĐỀU BỊ NGÃ!' : `${h.heroType === 'superman' ? 'SUPERMAN' : 'HULK'} BỊ HẠ GỤC!`,
        isCoop
          ? 'Băng trộm quá đông! Bấm chơi lại để Hulk & Superman phục thù nhé!'
          : 'Băng trộm quá đông! Hãy dùng <strong>Gồng cơ Đỡ (I)</strong> để tích Nộ thật nhanh và tung tuyệt chiêu <strong>SMASH (U)</strong> nhé!',
        true,
        '👊 CHIẾN ĐẤU LẠI',
        false
      );
    }
  }
}

// ==================== UPDATE LOOP ====================
function updateGame(dt) {
  game.time += dt;

  // Title screen showcase animation
  if (game.state === 'title') {
    if (!game.hulk) {
      game.hulk = spawnHulk();
      game.hulk.x = -2.8;
      game.hulk.z = 0.6;
      game.hulk.rage = 100;
      const e1 = spawnEnemy('mugger', 1);
      e1.x = 2.6; e1.z = -0.3;
      const e2 = spawnEnemy('looter', 1);
      e2.x = 4.2; e2.z = 1.6;
      const e3 = spawnEnemy('bruiser', 1);
      e3.x = 5.6; e3.z = 0.2;
      game.enemies.push(e1, e2, e3);
    }
    game.hulk.animTime += dt;
    animateHulk(game.hulk, dt);
    for (const e of game.enemies) {
      e.animTime += dt;
      animateEnemy(e);
    }
    camera.position.set(Math.sin(game.time * 0.35) * 2.2, 8.2, 13.8);
    camera.lookAt(1.0, 1.8, 0.4);
    updateEnvironment(game.time, { x: game.hulk.x, y: 0, z: game.hulk.z }, true);
    return;
  }

  if (game.state !== 'playing' && game.state !== 'wave_clear') return;

  if (game.bannerTimer > 0) {
    game.bannerTimer -= dt;
    if (game.bannerTimer <= 0) waveBanner.classList.add('hidden');
  }
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 2.4);

  if (game.hitStop > 0) {
    game.hitStop -= dt;
    return;
  }

  if (game.comboTimer > 0) {
    game.comboTimer -= dt;
    if (game.comboTimer <= 0) {
      game.combo = 0;
      game.comboVoiceSpoken = false;
    }
  }

  const h = game.hulk;

  // Spawn enemies progressively (higher cap on Waves 5-6 for epic crowd battles) — Host/solo only!
  if ((!isCoop || coop.role === 'host') && game.state === 'playing' && game.spawnQueue.length > 0) {
    game.spawnTimer -= dt;
    const alive = game.enemies.filter((e) => e.state !== 'dead').length;
    const cap = isCoop ? (game.waveIndex >= 4 ? 8 : 7) : (game.waveIndex >= 4 ? 6 : 5);
    if (game.spawnTimer <= 0 && alive < cap) {
      const nextType = game.spawnQueue.shift();
      const side = Math.random() < 0.5 ? -1 : 1;
      game.enemies.push(spawnEnemy(nextType, side));
      game.spawnTimer = game.waveIndex >= 4 ? (isCoop ? 0.72 : 0.88) : (isCoop ? 0.9 : 1.1);
    }
  }

  // Check Wave Clear / Victory (Host/solo only)
  if ((!isCoop || coop.role === 'host') && game.state === 'playing' && game.spawnQueue.length === 0 && game.enemies.length === 0) {
    if (!game.endless && game.waveIndex >= WAVES.length - 1) {
      game.state = 'victory';
      if (isCoop) sendCoopEnd('victory');
      SFX.wave();
      playVoice('victory', true);
      showOverlay(
        'CHIẾN THẮNG VẺ VANG!',
        isCoop ? 'HAI BỐ CON QUÁ ĐỈNH!' : 'THÀNH PHỐ ĐÃ AN TOÀN!',
        isCoop
          ? 'Hulk và Superman đã đập tan toàn bộ <strong>6 đợt băng trộm</strong> cùng Song Trùm Bố Già Sắt! Thử sức tiếp ở Chế Độ Vô Tận nhé!'
          : 'Siêu anh hùng đã đập tan toàn bộ <strong>6 đợt băng trộm</strong> cùng <strong>Song Trùm Bố Già Sắt</strong>! Thử sức tiếp ở Chế Độ Vô Tận nhé!',
        true,
        '🔄 CHƠI LẠI TỪ ĐẦU',
        true
      );
      return;
    } else {
      game.state = 'wave_clear';
      h.hp = Math.min(h.maxHp, h.hp + 40);
      if (h.hp / h.maxHp >= 0.4) game.lowHpSpoken = false;
      const soundOn = isSoundEnabled();
      game.waveClearTimer = soundOn ? 7.2 : 2.6;
      showBanner(`HOÀN THÀNH ĐỢT ${game.waveIndex + 1}!`, 'Hồi +40 Máu — Chuẩn bị cho đợt tiếp theo!', soundOn ? 6.9 : 2.5);
      SFX.pickup();
      if (soundOn) {
        const targetWaveIdx = game.waveIndex;
        playVoice('wave_clear', true, () => {
          if (game.state === 'wave_clear' && game.waveIndex === targetWaveIdx) {
            game.waveClearTimer = 0.65;
            game.bannerTimer = Math.min(game.bannerTimer, 0.55);
          }
        });
      }
    }
  }

  if (game.state === 'wave_clear') {
    game.waveClearTimer -= dt;
    if (game.waveClearTimer <= 0) {
      beginWave(game.waveIndex + 1, false);
    }
  }

  // --- UPDATE HULK ---
  h.animTime += dt;
  if (h.invuln > 0) h.invuln -= dt;
  if (h.heavyCd > 0) h.heavyCd -= dt;
  if (h.comboWindow > 0) h.comboWindow -= dt;

  const moveL = keys.KeyA || keys.ArrowLeft;
  const moveR = keys.KeyD || keys.ArrowRight;
  const moveU = keys.KeyW || keys.ArrowUp;
  const moveD = keys.KeyS || keys.ArrowDown;
  const holdBlock = keys.KeyI || keys.KeyQ || touchBlockHeld;

  if (h.state === 'ult') {
    h.stateTimer -= dt;
    h.y += h.vy * dt;
    h.vy -= 38 * dt;
    if (h.y <= 0 && h.ultPhase === 0) {
      h.y = 0;
      h.vy = 0;
      h.ultPhase = 1;
      const fxCol = h.heroType === 'superman' ? '#38bdf8' : '#4ade80';
      SFX.smashUlt();
      emitCoopFx('ult_land', h.x, h.y, h.z, h.facingAngle, h.heroType);
      game.shake = 1.25;
      flashScreen(fxCol, 0.45);
      addCrater(h.x, h.z, 5.4);
      addShockwave(h.x, h.z, 11.5, fxCol);
      addShockwave(h.x, h.z, 8.2, '#fef08a');
      spawnParticles(h.x, 0.5, h.z, fxCol, 34, 12);
      spawnParticles(h.x, 0.5, h.z, '#94a3b8', 22, 9);
      addPopup(h.x, 4.0, h.z, 'RẦM!!!', fxCol, 40);

      for (const e of game.enemies) {
        if (e.state === 'dead') continue;
        const dx = e.x - h.x;
        const dz = e.z - h.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 11.5) {
          const nx = dist > 0.01 ? dx / dist : 1;
          const nz = dist > 0.01 ? dz / dist : 0;
          damageEnemy(e, 100, nx * 13, nz * 10, 12.5, true, 'SMASH!');
        }
      }
      // Clear airborne bombs
      for (const p of game.projectiles) {
        scene.remove(p.mesh.group);
        scene.remove(p.mesh.ring);
      }
      game.projectiles = [];
    }
    if (h.stateTimer <= 0 && h.y <= 0) {
      h.y = 0;
      h.state = 'idle';
    }
  } else if (h.state === 'airslam') {
    h.y += h.vy * dt;
    h.vy -= 42 * dt;
    if (h.y <= 0) {
      h.y = 0;
      h.vy = 0;
      h.state = 'heavy';
      h.stateTimer = 0.26;
      h.attackActive = false;
      const fxCol = h.heroType === 'superman' ? '#38bdf8' : '#4ade80';
      SFX.heavyHit();
      emitCoopFx('airslam', h.x, h.y, h.z, h.facingAngle, h.heroType);
      playVoice('airslam', false);
      game.shake = 0.8;
      addCrater(h.x, h.z, 3.6);
      addShockwave(h.x, h.z, 5.8, fxCol);
      spawnParticles(h.x, 0.4, h.z, '#94a3b8', 18, 8);
      addPopup(h.x, 3.4, h.z, 'ĐẬP THIÊN THẠCH!', fxCol, 25);
      for (const e of game.enemies) {
        if (e.state === 'dead') continue;
        const dx = e.x - h.x;
        const dz = e.z - h.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 5.8) {
          const nx = dist > 0.01 ? dx / dist : 1;
          const nz = dist > 0.01 ? dz / dist : 0;
          damageEnemy(e, 48, nx * 9.5, nz * 7.5, 10.0, true, 'BÙM!');
        }
      }
    }
  } else if (h.state === 'punch' || h.state === 'heavy' || h.state === 'hurt') {
    h.stateTimer -= dt;
    h.x += h.vx * dt;
    h.z += h.vz * dt;
    h.vx *= Math.pow(0.06, dt);
    h.vz *= Math.pow(0.06, dt);

    if (h.attackActive && (h.state === 'punch' || h.state === 'heavy')) {
      const isHeavy = h.state === 'heavy' || h.comboStep === 3;
      const reach = h.state === 'heavy' ? 5.6 : h.comboStep === 3 ? 3.5 : 3.05;
      const dmg = h.state === 'heavy' ? 38 : h.comboStep === 3 ? 40 : h.comboStep === 2 ? 25 : 19;
      const fx = Math.sin(h.facingAngle);
      const fz = Math.cos(h.facingAngle);

      for (const e of game.enemies) {
        if (e.state === 'dead' || e.lastHitAttackId === h.attackId) continue;
        const dx = e.x - h.x;
        const dz = e.z - h.z;
        const dist = Math.hypot(dx, dz);
        const dot = (dx * fx + dz * fz) / (dist || 1);
        if (dist < reach && (dot > -0.1 || dist < 1.35)) {
          e.lastHitAttackId = h.attackId;
          const nx = dist > 0.05 ? dx / dist : fx;
          const nz = dist > 0.05 ? dz / dist : fz;
          const push = h.state === 'heavy' ? 12 : h.comboStep === 3 ? 10.5 : 4.5;
          const lift = h.state === 'heavy' || h.comboStep === 3 ? 9.5 : 0;
          const comic = h.state === 'heavy' ? 'ẦM!' : h.comboStep === 3 ? 'SMASH!' : h.comboStep === 2 ? 'BỐP!' : 'BAM!';
          damageEnemy(e, dmg, nx * push, nz * push, lift, isHeavy, comic);
        }
      }
    }

    if (h.stateTimer <= 0) {
      h.state = 'idle';
      h.attackActive = false;
    }
  } else if (h.downed) {
    h.vx = 0;
    h.vz = 0;
    h.state = 'hurt';
  } else {
    if (holdBlock && h.y <= 0.05) {
      h.state = 'block';
      h.vx = 0;
      h.vz = 0;
    } else {
      let ix = (moveR ? 1 : 0) - (moveL ? 1 : 0) + joy.dx;
      let iz = (moveD ? 1 : 0) - (moveU ? 1 : 0) + joy.dy;
      const mag = Math.hypot(ix, iz);
      if (mag > 1) {
        ix /= mag;
        iz /= mag;
      }
      if (mag > 0.08) {
        h.x += ix * h.speed * dt;
        h.z += iz * h.speed * 0.85 * dt;
        const targetAng = Math.atan2(ix, iz);
        // Smooth angular turn
        let diff = targetAng - h.facingAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        h.facingAngle += diff * Math.min(1, dt * 16);
        h.state = 'walk';
      } else {
        h.state = 'idle';
      }
    }
  }

  // Hulk Jump Gravity
  if (h.state !== 'ult' && h.state !== 'airslam') {
    if (h.y > 0 || h.vy > 0) {
      h.y += h.vy * dt;
      h.vy -= 34 * dt;
      if (h.y <= 0) {
        h.y = 0;
        h.vy = 0;
        spawnParticles(h.x, 0.2, h.z, '#94a3b8', 6, 3.5);
      }
    }
  }

  h.x = Math.max(MIN_X, Math.min(MAX_X, h.x));
  h.z = Math.max(MIN_Z, Math.min(MAX_Z, h.z));
  animateHulk(h, dt);

  // --- UPDATE ENEMIES ---
  if (isCoop && coop.role === 'guest') {
    // Guest smoothly interpolates authoritative Host enemy positions & detects incoming hits locally
    for (const e of game.enemies) {
      e.animTime += dt;
      if (e.flashTimer > 0) e.flashTimer -= dt;
      if (typeof e.tx === 'number') {
        e.x += (e.tx - e.x) * Math.min(1, dt * 15);
        e.y += (e.ty - e.y) * Math.min(1, dt * 15);
        e.z += (e.tz - e.z) * Math.min(1, dt * 15);
        let dfa = e.tfa - e.facingAngle;
        while (dfa > Math.PI) dfa -= Math.PI * 2;
        while (dfa < -Math.PI) dfa += Math.PI * 2;
        e.facingAngle += dfa * Math.min(1, dt * 15);
      }
      if ((e.state === 'attack' || e.state === 'charge') && e.type !== 'bomber' && !e.guestHitCd) {
        const dist = Math.hypot(h.x - e.x, h.z - e.z);
        if (dist < e.range + 0.35 && h.y < 1.45 && !h.downed) {
          e.guestHitCd = 0.7;
          damageHulk(e.damage, e.x, e.z);
        }
      }
      if (e.guestHitCd > 0) e.guestHitCd = Math.max(0, e.guestHitCd - dt);
      animateEnemy(e);
    }
  } else {
    let attackingCount = game.enemies.filter(
      (e) => e.state === 'windup' || e.state === 'attack' || e.state === 'charge'
    ).length;

    const pickTargetHero = (e) => {
      const hostAlive = h && !h.downed;
      const allyAlive = isCoop && remotePlayer && !remotePlayer.downed;
      if (hostAlive && allyAlive) {
        const dh = Math.hypot(h.x - e.x, h.z - e.z);
        const da = Math.hypot(remotePlayer.x - e.x, remotePlayer.z - e.z);
        return da < dh ? remotePlayer : h;
      }
      return hostAlive ? h : (allyAlive ? remotePlayer : h);
    };

    for (let i = game.enemies.length - 1; i >= 0; i--) {
      const e = game.enemies[i];
      const tgt = pickTargetHero(e);
      e.animTime += dt;
      if (e.flashTimer > 0) e.flashTimer -= dt;
      if (e.aiCooldown > 0) e.aiCooldown -= dt;

      // Gravity for airborne / knocked enemies
      if (e.y > 0 || e.vy !== 0) {
        e.y += e.vy * dt;
        e.vy -= 28 * dt;
        if (e.y <= 0) {
          e.y = 0;
          if (Math.abs(e.vy) > 4.5 && (e.state === 'knockdown' || e.state === 'dead')) {
            e.vy = Math.abs(e.vy) * 0.32;
            spawnParticles(e.x, 0.2, e.z, '#94a3b8', 5, 3);
          } else {
            e.vy = 0;
          }
        }
      }

      if (e.state === 'dead') {
        e.x += e.vx * dt;
        e.z += e.vz * dt;
        e.vx *= Math.pow(0.18, dt);
        e.vz *= Math.pow(0.18, dt);
        e.stateTimer -= dt;
        animateEnemy(e);
        if (e.stateTimer <= 0) {
          scene.remove(e.mesh.root);
          game.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.state === 'hurt' || e.state === 'knockdown') {
        e.x += e.vx * dt;
        e.z += e.vz * dt;
        e.vx *= Math.pow(0.1, dt);
        e.vz *= Math.pow(0.1, dt);
        e.stateTimer -= dt;
        if (e.stateTimer <= 0 && e.y <= 0.05) {
          e.state = 'approach';
          e.aiCooldown = 0.35 + Math.random() * 0.45;
        }
      } else if (e.state === 'windup') {
        e.stateTimer -= dt;
        e.facingAngle = Math.atan2(tgt.x - e.x, tgt.z - e.z);
        if (e.stateTimer <= 0) {
          if (e.type === 'bomber') {
            const flightT = 0.85;
            const bMesh = createBombMesh();
            scene.add(bMesh.group);
            scene.add(bMesh.ring);
            bMesh.ring.position.set(tgt.x, 0.06, tgt.z);
            game.projectiles.push({
              mesh: bMesh,
              x: e.x,
              y: 1.7,
              z: e.z,
              vx: (tgt.x - e.x) / flightT,
              vy: 9.2,
              vz: (tgt.z - e.z) / flightT,
              tx: tgt.x,
              tz: tgt.z,
              damage: e.damage,
              life: 2.0,
            });
            e.state = 'attack';
            e.stateTimer = 0.25;
            e.aiCooldown = 2.0 + Math.random() * 0.8;
            SFX.swing();
          } else if (e.type === 'boss' && Math.hypot(tgt.x - e.x, tgt.z - e.z) > 4.5) {
            e.state = 'charge';
            e.stateTimer = 0.52;
            const ang = Math.atan2(tgt.x - e.x, tgt.z - e.z);
            e.vx = Math.sin(ang) * 13.5;
            e.vz = Math.cos(ang) * 13.5;
            e.hasHitThisSwing = false;
            SFX.heavyHit();
          } else {
            e.state = 'attack';
            e.stateTimer = 0.28;
            e.hasHitThisSwing = false;
            SFX.swing();
          }
        }
      } else if (e.state === 'charge') {
        e.stateTimer -= dt;
        e.x += e.vx * dt;
        e.z += e.vz * dt;
        if (Math.random() < 0.4) spawnParticles(e.x, 0.3, e.z, '#f59e0b', 1, 2.5);
        if (!e.hasHitThisSwing && Math.hypot(e.x - h.x, e.z - h.z) < 2.25 && h.y < 1.3 && !h.downed) {
          e.hasHitThisSwing = true;
          damageHulk(e.damage + 4, e.x, e.z);
        }
        if (e.stateTimer <= 0) {
          e.state = 'approach';
          e.aiCooldown = 1.25;
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.type !== 'bomber' && !e.hasHitThisSwing && e.stateTimer < 0.19) {
          const dist = Math.hypot(h.x - e.x, h.z - e.z);
          if (dist < e.range + 0.45 && h.y < 1.45 && !h.downed) {
            e.hasHitThisSwing = true;
            damageHulk(e.damage, e.x, e.z);
          }
        }
        if (e.stateTimer <= 0) {
          e.state = 'approach';
          e.aiCooldown = (e.type === 'boss' ? 0.85 : 1.05) + Math.random() * 0.65;
        }
      } else {
        // Approach nearest alive hero in 3D space
        const desiredDist = e.type === 'bomber' ? 7.2 : e.range * 0.84;
        const side = e.x < tgt.x ? -1 : 1;
        const targetX = Math.max(MIN_X + 0.5, Math.min(MAX_X - 0.5, tgt.x + side * desiredDist));
        const targetZ = Math.max(MIN_Z + 0.3, Math.min(MAX_Z - 0.3, tgt.z + e.preferredZOffset));
        const dx = targetX - e.x;
        const dz = targetZ - e.z;
        const dist = Math.hypot(dx, dz);

        e.facingAngle = Math.atan2(tgt.x - e.x, tgt.z - e.z);

        if (dist > 0.45) {
          e.x += (dx / dist) * e.speed * dt;
          e.z += (dz / dist) * e.speed * 0.88 * dt;
        }

        // Soft separation between robbers
        for (let j = 0; j < game.enemies.length; j++) {
          if (i === j) continue;
          const o = game.enemies[j];
          if (o.state === 'dead') continue;
          const sdx = e.x - o.x;
          const sdz = e.z - o.z;
          const sd = Math.hypot(sdx, sdz);
          if (sd > 0 && sd < 1.55) {
            e.x += (sdx / sd) * 2.2 * dt;
            e.z += (sdz / sd) * 2.2 * dt;
          }
        }

        const distToHero = Math.hypot(tgt.x - e.x, tgt.z - e.z);
        const inRange =
          e.type === 'bomber'
            ? distToHero > 4.0 && distToHero < 10.5
            : distToHero < e.range + 0.35;
        const bossCanCharge = e.type === 'boss' && distToHero > 4.6 && distToHero < 10.5;

        if ((inRange || bossCanCharge) && e.aiCooldown <= 0 && attackingCount < (isCoop ? 3 : 2) && e.x > MIN_X && e.x < MAX_X) {
          e.state = 'windup';
          e.stateTimer = e.type === 'bruiser' ? 0.56 : e.type === 'boss' ? 0.48 : 0.36;
          attackingCount++;
        }
      }

      if (e.x > MIN_X && e.x < MAX_X) {
        e.z = Math.max(MIN_Z, Math.min(MAX_Z, e.z));
      }
      e.x = Math.max(MIN_X - 4, Math.min(MAX_X + 4, e.x));
      animateEnemy(e);
    }
  }

  // --- UPDATE PROJECTILES (3D Bombs) ---
  for (let i = game.projectiles.length - 1; i >= 0; i--) {
    const p = game.projectiles[i];
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.y += p.vy * dt;
    p.vy -= 22 * dt;
    p.life -= dt;
    p.mesh.group.position.set(p.x, Math.max(0.2, p.y), p.z);
    p.mesh.group.rotation.x += dt * 7;
    p.mesh.fuse.scale.setScalar(0.8 + Math.sin(game.time * 26) * 0.4);

    if (p.y <= 0.15 || p.life <= 0) {
      SFX.bomb();
      addShockwave(p.x, p.z, 3.0, '#fb923c');
      spawnParticles(p.x, 0.5, p.z, '#f97316', 18, 8);
      spawnParticles(p.x, 0.5, p.z, '#fde047', 10, 6);
      game.shake = Math.max(game.shake, 0.45);
      if (Math.hypot(h.x - p.x, h.z - p.z) < 2.65 && h.y < 1.6) {
        damageHulk(p.damage, p.x, p.z);
      }
      scene.remove(p.mesh.group);
      scene.remove(p.mesh.ring);
      game.projectiles.splice(i, 1);
    }
  }

  // --- UPDATE PICKUPS ---
  for (let i = game.pickups.length - 1; i >= 0; i--) {
    const pk = game.pickups[i];
    pk.life -= dt;
    if (pk.y > 0 || pk.vy !== 0) {
      pk.y += pk.vy * dt;
      pk.vy -= 20 * dt;
      if (pk.y <= 0) {
        pk.y = 0;
        pk.vy = 0;
      }
    }
    pk.mesh.group.position.set(pk.x, pk.y, pk.z);
    pk.mesh.item.rotation.y += dt * 2.8;
    pk.mesh.item.position.y = 0.65 + Math.sin(game.time * 5 + pk.x) * 0.14;

    if (Math.hypot(h.x - pk.x, h.z - pk.z) < 1.65 && h.y < 1.5) {
      SFX.pickup();
      if (pk.kind === 'food') {
        h.hp = Math.min(h.maxHp, h.hp + 42);
        if (h.hp / h.maxHp >= 0.4) game.lowHpSpoken = false;
        addPopup(pk.x, 2.6, pk.z, '+42 MÁU!', '#4ade80', 22);
        playVoice('pickup_food', true);
      } else if (pk.kind === 'gamma') {
        const wasFull = h.rage >= h.maxRage;
        h.rage = Math.min(h.maxRage, h.rage + 42);
        addPopup(pk.x, 2.6, pk.z, '+42% NỘ!', '#c084fc', 22);
        if (!wasFull && h.rage >= h.maxRage && !game.rageFullSpoken) {
          game.rageFullSpoken = true;
          playVoice('rage_full', true);
        } else {
          playVoice('pickup_gamma', true);
        }
      } else {
        game.score += 300;
        addPopup(pk.x, 2.6, pk.z, 'THU HỒI +300$', '#facc15', 22);
        playVoice('pickup_cash', false);
      }
      spawnParticles(pk.x, 0.8, pk.z, '#fde047', 10, 5);
      scene.remove(pk.mesh.group);
      game.pickups.splice(i, 1);
      continue;
    }

    if (pk.life <= 0) {
      scene.remove(pk.mesh.group);
      game.pickups.splice(i, 1);
    }
  }

  // --- UPDATE 3D PARTICLES, SHOCKWAVES, CRATERS ---
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const pt = game.particles[i];
    pt.life -= dt;
    pt.mesh.position.x += pt.vx * dt;
    pt.mesh.position.y += pt.vy * dt;
    pt.mesh.position.z += pt.vz * dt;
    pt.vy -= 18 * dt;
    if (pt.mesh.position.y < 0.1) {
      pt.mesh.position.y = 0.1;
      pt.vy *= -0.35;
    }
    pt.mesh.rotation.x += dt * 6;
    pt.mesh.rotation.y += dt * 5;
    pt.mesh.material.opacity = Math.max(0, pt.life / pt.maxLife);
    if (pt.life <= 0) {
      scene.remove(pt.mesh);
      game.particles.splice(i, 1);
    }
  }

  for (let i = game.shockwaves.length - 1; i >= 0; i--) {
    const sw = game.shockwaves[i];
    sw.life -= dt;
    const t = 1 - Math.max(0, sw.life) / sw.maxLife;
    const scale = 1 + (sw.maxRadius - 1) * (1 - Math.pow(1 - t, 3));
    sw.mesh.scale.setScalar(scale);
    sw.mesh.material.opacity = Math.max(0, sw.life / sw.maxLife) * 0.85;
    if (sw.life <= 0) {
      scene.remove(sw.mesh);
      game.shockwaves.splice(i, 1);
    }
  }

  for (let i = game.craters.length - 1; i >= 0; i--) {
    const cr = game.craters[i];
    cr.life -= dt;
    cr.mesh.material.opacity = Math.min(0.88, cr.life / 2.2);
    if (cr.life <= 0) {
      scene.remove(cr.mesh);
      game.craters.splice(i, 1);
    }
  }

  // Smooth Follow Camera with Impact Shake
  const targetCamX = Math.max(-7.5, Math.min(7.5, h.x * 0.58));
  game.camX += (targetCamX - game.camX) * Math.min(1, dt * 5.2);
  const shakeX = game.shake > 0.01 ? (Math.random() - 0.5) * game.shake : 0;
  const shakeY = game.shake > 0.01 ? (Math.random() - 0.5) * game.shake : 0;

  const isPortrait = window.innerHeight > window.innerWidth;
  const camZ = isPortrait ? 19.2 : 14.8;
  const camY = isPortrait ? 11.4 : 9.2;

  camera.position.set(game.camX + shakeX, camY + shakeY, camZ + h.z * 0.25);
  camera.lookAt(game.camX * 0.92, 1.75, 0.2 + h.z * 0.22);

  updateEnvironment(game.time, { x: h.x, y: h.y, z: h.z }, h.rage >= h.maxRage);
  updateCoopSync(dt);
  updateHUD();
}

// ==================== 2-PLAYER CO-OP SYNC & REVIVE ====================
function updateCoopSync(dt) {
  if (!isCoop || !coop.connected) return;
  const h = game.hulk;
  if (!h) return;

  // Send local hero state (~25Hz)
  netSendTimer -= dt;
  if (netSendTimer <= 0) {
    netSendTimer = 0.04;
    coop.send({
      t: 'p',
      x: +h.x.toFixed(2),
      y: +h.y.toFixed(2),
      z: +h.z.toFixed(2),
      fa: +h.facingAngle.toFixed(2),
      st: h.state,
      cs: h.comboStep,
      hp: Math.round(h.hp),
      mhp: h.maxHp,
      dn: Boolean(h.downed),
    });
  }

  // Double-down Game Over check in Co-op
  if (h.downed && remotePlayer && remotePlayer.downed && game.state === 'playing') {
    game.state = 'gameover';
    sendCoopEnd('gameover');
    playVoice('gameover', true);
    showOverlay(
      'THẤT BẠI',
      'CẢ HAI BỐ CON ĐỀU BỊ NGÃ!',
      'Băng trộm quá đông! Bấm chơi lại để Hulk & Superman phục thù nhé!',
      true,
      '👊 CHIẾN ĐẤU LẠI',
      false
    );
    return;
  }

  // Smoothly animate remote teammate + update Ally mini HUD + check revive!
  if (remotePlayer) {
    const r = remotePlayer;
    r.x += (r.tx - r.x) * Math.min(1, dt * 14);
    r.y += (r.ty - r.y) * Math.min(1, dt * 14);
    r.z += (r.tz - r.z) * Math.min(1, dt * 14);
    let diff = r.tfa - r.facingAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    r.facingAngle += diff * Math.min(1, dt * 14);
    r.animTime += dt;
    if (r.stateTimer > 0) r.stateTimer = Math.max(0, r.stateTimer - dt);
    if (r.laserTimer > 0) {
      r.laserTimer = Math.max(0, r.laserTimer - dt);
      r.state = 'heavy';
    }
    animateHulk(r, dt);

    // Update Ally mini HUD bar
    const pct = Math.max(0, (r.hp / (r.maxHp || 220)) * 100);
    allyHpFill.style.width = `${pct}%`;
    allyHpText.textContent = r.downed ? 'NGÃ!' : String(Math.ceil(r.hp));
    allyStatusEl.classList.toggle('hidden', !r.downed);

    if (r.downed && !allyDownSpoken) {
      allyDownSpoken = true;
      playVoice('ally_down', true);
    } else if (!r.downed) {
      allyDownSpoken = false;
    }

    // Revive downed partner by standing close for 1.1s!
    if (r.downed && !h.downed && Math.hypot(h.x - r.x, h.z - r.z) < 2.65) {
      reviveTimer += dt;
      if (reviveTimer >= 1.1) {
        reviveTimer = 0;
        r.downed = false;
        coop.send({ t: 'revive' });
        addPopup(r.x, 3.8, r.z, 'CỨU ĐỒNG ĐỘI!', '#4ade80', 25);
        playVoice('ally_revived', true);
      }
    } else {
      reviveTimer = 0;
    }
  }

  // Host broadcasts authoritative enemies/score snapshot (~16Hz)
  if (coop.role === 'host') {
    worldSendTimer -= dt;
    if (worldSendTimer <= 0) {
      worldSendTimer = 0.06;
      coop.send({
        t: 'w',
        w: game.waveIndex,
        q: game.spawnQueue.length,
        sc: game.score,
        cb: game.combo,
        kl: game.kills,
        mc: game.maxCombo,
        s: game.state,
        e: game.enemies.map((e) => ({
          id: e.netId,
          ty: e.type,
          x: +e.x.toFixed(2),
          y: +e.y.toFixed(2),
          z: +e.z.toFixed(2),
          fa: +e.facingAngle.toFixed(2),
          hp: Math.round(e.hp),
          mh: e.maxHp,
          st: e.state,
        })),
      });
    }
  }
}

function applyWorldSnapshot(snap) {
  const prevWave = game.waveIndex;
  const prevState = game.state;
  game.waveIndex = snap.w;
  game.score = snap.sc;
  game.combo = snap.cb;
  if (typeof snap.kl === 'number') game.kills = snap.kl;
  if (typeof snap.mc === 'number') game.maxCombo = snap.mc;
  // Sync remaining spawn count for accurate HUD on Guest
  game.spawnQueue.length = snap.q || 0;

  if (snap.s === 'wave_clear' && prevState !== 'wave_clear') {
    game.state = 'wave_clear';
    if (game.hulk && !game.hulk.downed) {
      game.hulk.hp = Math.min(game.hulk.maxHp, game.hulk.hp + 40);
    }
    showBanner(`HOÀN THÀNH ĐỢT ${snap.w + 1}!`, 'Hồi +40 Máu — Chuẩn bị cho đợt tiếp theo!', 6.0);
    SFX.pickup();
    playVoice('wave_clear', true);
  } else if (snap.w !== prevWave && snap.s === 'playing') {
    game.state = 'playing';
    const wd = WAVES[snap.w] || { title: `ĐỢT VÔ TẬN #${snap.w + 1}`, sub: 'Đập hết lũ trộm nào!' };
    showBanner(wd.title, wd.sub, 4.8);
    SFX.wave();
    if (snap.w === 1) playVoice('wave2', true);
    else if (snap.w === 2) playVoice('wave3', true);
    else if (snap.w === 3) playVoice('boss', true);
    else if (snap.w === 4) playVoice('wave5', true);
    else if (snap.w === 5) playVoice('wave6', true);
    else playVoice('wave_endless', true);
  } else if (snap.s === 'victory' && game.state !== 'victory') {
    game.state = 'victory';
    playVoice('victory', true);
    showOverlay(
      'CHIẾN THẮNG VẺ VANG!',
      'HAI BỐ CON QUÁ ĐỈNH!',
      'Hulk và Superman đã đập tan toàn bộ <strong>6 đợt băng trộm</strong> cùng Song Trùm Bố Già Sắt! Thử sức tiếp ở Chế Độ Vô Tận nhé!',
      true,
      '🔄 CHƠI LẠI TỪ ĐẦU',
      false
    );
  }

  const seen = new Set();
  for (const es of snap.e || []) {
    seen.add(es.id);
    let local = game.enemies.find((en) => en.netId === es.id);
    if (!local) {
      local = spawnEnemy(es.ty, 1, es.id);
      local.x = es.x;
      local.y = es.y;
      local.z = es.z;
      game.enemies.push(local);
    }
    local.tx = es.x;
    local.ty = es.y;
    local.tz = es.z;
    local.tfa = es.fa;
    local.hp = es.hp;
    local.maxHp = es.mh;
    local.state = es.st;
  }
  for (let i = game.enemies.length - 1; i >= 0; i--) {
    if (!seen.has(game.enemies[i].netId)) {
      scene.remove(game.enemies[i].mesh.root);
      game.enemies.splice(i, 1);
    }
  }
}

// ==================== PROCEDURAL 3D ANIMATIONS ====================
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _qCharWorld = new THREE.Quaternion();
const _qCharInv = new THREE.Quaternion();
const _qParentWorld = new THREE.Quaternion();
const _qParentInv = new THREE.Quaternion();
const _qWorldDelta = new THREE.Quaternion();
const _qLocalDelta = new THREE.Quaternion();

/**
 * Rotate a Mixamo bone in CHARACTER space (glbRoot frame):
 *  +X = character left  -> negative rx swings hanging arm/leg FORWARD & UP
 *  +Y = character up    -> positive ry twists torso LEFT
 *  +Z = character fwd   -> roll
 * Works identically regardless of Mixamo/FBX internal bone roll axes!
 */
function rotateBoneCharSpace(bone, charRoot, rx, ry, rz) {
  if (!bone || !bone.parent || !charRoot) return;
  charRoot.getWorldQuaternion(_qCharWorld);
  _qCharInv.copy(_qCharWorld).invert();
  bone.parent.getWorldQuaternion(_qParentWorld);
  _qParentInv.copy(_qParentWorld).invert();

  _tmpEuler.set(rx, ry, rz, 'YXZ');
  _tmpQuat.setFromEuler(_tmpEuler);

  // qWorldDelta = qChar * qDelta * qChar^-1
  _qWorldDelta.copy(_qCharWorld).multiply(_tmpQuat).multiply(_qCharInv);
  // qLocalDelta = qParent^-1 * qWorldDelta * qParent
  _qLocalDelta.copy(_qParentInv).multiply(_qWorldDelta).multiply(_qParentWorld);

  bone.quaternion.premultiply(_qLocalDelta);
}

function animateHulk(h, dt = 0.016) {
  const m = h.mesh;
  m.root.position.set(h.x, 0, h.z);
  m.bodyPivot.position.y = h.y;
  m.bodyPivot.rotation.y = h.facingAngle;

  // Shadow shrinks as Hulk jumps higher
  const shScale = Math.max(0.45, 1 - h.y / 9);
  m.shadow.scale.setScalar(shScale);

  // Rage ring pulse when full
  const rageFull = h.rage >= h.maxRage;
  m.rageRing.material.opacity = rageFull || h.state === 'ult' ? 0.55 + Math.sin(game.time * 12) * 0.25 : 0;
  m.rageRing.scale.setScalar(1 + Math.sin(game.time * 8) * 0.12);

  // Block shield visibility
  m.shield.material.opacity = h.state === 'block' ? 0.34 + Math.sin(game.time * 15) * 0.1 : 0;

  // Pulse green-white emissive flash during invulnerability instead of hiding mesh
  m.bodyPivot.visible = true;
  const invulnFlash = h.invuln > 0 && h.state !== 'ult' && Math.floor(h.invuln * 18) % 2 === 0;
  const flashTint = m.heroType === 'superman' ? '#93c5fd' : '#86efac';
  for (const mat of m.materials) {
    if (mat.emissive) mat.emissive.set(invulnFlash ? flashTint : '#000000');
    mat.emissiveIntensity = invulnFlash ? 0.38 : 0;
  }

  const walk = h.state === 'walk' ? Math.sin(h.animTime * 13) : 0;

  // Downed kneel posture in Co-op
  if (h.downed) {
    m.bodyPivot.rotation.x = -0.65;
    m.bodyPivot.position.y = 0.35;
    if (m.laserGroup) m.laserGroup.visible = false;
    return;
  }
  m.bodyPivot.rotation.x = 0;

  // --- SUPERMAN RIGGED GLB HERO (AnimationMixer + Char-Space Punches, Flowing Cape & Heat Vision!) ---
  if (m.heroType === 'superman') {
    const hover = h.state === 'walk' ? 0.24 + Math.sin(game.time * 6) * 0.09 : 0.08 + Math.sin(game.time * 4) * 0.05;
    m.bodyPivot.position.y = h.y + hover;
    if (m.laserGroup) {
      m.laserGroup.visible = h.state === 'heavy';
      if (h.state === 'heavy') {
        const pulse = 1 + Math.sin(game.time * 40) * 0.16;
        m.laserGroup.scale.set(pulse, pulse, 1);
      }
    }

    if (m.isGLB && m.glbRoot) {
      // Update cape-only AnimationMixer for natural cape cloth sway
      if (m.mixer) m.mixer.update(dt);

      const b = m.bones || {};
      // CRITICAL: Reset all body bones to restQuat every frame so rotations NEVER accumulate!
      for (const k of [
        'hips', 'spine1', 'spine2', 'head',
        'leftArm', 'leftForeArm', 'rightArm', 'rightForeArm',
        'leftUpLeg', 'leftLeg', 'rightUpLeg', 'rightLeg',
      ]) {
        if (b[k] && b[k].userData.restQuat) {
          b[k].quaternion.copy(b[k].userData.restQuat);
        }
      }

      m.glbRoot.position.y = 0;
      m.glbRoot.rotation.set(0, 0, 0);
      m.root.updateMatrixWorld(true);

      if (h.state === 'walk') {
        // Classic heroic Superman hover-flight pose!
        m.glbRoot.rotation.x = 0.24;
        m.root.updateMatrixWorld(true);
        rotateBoneCharSpace(b.rightArm, m.glbRoot, -1.38, 0, 0); // leading fist forward!
        rotateBoneCharSpace(b.leftArm, m.glbRoot, 0.32, 0, -0.12); // trailing arm back
        rotateBoneCharSpace(b.leftUpLeg, m.glbRoot, 0.22 + walk * 0.14, 0, 0);
        rotateBoneCharSpace(b.rightUpLeg, m.glbRoot, 0.14 - walk * 0.14, 0, 0);
        rotateBoneCharSpace(b.leftLeg, m.glbRoot, 0.28, 0, 0);
      } else if (h.state === 'punch') {
        const maxT = h.comboStep === 3 ? 0.38 : 0.28;
        const p = Math.max(0, Math.min(1, 1 - h.stateTimer / maxT));
        let swing = 1;
        if (p < 0.2) swing = p / 0.2;
        else if (p > 0.72) swing = Math.max(0, (1 - p) / 0.28);

        if (h.comboStep === 1) {
          m.glbRoot.rotation.y = -0.3 * swing;
          m.glbRoot.rotation.x = 0.12 * swing;
          m.root.updateMatrixWorld(true);
          rotateBoneCharSpace(b.spine2, m.glbRoot, 0.14 * swing, -0.38 * swing, 0);
          rotateBoneCharSpace(b.leftArm, m.glbRoot, -1.52 * swing, -0.15 * swing, 0);
          rotateBoneCharSpace(b.rightArm, m.glbRoot, -0.55 * swing, -0.25 * swing, 0);
          rotateBoneCharSpace(b.rightForeArm, m.glbRoot, -0.85 * swing, 0, 0);
        } else if (h.comboStep === 2) {
          m.glbRoot.rotation.y = 0.3 * swing;
          m.glbRoot.rotation.x = 0.12 * swing;
          m.root.updateMatrixWorld(true);
          rotateBoneCharSpace(b.spine2, m.glbRoot, 0.14 * swing, 0.38 * swing, 0);
          rotateBoneCharSpace(b.rightArm, m.glbRoot, -1.55 * swing, 0.15 * swing, 0);
          rotateBoneCharSpace(b.leftArm, m.glbRoot, -0.55 * swing, 0.25 * swing, 0);
          rotateBoneCharSpace(b.leftForeArm, m.glbRoot, -0.85 * swing, 0, 0);
        } else {
          // Combo 3: Supersonic Uppercut!
          m.glbRoot.rotation.x = -0.12 * swing;
          m.glbRoot.rotation.y = 0.36 * swing;
          m.root.updateMatrixWorld(true);
          rotateBoneCharSpace(b.spine2, m.glbRoot, -0.2 * swing, 0.42 * swing, 0);
          rotateBoneCharSpace(b.rightArm, m.glbRoot, -2.15 * swing, 0.12 * swing, 0.1 * swing);
          rotateBoneCharSpace(b.leftArm, m.glbRoot, -0.9 * swing, -0.12 * swing, 0);
        }
      } else if (h.state === 'heavy') {
        // Upright Heat Vision laser stance!
        m.glbRoot.rotation.x = 0.08;
        m.root.updateMatrixWorld(true);
        rotateBoneCharSpace(b.spine2, m.glbRoot, 0.08, 0, 0);
        rotateBoneCharSpace(b.leftArm, m.glbRoot, 0.18, 0, -0.22);
        rotateBoneCharSpace(b.rightArm, m.glbRoot, 0.18, 0, 0.22);
      } else if (h.state === 'ult' || h.state === 'airslam') {
        const down = h.y < 1.25;
        m.glbRoot.rotation.x = down ? 0.38 : -0.14;
        m.root.updateMatrixWorld(true);
        rotateBoneCharSpace(b.leftArm, m.glbRoot, down ? -1.05 : -2.35, 0, 0);
        rotateBoneCharSpace(b.rightArm, m.glbRoot, down ? -1.05 : -2.35, 0, 0);
      } else if (h.state === 'block') {
        m.glbRoot.rotation.x = 0.06;
        m.root.updateMatrixWorld(true);
        rotateBoneCharSpace(b.leftArm, m.glbRoot, -1.15, 0.55, 0.15);
        rotateBoneCharSpace(b.rightArm, m.glbRoot, -1.15, -0.55, -0.15);
        rotateBoneCharSpace(b.leftForeArm, m.glbRoot, -0.75, 0, 0);
        rotateBoneCharSpace(b.rightForeArm, m.glbRoot, -0.75, 0, 0);
      } else if (h.state === 'hurt') {
        m.glbRoot.rotation.x = -0.22;
        m.root.updateMatrixWorld(true);
        rotateBoneCharSpace(b.spine2, m.glbRoot, -0.18, 0, 0);
        rotateBoneCharSpace(b.leftArm, m.glbRoot, -0.35, 0, -0.25);
        rotateBoneCharSpace(b.rightArm, m.glbRoot, -0.35, 0, 0.25);
      }
      return;
    }

    // Fallback box while GLB downloads
    if (m.fallbackGroup) {
      m.fallbackGroup.rotation.set(h.state === 'walk' ? 0.25 : 0, 0, 0);
    }
    return;
  }

  // --- REAL SKETCHFAB GLB HULK (Mixamo rig + embedded Idle animation + char-space combat!) ---
  if (m.isGLB && m.glbRoot) {
    if (m.mixer) m.mixer.update(dt);

    const bob = h.state === 'walk' ? Math.abs(Math.sin(h.animTime * 13)) * 0.18 : 0;
    m.glbRoot.position.y = bob;
    m.glbRoot.rotation.set(0, 0, 0);
    // Ensure world matrices reflect bodyPivot rotation & mixer pose before char-space math
    m.root.updateMatrixWorld(true);

    const b = m.bones || {};
    if (h.state === 'walk') {
      m.glbRoot.rotation.x = 0.12;
      m.root.updateMatrixWorld(true);
      rotateBoneCharSpace(b.leftUpLeg, m.glbRoot, -walk * 0.62, 0, 0);
      rotateBoneCharSpace(b.rightUpLeg, m.glbRoot, walk * 0.62, 0, 0);
      rotateBoneCharSpace(b.leftArm, m.glbRoot, walk * 0.58, 0, 0);
      rotateBoneCharSpace(b.rightArm, m.glbRoot, -walk * 0.58, 0, 0);
      rotateBoneCharSpace(b.spine2, m.glbRoot, 0.08, walk * 0.12, 0);
    } else if (h.state === 'punch') {
      const maxT = h.comboStep === 3 ? 0.38 : 0.28;
      const p = Math.max(0, Math.min(1, 1 - h.stateTimer / maxT));
      // Fast snap out (0 -> 0.2), hold punch impact (0.2 -> 0.72), smooth return (0.72 -> 1.0)
      let swing = 1;
      if (p < 0.2) swing = p / 0.2;
      else if (p > 0.72) swing = Math.max(0, (1 - p) / 0.28);

      if (h.comboStep === 1) {
        // Left Jab/Hook forward + Right guard raised!
        m.glbRoot.rotation.y = -0.36 * swing;
        m.glbRoot.rotation.x = 0.14 * swing;
        m.root.updateMatrixWorld(true);
        rotateBoneCharSpace(b.spine2, m.glbRoot, 0.2 * swing, -0.52 * swing, 0);
        rotateBoneCharSpace(b.leftArm, m.glbRoot, -1.78 * swing, -0.22 * swing, 0);
        rotateBoneCharSpace(b.leftForeArm, m.glbRoot, -0.22 * swing, 0, 0);
        rotateBoneCharSpace(b.rightArm, m.glbRoot, -0.95 * swing, -0.35 * swing, 0);
        rotateBoneCharSpace(b.rightForeArm, m.glbRoot, -1.1 * swing, 0, 0);
      } else if (h.comboStep === 2) {
        // Right Cross forward + Left guard raised!
        m.glbRoot.rotation.y = 0.36 * swing;
        m.glbRoot.rotation.x = 0.14 * swing;
        m.root.updateMatrixWorld(true);
        rotateBoneCharSpace(b.spine2, m.glbRoot, 0.2 * swing, 0.52 * swing, 0);
        rotateBoneCharSpace(b.rightArm, m.glbRoot, -1.82 * swing, 0.22 * swing, 0);
        rotateBoneCharSpace(b.rightForeArm, m.glbRoot, -0.22 * swing, 0, 0);
        rotateBoneCharSpace(b.leftArm, m.glbRoot, -0.95 * swing, 0.35 * swing, 0);
        rotateBoneCharSpace(b.leftForeArm, m.glbRoot, -1.1 * swing, 0, 0);
      } else {
        // Combo 3: Explosive Double-Arm Heavy Uppercut Smash!
        m.glbRoot.rotation.x = -0.18 * swing;
        m.glbRoot.rotation.y = 0.45 * swing;
        m.root.updateMatrixWorld(true);
        rotateBoneCharSpace(b.spine2, m.glbRoot, -0.32 * swing, 0.55 * swing, 0);
        rotateBoneCharSpace(b.rightArm, m.glbRoot, -2.55 * swing, 0.18 * swing, 0.15 * swing);
        rotateBoneCharSpace(b.leftArm, m.glbRoot, -1.65 * swing, -0.15 * swing, 0);
      }
    } else if (h.state === 'heavy') {
      // Thunderclap: Arms open wide -> SLAM together in front!
      const p = Math.max(0, Math.min(1, 1 - h.stateTimer / 0.44));
      const clap = p < 0.45 ? -(p / 0.45) : Math.sin(((p - 0.45) / 0.55) * Math.PI);
      m.glbRoot.rotation.x = 0.2 * Math.max(0, clap);
      m.root.updateMatrixWorld(true);
      rotateBoneCharSpace(b.spine2, m.glbRoot, 0.22 * clap, 0, 0);
      if (p < 0.45) {
        const w = p / 0.45;
        rotateBoneCharSpace(b.leftArm, m.glbRoot, -1.2 * w, 0, -0.85 * w);
        rotateBoneCharSpace(b.rightArm, m.glbRoot, -1.2 * w, 0, 0.85 * w);
      } else {
        const c = Math.min(1, (p - 0.45) / 0.25);
        rotateBoneCharSpace(b.leftArm, m.glbRoot, -1.55, 0.65 * c, 0);
        rotateBoneCharSpace(b.rightArm, m.glbRoot, -1.55, -0.65 * c, 0);
      }
    } else if (h.state === 'ult' || h.state === 'airslam') {
      const down = h.y < 1.25;
      m.glbRoot.rotation.x = down ? 0.42 : -0.18;
      m.root.updateMatrixWorld(true);
      rotateBoneCharSpace(b.spine2, m.glbRoot, down ? 0.35 : -0.25, 0, 0);
      rotateBoneCharSpace(b.leftArm, m.glbRoot, down ? -1.15 : -2.65, 0, down ? 0 : -0.25);
      rotateBoneCharSpace(b.rightArm, m.glbRoot, down ? -1.15 : -2.65, 0, down ? 0 : 0.25);
    } else if (h.state === 'block') {
      m.glbRoot.rotation.x = 0.1;
      m.root.updateMatrixWorld(true);
      rotateBoneCharSpace(b.leftArm, m.glbRoot, -1.35, 0.68, 0.22);
      rotateBoneCharSpace(b.rightArm, m.glbRoot, -1.35, -0.68, -0.22);
      rotateBoneCharSpace(b.leftForeArm, m.glbRoot, -0.85, 0, 0);
      rotateBoneCharSpace(b.rightForeArm, m.glbRoot, -0.85, 0, 0);
    } else if (h.state === 'hurt') {
      m.glbRoot.rotation.x = -0.28;
      m.root.updateMatrixWorld(true);
      rotateBoneCharSpace(b.spine2, m.glbRoot, -0.26, 0, 0);
      rotateBoneCharSpace(b.leftArm, m.glbRoot, -0.55, 0, -0.35);
      rotateBoneCharSpace(b.rightArm, m.glbRoot, -0.55, 0, 0.35);
    }
    return;
  }

  // --- FALLBACK PROCEDURAL HULK (while GLB loads) ---
  const breathe = Math.sin(h.animTime * 4) * 0.04;

  m.leftLeg.rotation.x = walk * 0.65;
  m.rightLeg.rotation.x = -walk * 0.65;
  m.torsoPivot.position.y = 1.5 + breathe;
  m.torsoPivot.rotation.set(0, 0, 0);

  if (h.state === 'punch') {
    if (h.comboStep === 1) {
      m.leftArm.rotation.set(-1.55, 0, -0.15);
      m.rightArm.rotation.set(0.35, 0, 0.25);
      m.torsoPivot.rotation.y = 0.45;
    } else if (h.comboStep === 2) {
      m.rightArm.rotation.set(-1.6, 0, 0.15);
      m.leftArm.rotation.set(0.35, 0, -0.25);
      m.torsoPivot.rotation.y = -0.45;
    } else {
      m.rightArm.rotation.set(-2.45, 0, 0.2);
      m.leftArm.rotation.set(-1.2, 0, -0.4);
      m.torsoPivot.rotation.x = -0.2;
      m.torsoPivot.rotation.y = -0.65;
    }
  } else if (h.state === 'heavy') {
    m.leftArm.rotation.set(-1.5, 0.45, 0);
    m.rightArm.rotation.set(-1.5, -0.45, 0);
    m.torsoPivot.rotation.x = 0.18;
  } else if (h.state === 'ult' || h.state === 'airslam') {
    const down = h.y < 1.2;
    m.leftArm.rotation.set(down ? -1.0 : -2.8, 0, -0.25);
    m.rightArm.rotation.set(down ? -1.0 : -2.8, 0, 0.25);
    m.torsoPivot.rotation.x = down ? 0.42 : -0.15;
  } else if (h.state === 'block') {
    m.leftArm.rotation.set(-1.35, 0.72, 0.45);
    m.rightArm.rotation.set(-1.35, -0.72, -0.45);
    m.torsoPivot.rotation.x = 0.12;
  } else if (h.state === 'hurt') {
    m.torsoPivot.rotation.x = -0.32;
    m.leftArm.rotation.set(-0.4, 0, -0.5);
    m.rightArm.rotation.set(-0.4, 0, 0.5);
  } else {
    m.leftArm.rotation.set(-walk * 0.65, 0, -0.14);
    m.rightArm.rotation.set(walk * 0.65, 0, 0.14);
  }
}

function animateEnemy(e) {
  const m = e.mesh;
  m.root.position.set(e.x, 0, e.z);
  m.bodyPivot.position.y = e.y;
  m.bodyPivot.rotation.y = e.facingAngle;

  // Hit flash white
  const flash = e.flashTimer > 0;
  for (let i = 0; i < m.flashMaterials.length; i++) {
    if (flash) m.flashMaterials[i].color.set('#ffffff');
    else m.flashMaterials[i].color.copy(m.baseColors[i]);
  }

  // Knockdown / Dead tilt
  if (e.state === 'knockdown' || e.state === 'dead') {
    m.bodyPivot.rotation.x = -Math.PI / 2.2;
    m.bodyPivot.position.y = e.y + 0.45;
  } else {
    m.bodyPivot.rotation.x = e.state === 'hurt' ? -0.3 : e.state === 'charge' ? 0.35 : 0;
  }

  const walk = e.state === 'approach' || e.state === 'charge' ? Math.sin(e.animTime * 11) : 0;
  m.leftLeg.rotation.x = walk * 0.6;
  m.rightLeg.rotation.x = -walk * 0.6;
  m.leftArm.rotation.x = -walk * 0.5;

  if (e.state === 'windup') {
    m.rightArm.rotation.x = -2.45;
    m.alertMesh.visible = true;
    m.alertMesh.rotation.y += 0.18;
    m.alertMesh.scale.setScalar(1 + Math.sin(game.time * 22) * 0.25);
  } else if (e.state === 'attack') {
    m.rightArm.rotation.x = -0.55;
    m.alertMesh.visible = false;
  } else if (e.state === 'charge') {
    m.rightArm.rotation.x = -1.2;
    m.leftArm.rotation.x = -1.2;
    m.alertMesh.visible = true;
  } else {
    m.rightArm.rotation.x = walk * 0.5;
    m.alertMesh.visible = false;
  }

  // Overhead HP bar for damaged non-boss enemies
  if (e.type !== 'boss' && e.state !== 'dead' && e.hp < e.maxHp) {
    m.hpGroup.visible = true;
    m.hpGroup.lookAt(camera.position);
    const ratio = Math.max(0.01, e.hp / e.maxHp);
    m.hpFill.scale.x = ratio;
    m.hpFill.position.x = -(1 - ratio) * 0.62;
  } else {
    m.hpGroup.visible = false;
  }
}

// ==================== HUD & 3D POPUP PROJECTION ====================
function updateHUD() {
  const h = game.hulk;
  if (!h) return;

  const hpPct = Math.max(0, (h.hp / h.maxHp) * 100);
  hpFill.style.width = `${hpPct}%`;
  hpFill.classList.toggle('low', hpPct < 35);
  hpText.textContent = `${Math.ceil(h.hp)} / ${h.maxHp}`;

  const ragePct = Math.min(100, (h.rage / h.maxRage) * 100);
  const rageReady = h.rage >= h.maxRage;
  rageFill.style.width = `${ragePct}%`;
  rageFill.classList.toggle('ready', rageReady);
  rageLabel.textContent = rageReady ? '⚡ NỘ ĐẦY [U]!' : 'NỘ KHÍ';
  rageLabel.classList.toggle('ready', rageReady);
  rageText.textContent = `${Math.floor(ragePct)}%`;

  btnTUlt.disabled = !rageReady;
  btnTUlt.classList.toggle('ready', rageReady);

  waveBadge.textContent = game.endless ? `VÔ TẬN #${game.waveIndex + 1}` : `ĐỢT ${game.waveIndex + 1}/${WAVES.length}`;
  const rem = game.spawnQueue.length + game.enemies.filter((e) => e.state !== 'dead').length;
  enemyCountEl.textContent = `${rem} tên trộm`;
  scoreText.textContent = `${game.score.toLocaleString('vi-VN')} Đ`;

  if (game.combo >= 2) {
    comboBadge.classList.remove('hidden');
    comboBadge.classList.toggle('mega', game.combo >= 8);
    comboNum.textContent = `${game.combo}x`;
  } else {
    comboBadge.classList.add('hidden');
  }

  const bosses = game.enemies.filter((e) => e.type === 'boss' && e.state !== 'dead');
  if (bosses.length > 0) {
    const totalHp = bosses.reduce((s, b) => s + b.hp, 0);
    const totalMax = bosses.reduce((s, b) => s + b.maxHp, 0);
    bossBar.classList.remove('hidden');
    bossNameEl.textContent = bosses.length > 1 ? `🔥 SONG TRÙM BỐ GIÀ SẮT (x${bosses.length})` : `🔥 ${bosses[0].name}`;
    bossHpText.textContent = `${Math.ceil(totalHp)} / ${totalMax}`;
    bossHpFill.style.width = `${Math.max(0, (totalHp / totalMax) * 100)}%`;
  } else {
    bossBar.classList.add('hidden');
  }
}

function updatePopups(dt) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  for (let i = game.popups.length - 1; i >= 0; i--) {
    const pop = game.popups[i];
    pop.life -= dt;
    pop.y += pop.vy * dt;
    if (pop.life <= 0) {
      pop.el.remove();
      game.popups.splice(i, 1);
      continue;
    }
    projVec.set(pop.x, pop.y, pop.z).project(camera);
    const sx = (projVec.x * 0.5 + 0.5) * vw;
    const sy = (-projVec.y * 0.5 + 0.5) * vh;
    const alpha = Math.min(1, (pop.life / pop.maxLife) * 1.45);
    const sc = 0.85 + (1 - pop.life / pop.maxLife) * 0.35;
    pop.el.style.left = `${sx}px`;
    pop.el.style.top = `${sy}px`;
    pop.el.style.opacity = String(alpha);
    pop.el.style.transform = `translate(-50%, -50%) scale(${sc.toFixed(2)})`;
  }
}

// Main 60fps Game Loop
let lastTime = performance.now();
function animate(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  updateGame(dt);
  updatePopups(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
