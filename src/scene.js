import * as THREE from 'three';

function makeCanvasTexture(width, height, drawFn) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoadTexture() {
  const tex = makeCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#1f2533';
    ctx.fillRect(0, 0, w, h);
    // Subtle asphalt grain
    for (let i = 0; i < 4200; i++) {
      const gx = Math.random() * w;
      const gy = Math.random() * h;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(gx, gy, 2, 2);
    }
    // Yellow dashed center divider
    ctx.fillStyle = '#eab308';
    for (let x = 24; x < w; x += 128) {
      ctx.fillRect(x, h * 0.5 - 8, 76, 16);
    }
    // White edge lines
    ctx.fillStyle = 'rgba(226, 232, 240, 0.32)';
    ctx.fillRect(0, 14, w, 6);
    ctx.fillRect(0, h - 20, w, 6);
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(4, 1);
  return tex;
}

function createSidewalkTexture() {
  const tex = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 5;
    for (let x = 0; x <= w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 2);
  return tex;
}

function createSignTexture(text, bg, border, fg) {
  return makeCanvasTexture(512, 112, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = border;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = fg;
    ctx.font = '900 44px Nunito, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 2);
  });
}

function createWindowFacadeTexture(baseColor) {
  return makeCanvasTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, w, h);
    for (let y = 22; y < h - 30; y += 34) {
      for (let x = 18; x < w - 20; x += 36) {
        const r = Math.random();
        if (r > 0.32) {
          ctx.fillStyle = r > 0.65 ? '#fde047' : '#38bdf8';
          ctx.globalAlpha = 0.55 + Math.random() * 0.35;
          ctx.fillRect(x, y, 20, 22);
        } else {
          ctx.fillStyle = '#0f172a';
          ctx.globalAlpha = 0.8;
          ctx.fillRect(x, y, 20, 22);
        }
      }
    }
    ctx.globalAlpha = 1;
  });
}

export function createCraterTexture() {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    ctx.clearRect(0, 0, w, h);
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 118);
    grad.addColorStop(0, 'rgba(5, 9, 18, 0.88)');
    grad.addColorStop(0.45, 'rgba(15, 23, 42, 0.45)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 118, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(2, 6, 23, 0.92)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2 + 0.15;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang) * 56, cy + Math.sin(ang) * 56);
      ctx.lineTo(cx + Math.cos(ang + 0.22) * 112, cy + Math.sin(ang + 0.22) * 112);
      ctx.stroke();
    }
  });
}

export function buildArenaScene(canvas) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0c1428');
  scene.fog = new THREE.Fog('#0c1428', 32, 66);

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);
  camera.position.set(0, 10.5, 16.5);
  camera.lookAt(0, 1.5, 0);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  // Lighting: Twilight superhero city vibe
  const hemi = new THREE.HemisphereLight('#93c5fd', '#1e293b', 0.95);
  scene.add(hemi);

  const moonLight = new THREE.DirectionalLight('#e0f2fe', 1.45);
  moonLight.position.set(12, 22, 14);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048);
  moonLight.shadow.camera.near = 2;
  moonLight.shadow.camera.far = 55;
  const d = 22;
  moonLight.shadow.camera.left = -d;
  moonLight.shadow.camera.right = d;
  moonLight.shadow.camera.top = d;
  moonLight.shadow.camera.bottom = -d;
  moonLight.shadow.bias = -0.0005;
  scene.add(moonLight);

  // Subtle emerald rim light from front-left to make Hulk pop
  const rimLight = new THREE.DirectionalLight('#86efac', 0.45);
  rimLight.position.set(-14, 7, 10);
  scene.add(rimLight);

  // Playable Asphalt Street
  const roadGeo = new THREE.PlaneGeometry(52, 11.2);
  const roadMat = new THREE.MeshStandardMaterial({
    map: createRoadTexture(),
    roughness: 0.88,
    metalness: 0.08,
  });
  const road = new THREE.Mesh(roadGeo, roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0, 0.8);
  road.receiveShadow = true;
  scene.add(road);

  // Raised Sidewalk & Curb
  const sidewalkTex = createSidewalkTexture();
  const sidewalk = new THREE.Mesh(
    new THREE.BoxGeometry(56, 0.36, 7.5),
    new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.85 })
  );
  sidewalk.position.set(0, 0.16, -8.3);
  sidewalk.receiveShadow = true;
  scene.add(sidewalk);

  const curb = new THREE.Mesh(
    new THREE.BoxGeometry(56, 0.38, 0.42),
    new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.75 })
  );
  curb.position.set(0, 0.17, -4.65);
  curb.receiveShadow = true;
  curb.castShadow = true;
  scene.add(curb);

  // Foreground dark curb frame
  const frontCurb = new THREE.Mesh(
    new THREE.BoxGeometry(56, 0.4, 3.0),
    new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 })
  );
  frontCurb.position.set(0, 0.12, 7.8);
  frontCurb.receiveShadow = true;
  scene.add(frontCurb);

  // === METRO BANK (Center-Left Landmark) ===
  const bankGroup = new THREE.Group();
  bankGroup.position.set(-4.5, 0.34, -10.4);

  const bankBody = new THREE.Mesh(
    new THREE.BoxGeometry(11.5, 7.2, 4.6),
    new THREE.MeshStandardMaterial({ color: '#243247', roughness: 0.75 })
  );
  bankBody.position.y = 3.6;
  bankBody.castShadow = true;
  bankBody.receiveShadow = true;
  bankGroup.add(bankBody);

  const bankRoof = new THREE.Mesh(
    new THREE.BoxGeometry(12.2, 0.65, 5.2),
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.6 })
  );
  bankRoof.position.y = 7.35;
  bankGroup.add(bankRoof);

  // 4 Marble Bank Columns
  const colMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.55 });
  for (const cx of [-4.4, -2.0, 2.0, 4.4]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 6.8, 12), colMat);
    col.position.set(cx, 3.4, 2.45);
    col.castShadow = true;
    bankGroup.add(col);
  }

  // Open Vault Doorway
  const doorVoid = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 3.8, 0.4),
    new THREE.MeshStandardMaterial({ color: '#050811', roughness: 0.9 })
  );
  doorVoid.position.set(0, 1.9, 2.18);
  bankGroup.add(doorVoid);

  // Bank Illuminated Sign
  const bankSign = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 1.45, 0.25),
    new THREE.MeshStandardMaterial({
      map: createSignTexture('NGÂN HÀNG METRO', '#0f172a', '#facc15', '#fde047'),
      emissive: new THREE.Color('#854d0e'),
      emissiveIntensity: 0.5,
      roughness: 0.4,
    })
  );
  bankSign.position.set(0, 5.6, 2.45);
  bankGroup.add(bankSign);

  // Flashing Red Bank Alarm Beacon!
  const sirenMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: new THREE.Color('#ef4444'),
    emissiveIntensity: 2.2,
  });
  const sirenBulb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 12), sirenMat);
  sirenBulb.position.set(4.5, 5.8, 2.6);
  bankGroup.add(sirenBulb);

  const sirenLight = new THREE.PointLight('#ef4444', 5.5, 14);
  sirenLight.position.set(4.5, 5.8, 3.4);
  bankGroup.add(sirenLight);

  scene.add(bankGroup);

  // === RIGHT STOREFRONT (SIÊU THỊ ĐÊM 24H) ===
  const shopGroup = new THREE.Group();
  shopGroup.position.set(9.2, 0.34, -10.5);

  const shopBody = new THREE.Mesh(
    new THREE.BoxGeometry(9.6, 5.8, 4.4),
    new THREE.MeshStandardMaterial({ color: '#1b273d', roughness: 0.8 })
  );
  shopBody.position.y = 2.9;
  shopBody.castShadow = true;
  shopGroup.add(shopBody);

  const shopSign = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 1.3, 0.25),
    new THREE.MeshStandardMaterial({
      map: createSignTexture('SIÊU THỊ ĐÊM 24H', '#0c1a2e', '#38bdf8', '#7dd3fc'),
      emissive: new THREE.Color('#0284c7'),
      emissiveIntensity: 0.55,
    })
  );
  shopSign.position.set(0, 4.4, 2.3);
  shopGroup.add(shopSign);

  const windowGlow = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: new THREE.Color('#0ea5e9'),
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });
  for (const wx of [-2.2, 2.2]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 0.2), windowGlow);
    win.position.set(wx, 1.8, 2.22);
    shopGroup.add(win);
  }
  scene.add(shopGroup);

  // === BACKGROUND CITY SKYLINE ===
  const towerSpecs = [
    [-21, 13, -15, 6.5, '#131d33'],
    [-14, 16, -17, 7.2, '#17233d'],
    [-2, 18, -19, 8.0, '#10192b'],
    [8, 15, -18, 7.0, '#182642'],
    [19, 17, -15, 6.8, '#131d33'],
    [26, 12, -13, 6.2, '#19253d'],
  ];
  for (const [tx, th, tz, tw, col] of towerSpecs) {
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(tw, th, tw * 0.75),
      new THREE.MeshStandardMaterial({
        map: createWindowFacadeTexture(col),
        roughness: 0.85,
      })
    );
    tower.position.set(tx, th / 2, tz);
    scene.add(tower);
  }

  // Glowing Moon in Night Sky
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 20, 20),
    new THREE.MeshBasicMaterial({ color: '#fef9c3' })
  );
  moon.position.set(18, 15.5, -28);
  scene.add(moon);

  // === STREETLAMPS ===
  const lampLights = [];
  for (const lx of [-13.5, 1.8, 15.5]) {
    const lamp = new THREE.Group();
    lamp.position.set(lx, 0.34, -5.2);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.16, 6.2, 8),
      new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.6, roughness: 0.4 })
    );
    pole.position.y = 3.1;
    pole.castShadow = true;
    lamp.add(pole);

    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.16, 1.6),
      new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.6 })
    );
    arm.position.set(0, 6.1, 0.75);
    lamp.add(arm);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 10),
      new THREE.MeshBasicMaterial({ color: '#fef08a' })
    );
    bulb.position.set(0, 5.92, 1.4);
    lamp.add(bulb);

    const pLight = new THREE.PointLight('#fef08a', 4.5, 16, 1.4);
    pLight.position.set(0, 5.4, 1.4);
    lamp.add(pLight);
    lampLights.push(pLight);

    scene.add(lamp);
  }

  // === ROBBER GETAWAY VAN (Sidewalk prop on far left) ===
  const van = new THREE.Group();
  van.position.set(-16.2, 0.34, -6.5);
  van.rotation.y = 0.28;
  const vanBody = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 1.85, 2.0),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55, metalness: 0.3 })
  );
  vanBody.position.y = 1.25;
  vanBody.castShadow = true;
  van.add(vanBody);
  const vanWindshield = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.75, 1.65),
    new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.2, metalness: 0.5 })
  );
  vanWindshield.position.set(2.1, 1.55, 0);
  van.add(vanWindshield);
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.9 });
  for (const [wx, wz] of [[-1.3, 1.0], [1.3, 1.0], [-1.3, -1.0], [1.3, -1.0]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.28, 12), wheelMat);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(wx, 0.45, wz);
    van.add(wheel);
  }
  scene.add(van);

  // Wooden crates & street bollards on right sidewalk
  const crateMat = new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.85 });
  for (const [cx, cz, s] of [[16.2, -6.2, 1.15], [17.4, -6.5, 0.9], [16.5, -6.3, 0.82]]) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateMat);
    crate.position.set(cx, 0.34 + s / 2 + (s === 0.82 ? 1.15 : 0), cz);
    crate.rotation.y = cx * 0.4;
    crate.castShadow = true;
    scene.add(crate);
  }

  // Dynamic Hulk Gamma Aura Light
  const hulkLight = new THREE.PointLight('#4ade80', 0, 8);
  hulkLight.position.set(0, 2, 0);
  scene.add(hulkLight);

  function updateEnvironment(time, hulkPos, rageReady) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 9.5);
    sirenLight.intensity = 2.5 + pulse * 8.5;
    sirenMat.emissiveIntensity = 1.0 + pulse * 2.5;
    hulkLight.position.set(hulkPos.x, hulkPos.y + 3.2, hulkPos.z + 2.8);
    hulkLight.intensity = rageReady ? 6.5 + Math.sin(time * 10) * 1.5 : 4.2;
  }

  return {
    scene,
    camera,
    renderer,
    updateEnvironment,
    craterTex: createCraterTexture(),
  };
}
