import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const gltfLoader = new GLTFLoader();

function makeDollarTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a16207';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$', 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const dollarTex = makeDollarTexture();

// ==================== ARTICULATED 3D HULK ====================
export function createHulkMesh() {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.48, metalness: 0.06 });
  const skinDarkMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.55 });
  const skinLightMat = new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.4 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: '#7e22ce', roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.85 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
  const teethMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });

  // Ground Contact Shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.05, 20),
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.36, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  // Rage Aura Ring on ground (visible when rage full!)
  const rageRing = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.48, 28),
    new THREE.MeshBasicMaterial({
      color: '#4ade80',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  rageRing.rotation.x = -Math.PI / 2;
  rageRing.position.y = 0.06;
  root.add(rageRing);

  // Gamma Block Shield Dome
  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(1.65, 20, 16),
    new THREE.MeshBasicMaterial({
      color: '#60a5fa',
      transparent: true,
      opacity: 0,
      wireframe: true,
    })
  );
  shield.position.y = 1.65;
  bodyPivot.add(shield);

  // Legs
  function makeLeg(side) {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.42, 1.15, 0);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.65, 0.56), shortsMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    legPivot.add(thigh);

    const calf = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.65, 0.48), skinMat);
    calf.position.y = -0.78;
    calf.castShadow = true;
    legPivot.add(calf);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.24, 0.72), skinDarkMat);
    foot.position.set(0, -1.03, 0.12);
    foot.castShadow = true;
    legPivot.add(foot);
    return legPivot;
  }

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // Pelvis (Torn Purple Shorts Waist)
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.54, 0.78), shortsMat);
  pelvis.position.y = 1.25;
  pelvis.castShadow = true;
  bodyPivot.add(pelvis);

  // Upper Torso Pivot
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 1.5;
  bodyPivot.add(torsoPivot);

  // Broad Muscular Chest & Abs
  const abs = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.72, 0.76), skinMat);
  abs.position.y = 0.34;
  abs.castShadow = true;
  torsoPivot.add(abs);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(1.96, 1.0, 1.02), skinMat);
  chest.position.y = 1.02;
  chest.castShadow = true;
  torsoPivot.add(chest);

  // Sculpted Pecs & Trapezius
  for (const sx of [-0.46, 0.46]) {
    const pec = new THREE.Mesh(new THREE.SphereGeometry(0.44, 12, 10), skinLightMat);
    pec.scale.set(1.05, 0.85, 0.65);
    pec.position.set(sx, 1.05, 0.36);
    torsoPivot.add(pec);
  }
  const traps = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.95, 0.45, 10), skinDarkMat);
  traps.position.set(0, 1.62, -0.04);
  torsoPivot.add(traps);

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.02, 0.14);
  torsoPivot.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.8, 0.76), skinMat);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Spiky Hair
  const hairBase = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.28, 0.82), hairMat);
  hairBase.position.y = 0.42;
  headGroup.add(hairBase);
  for (const [hx, hz, rot] of [[-0.24, 0.1, 0.2], [0, 0.18, 0], [0.24, 0.1, -0.2], [-0.15, -0.18, -0.15], [0.15, -0.18, 0.15]]) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.38, 6), hairMat);
    spike.position.set(hx, 0.62, hz);
    spike.rotation.z = rot;
    headGroup.add(spike);
  }

  // Angry Brow & Glowing Eyes
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.18), skinDarkMat);
  brow.position.set(0, 0.18, 0.38);
  headGroup.add(brow);

  for (const ex of [-0.18, 0.18]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.09, 0.06), eyeMat);
    eye.position.set(ex, 0.06, 0.39);
    headGroup.add(eye);
  }

  // Roaring Gritted Mouth
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.08), new THREE.MeshBasicMaterial({ color: '#450a0a' }));
  mouth.position.set(0, -0.2, 0.38);
  headGroup.add(mouth);
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.09), teethMat);
  teeth.position.set(0, -0.16, 0.39);
  headGroup.add(teeth);

  // Massive Articulated Arms & Fists
  function makeArm(side) {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 1.18, 1.32, 0);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), skinLightMat);
    shoulder.castShadow = true;
    armPivot.add(shoulder);

    const bicep = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.56), skinMat);
    bicep.position.y = -0.44;
    bicep.castShadow = true;
    armPivot.add(bicep);

    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.72, 0.6), skinMat);
    forearm.position.set(0, -1.04, 0.08);
    forearm.castShadow = true;
    armPivot.add(forearm);

    // Oversized Smash Fist
    const fist = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 0.7), skinLightMat);
    fist.position.set(0, -1.52, 0.14);
    fist.castShadow = true;
    armPivot.add(fist);

    return armPivot;
  }

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torsoPivot.add(leftArm, rightArm);

  const fallbackGroup = new THREE.Group();
  bodyPivot.add(fallbackGroup);
  fallbackGroup.add(leftLeg, rightLeg, pelvis, torsoPivot);

  const handle = {
    root,
    bodyPivot,
    torsoPivot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shadow,
    rageRing,
    shield,
    materials: [skinMat, skinDarkMat, skinLightMat],
    isGLB: false,
    mixer: null,
    bones: null,
    glbRoot: null,
    fallbackGroup,
  };

let cachedHulkGLTF = null;
let hulkGLTFSubscribers = [];
let hulkLoadingStarted = false;

function ensureHulkGLTFLoaded(cb) {
  if (cachedHulkGLTF) {
    cb(cachedHulkGLTF);
    return;
  }
  hulkGLTFSubscribers.push(cb);
  if (hulkLoadingStarted) return;
  hulkLoadingStarted = true;
  gltfLoader.load(
    './hulk.glb',
    (gltf) => {
      cachedHulkGLTF = gltf;
      const subs = hulkGLTFSubscribers.splice(0, hulkGLTFSubscribers.length);
      for (const fn of subs) fn(gltf);
    },
    undefined,
    (err) => {
      console.warn('Could not load ./hulk.glb, keeping fallback 3D Hulk:', err);
      hulkLoadingStarted = false;
    }
  );
}

  // Load real rigged Sketchfab Hulk model (./hulk.glb) — cached after first load!
  ensureHulkGLTFLoaded((gltf) => {
    if (handle.isGLB) return;
    const model = gltf.scene;

    // Reset transform before measuring in case reused
    model.position.set(0, 0, 0);
    model.rotation.set(0, 0, 0);
    model.scale.setScalar(1);

    // Measure & normalize to heroic height (~3.95 units) grounded at y = 0
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);

    const targetHeight = 3.95;
    const scale = size.y > 0.001 ? targetHeight / size.y : 3.0;
    model.scale.setScalar(scale);

      // Re-measure after scaling so feet rest exactly on road (y = 0)
      const scaledBox = new THREE.Box3().setFromObject(model);
      const scaledCenter = new THREE.Vector3();
      scaledBox.getCenter(scaledCenter);
      model.position.x -= scaledCenter.x;
      model.position.z -= scaledCenter.z;
      model.position.y -= scaledBox.min.y;

      const glbMaterials = [];
      const bones = {};

      model.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = false;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of mats) {
            if (!mat) continue;
            // Slightly brighten albedo/roughness for crisp night-street readability
            if (typeof mat.roughness === 'number') mat.roughness = Math.min(mat.roughness, 0.72);
            if (!mat.emissive) mat.emissive = new THREE.Color('#000000');
            if (!glbMaterials.includes(mat)) glbMaterials.push(mat);
          }
        }
        if (obj.isBone || obj.name) {
          const nm = (obj.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          if (nm.includes('mixamorigspine1')) bones.spine1 = obj;
          else if (nm.includes('mixamorigspine2')) bones.spine2 = obj;
          else if (nm.includes('mixamorighead') && !nm.includes('top')) bones.head = obj;
          else if (nm.includes('mixamorigleftarm')) bones.leftArm = obj;
          else if (nm.includes('mixamorigleftforearm') && !nm.includes('roll')) bones.leftForeArm = obj;
          else if (nm.includes('mixamorigrightarm')) bones.rightArm = obj;
          else if (nm.includes('mixamorigrightforearm') && !nm.includes('roll')) bones.rightForeArm = obj;
          else if (nm.includes('mixamorigleftupleg')) bones.leftUpLeg = obj;
          else if (nm.includes('mixamorigleftleg')) bones.leftLeg = obj;
          else if (nm.includes('mixamorigrightupleg')) bones.rightUpLeg = obj;
          else if (nm.includes('mixamorigrightleg')) bones.rightLeg = obj;
          else if (nm.includes('mixamorighips')) bones.hips = obj;
        }
      });

      // Setup embedded idle animation mixer
      let mixer = null;
      if (gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(model);
        const idleClip =
          gltf.animations.find((a) => a.name.toLowerCase().includes('upright')) ||
          gltf.animations[0];
        const action = mixer.clipAction(idleClip);
        action.play();
      }

      const glbWrapper = new THREE.Group();
      glbWrapper.add(model);
      // Swap fallback procedural Hulk out cleanly
      fallbackGroup.visible = false;
      bodyPivot.add(glbWrapper);

      handle.isGLB = true;
      handle.mixer = mixer;
      handle.bones = bones;
      handle.glbRoot = glbWrapper;
      handle.materials = glbMaterials;
  });

  return handle;
}

// ==================== SUPERMAN 3D GLB + HEAT VISION ====================
let cachedSupermanGLTF = null;
let supermanGLTFSubscribers = [];
let supermanLoadingStarted = false;

function ensureSupermanGLTFLoaded(cb) {
  if (cachedSupermanGLTF) {
    cb(cachedSupermanGLTF);
    return;
  }
  supermanGLTFSubscribers.push(cb);
  if (supermanLoadingStarted) return;
  supermanLoadingStarted = true;
  gltfLoader.load(
    './superman_textured_rigged.glb',
    (gltf) => {
      cachedSupermanGLTF = gltf;
      const subs = supermanGLTFSubscribers.splice(0, supermanGLTFSubscribers.length);
      for (const fn of subs) fn(gltf);
    },
    undefined,
    (err) => {
      console.warn('Could not load ./superman_textured_rigged.glb:', err);
      supermanLoadingStarted = false;
    }
  );
}

export function createSupermanMesh() {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Ground Contact Shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 20),
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.34, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  // Blue-Gold Hero Rage Ring on ground
  const rageRing = new THREE.Mesh(
    new THREE.RingGeometry(1.08, 1.4, 28),
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  rageRing.rotation.x = -Math.PI / 2;
  rageRing.position.y = 0.06;
  root.add(rageRing);

  // Steel Shield Dome (Block)
  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(1.55, 20, 16),
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0,
      wireframe: true,
    })
  );
  shield.position.y = 1.65;
  bodyPivot.add(shield);

  // Dual Red Heat Vision Laser Beams (shoot straight along +Z in bodyPivot space!)
  const laserGroup = new THREE.Group();
  laserGroup.position.set(0, 2.95, 0.38);
  laserGroup.visible = false;
  const laserGeo = new THREE.CylinderGeometry(0.065, 0.11, 9.4, 8);
  laserGeo.rotateX(Math.PI / 2);
  laserGeo.translate(0, 0, 4.7);
  const laserMat = new THREE.MeshBasicMaterial({
    color: '#ef4444',
    transparent: true,
    opacity: 0.92,
  });
  const coreMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
  const coreGeo = new THREE.CylinderGeometry(0.025, 0.04, 9.4, 6);
  coreGeo.rotateX(Math.PI / 2);
  coreGeo.translate(0, 0, 4.7);
  for (const ex of [-0.11, 0.11]) {
    const outer = new THREE.Mesh(laserGeo, laserMat);
    outer.position.x = ex;
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.x = ex;
    laserGroup.add(outer, core);
  }
  bodyPivot.add(laserGroup);

  // Lightweight fallback Superman while GLB loads
  const fallbackGroup = new THREE.Group();
  const suitMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.45 });
  const capeMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.65, side: THREE.DoubleSide });
  const fbBody = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 0.65), suitMat);
  fbBody.position.y = 1.6;
  const fbHead = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 12), new THREE.MeshStandardMaterial({ color: '#f1c27d' }));
  fbHead.position.y = 2.65;
  const fbCape = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.85, 0.12), capeMat);
  fbCape.position.set(0, 1.45, -0.45);
  fbCape.rotation.x = 0.22;
  fallbackGroup.add(fbBody, fbHead, fbCape);
  bodyPivot.add(fallbackGroup);

  const handle = {
    heroType: 'superman',
    root,
    bodyPivot,
    torsoPivot: fallbackGroup,
    headGroup: fbHead,
    leftArm: null,
    rightArm: null,
    leftLeg: null,
    rightLeg: null,
    shadow,
    rageRing,
    shield,
    laserGroup,
    materials: [suitMat, capeMat],
    isGLB: false,
    mixer: null,
    bones: null,
    glbRoot: null,
    fallbackGroup,
  };

  ensureSupermanGLTFLoaded((gltf) => {
    if (handle.isGLB) return;
    // Use SkeletonUtils.clone so SkinnedMesh skeleton stays intact for 2-player Co-op
    const model = SkeletonUtils.clone(gltf.scene);
    model.position.set(0, 0, 0);
    model.rotation.set(0, 0, 0);
    model.scale.setScalar(1);

    const glbMaterials = [];
    const bones = {};

    // Load recovered full-color 1024x1024 Superman texture (fixes Sketchfab truncated PNG inside GLB)
    const supTex = new THREE.TextureLoader().load('./superman_tex.png');
    supTex.flipY = false;
    supTex.colorSpace = THREE.SRGBColorSpace;

    model.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (let i = 0; i < mats.length; i++) {
          const mat = mats[i] ? mats[i].clone() : null;
          if (!mat) continue;
          mat.map = supTex;
          mat.color.set('#ffffff');
          mat.needsUpdate = true;
          if (typeof mat.roughness === 'number') mat.roughness = Math.min(mat.roughness, 0.62);
          if (!mat.emissive) mat.emissive = new THREE.Color('#000000');
          if (Array.isArray(obj.material)) obj.material[i] = mat;
          else obj.material = mat;
          glbMaterials.push(mat);
        }
      }
      if (obj.isBone || obj.name) {
        const nm = (obj.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        if (nm.includes('basespine1')) bones.spine2 = obj;
        else if (nm.includes('basespine')) bones.spine1 = obj;
        else if (nm.includes('basehead')) bones.head = obj;
        else if (nm.includes('baseleftarm')) bones.leftArm = obj;
        else if (nm.includes('baseleftforearm')) bones.leftForeArm = obj;
        else if (nm.includes('baserightarm')) bones.rightArm = obj;
        else if (nm.includes('baserightforearm')) bones.rightForeArm = obj;
        else if (nm.includes('baseleftupleg')) bones.leftUpLeg = obj;
        else if (nm.includes('baseleftleg')) bones.leftLeg = obj;
        else if (nm.includes('baserightupleg')) bones.rightUpLeg = obj;
        else if (nm.includes('baserightleg')) bones.rightLeg = obj;
        else if (nm.includes('basehips')) bones.hips = obj;
        else if (nm.includes('basecapemid1')) bones.capeMid = obj;
        else if (nm.includes('basecapeleft1')) bones.capeLeft = obj;
        else if (nm.includes('basecaperight1')) bones.capeRight = obj;
      }
    });

    // Snapshot clean rest quaternions for every body bone (the GLB clips only animate the cape!)
    const bodyBoneKeys = [
      'hips', 'spine1', 'spine2', 'head',
      'leftArm', 'leftForeArm', 'rightArm', 'rightForeArm',
      'leftUpLeg', 'leftLeg', 'rightUpLeg', 'rightLeg',
    ];
    for (const k of bodyBoneKeys) {
      if (bones[k]) bones[k].userData.restQuat = bones[k].quaternion.clone();
    }

    // Setup calm upright heroic idle pose (EmoteHandsOnHips — no T-pose and no leaning back!)
    let mixer = null;
    if (gltf.animations && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(model);
      const idleClip =
        gltf.animations.find((a) => a.name === 'EmoteHandsOnHips') ||
        gltf.animations.find((a) => a.name === 'EmotePositive') ||
        gltf.animations[0];
      const action = mixer.clipAction(idleClip);
      action.timeScale = 0.25;
      action.play();
      mixer.update(0.2);
    }

    // Update world & skeleton matrices BEFORE measuring so FBX 0.01 scale node is accounted for!
    model.updateMatrixWorld(true);
    model.traverse((obj) => {
      if (obj.isSkinnedMesh && obj.skeleton) obj.skeleton.update();
    });

    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const targetHeight = 3.55;
    // Account for Sketchfab FBX 0.01cm->m scale node (size.y ~ 0.0203 -> scale ~ 175)
    const scale = size.y > 0.0001 ? targetHeight / size.y : 175;
    model.scale.setScalar(scale);

    model.updateMatrixWorld(true);
    model.traverse((obj) => {
      if (obj.isSkinnedMesh && obj.skeleton) obj.skeleton.update();
    });
    const scaledBox = new THREE.Box3().setFromObject(model);
    const scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);
    model.position.x -= scaledCenter.x;
    model.position.z -= scaledCenter.z;
    model.position.y -= scaledBox.min.y;

    const glbWrapper = new THREE.Group();
    glbWrapper.add(model);
    fallbackGroup.visible = false;
    bodyPivot.add(glbWrapper);

    // Align laser origin cleanly at eye height
    laserGroup.position.set(0, targetHeight * 0.87, 0.32);

    handle.isGLB = true;
    handle.mixer = mixer;
    handle.bones = bones;
    handle.glbRoot = glbWrapper;
    handle.materials = glbMaterials;
  });

  return handle;
}

// Preload rigged Superman GLB in background so switching heroes is instant
ensureSupermanGLTFLoaded(() => {});

// ==================== ARTICULATED 3D ROBBERS ====================
export function createEnemyMesh(type) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const configs = {
    mugger: { scale: 0.92, shirt: '#334155', beanie: '#0f172a', weapon: 'crowbar' },
    looter: { scale: 0.88, shirt: '#1e293b', beanie: '#111827', weapon: 'bag' },
    bruiser: { scale: 1.18, shirt: '#7f1d1d', beanie: '#dc2626', weapon: 'pipe' },
    bomber: { scale: 0.94, shirt: '#3f3f46', beanie: '#ea580c', weapon: 'bomb' },
    boss: { scale: 1.42, shirt: '#18181b', beanie: '#27272a', weapon: 'hammer' },
  };
  const cfg = configs[type] || configs.mugger;
  bodyPivot.scale.setScalar(cfg.scale);

  // Contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.75 * cfg.scale, 16),
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.34, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const shirtMat = new THREE.MeshStandardMaterial({ color: cfg.shirt, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#f1c27d', roughness: 0.65 });
  const maskMat = new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.8 });
  const beanieMat = new THREE.MeshStandardMaterial({ color: cfg.beanie, roughness: 0.75 });
  const flashMaterials = [shirtMat, pantsMat, skinMat];

  // Legs
  function makeLeg(side) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.24, 0.9, 0);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.9, 0.32), pantsMat);
    mesh.position.y = -0.45;
    mesh.castShadow = true;
    leg.add(mesh);
    return leg;
  }
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.05, 0.56), shirtMat);
  torso.position.y = 1.42;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Striped burglar bands for mugger & looter
  if (type === 'mugger' || type === 'looter') {
    const stripeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.8 });
    for (const sy of [1.22, 1.56]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.59), stripeMat);
      stripe.position.y = sy;
      bodyPivot.add(stripe);
    }
  }

  // Boss Armor Shoulder Pads & Gold Chain
  if (type === 'boss') {
    const armorMat = new THREE.MeshStandardMaterial({ color: '#52525b', metalness: 0.7, roughness: 0.3 });
    for (const sx of [-0.62, 0.62]) {
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), armorMat);
      pad.position.set(sx, 1.88, 0);
      pad.castShadow = true;
      bodyPivot.add(pad);
    }
    const chain = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.055, 8, 16, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.85, roughness: 0.2 })
    );
    chain.position.set(0, 1.72, 0.28);
    chain.rotation.z = Math.PI;
    bodyPivot.add(chain);
  }

  // Loot Sack on Looter's back
  if (type === 'looter') {
    const sack = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 12, 10),
      new THREE.MeshStandardMaterial({ map: dollarTex, roughness: 0.85 })
    );
    sack.scale.set(0.95, 1.15, 0.85);
    sack.position.set(0, 1.55, -0.48);
    sack.castShadow = true;
    bodyPivot.add(sack);
  }

  // Head + Beanie + Domino Mask
  const head = new THREE.Group();
  head.position.set(0, 2.26, 0);
  bodyPivot.add(head);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), skinMat);
  headMesh.castShadow = true;
  head.add(headMesh);

  const beanie = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    beanieMat
  );
  beanie.position.y = 0.05;
  head.add(beanie);

  const mask = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.24), maskMat);
  mask.position.set(0, 0.02, 0.24);
  head.add(mask);

  const eyeColor = type === 'boss' ? '#facc15' : '#ffffff';
  const eyeM = new THREE.MeshBasicMaterial({ color: eyeColor });
  for (const ex of [-0.12, 0.12]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.04), eyeM);
    eye.position.set(ex, 0.02, 0.36);
    head.add(eye);
  }

  // Arms + Weapons
  function makeArm(side) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.58, 1.82, 0);
    const limb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.82, 0.28), shirtMat);
    limb.position.y = -0.34;
    limb.castShadow = true;
    arm.add(limb);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), skinMat);
    hand.position.y = -0.78;
    arm.add(hand);
    return arm;
  }
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyPivot.add(leftArm, rightArm);

  // Attach 3D weapon to right arm
  if (cfg.weapon === 'crowbar') {
    const barMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.75, roughness: 0.3 });
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.15, 8), barMat);
    bar.position.set(0, -0.82, 0.42);
    bar.rotation.x = Math.PI / 2.2;
    rightArm.add(bar);
    const hook = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.26), barMat);
    hook.position.set(0, -0.72, 0.96);
    rightArm.add(hook);
  } else if (cfg.weapon === 'pipe') {
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 1.4, 8),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.8, roughness: 0.25 })
    );
    pipe.position.set(0, -0.8, 0.55);
    pipe.rotation.x = Math.PI / 2.3;
    rightArm.add(pipe);
  } else if (cfg.weapon === 'bomb') {
    const b = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 10),
      new THREE.MeshStandardMaterial({ color: '#18181b', metalness: 0.4, roughness: 0.4 })
    );
    b.position.set(0, -0.85, 0.2);
    rightArm.add(b);
    const spark = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#f97316' })
    );
    spark.position.set(0, -0.62, 0.22);
    rightArm.add(spark);
  } else if (cfg.weapon === 'hammer') {
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 1.65, 8),
      new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85 })
    );
    handle.position.set(0, -0.85, 0.65);
    handle.rotation.x = Math.PI / 2.3;
    rightArm.add(handle);
    const headBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.45, 0.45),
      new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.8, roughness: 0.25 })
    );
    headBlock.position.set(0, -0.68, 1.38);
    headBlock.castShadow = true;
    rightArm.add(headBlock);
  }

  // Danger Windup Indicator (!) floating above head
  const alertMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshBasicMaterial({ color: '#ef4444' })
  );
  alertMesh.position.set(0, 3.05, 0);
  alertMesh.visible = false;
  bodyPivot.add(alertMesh);

  // Small 3D overhead HP bar for non-boss enemies
  const hpGroup = new THREE.Group();
  hpGroup.position.set(0, 2.85 * cfg.scale, 0);
  hpGroup.visible = false;
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 0.16),
    new THREE.MeshBasicMaterial({ color: '#0f172a', side: THREE.DoubleSide })
  );
  const hpFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.24, 0.11),
    new THREE.MeshBasicMaterial({ color: '#ef4444', side: THREE.DoubleSide })
  );
  hpFill.position.z = 0.01;
  hpGroup.add(hpBg, hpFill);
  root.add(hpGroup);

  return {
    root,
    bodyPivot,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shadow,
    alertMesh,
    hpGroup,
    hpFill,
    flashMaterials,
    baseColors: flashMaterials.map((m) => m.color.clone()),
  };
}

// ==================== 3D PICKUPS ====================
export function createPickupMesh(kind) {
  const group = new THREE.Group();
  const glow = new THREE.Mesh(
    new THREE.RingGeometry(0.35, 0.56, 18),
    new THREE.MeshBasicMaterial({
      color: kind === 'food' ? '#fb923c' : kind === 'gamma' ? '#a855f7' : '#facc15',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.05;
  group.add(glow);

  const item = new THREE.Group();
  item.position.y = 0.65;
  group.add(item);

  if (kind === 'food') {
    const meat = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 12, 10),
      new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.45 })
    );
    meat.scale.set(1.25, 0.85, 0.85);
    item.add(meat);
    const bone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.42, 8),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 })
    );
    bone.rotation.z = Math.PI / 2;
    bone.position.x = 0.42;
    item.add(bone);
  } else if (kind === 'gamma') {
    const vial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.62, 12),
      new THREE.MeshStandardMaterial({
        color: '#22c55e',
        emissive: new THREE.Color('#22c55e'),
        emissiveIntensity: 0.9,
        roughness: 0.2,
      })
    );
    item.add(vial);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.14, 12),
      new THREE.MeshStandardMaterial({ color: '#a855f7', metalness: 0.6 })
    );
    cap.position.y = 0.36;
    item.add(cap);
  } else {
    const stack = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.24, 0.42),
      new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.6 })
    );
    item.add(stack);
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.26, 0.44),
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 })
    );
    item.add(band);
  }

  return { group, item };
}

// ==================== 3D BOMB PROJECTILE ====================
export function createBombMesh() {
  const group = new THREE.Group();
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 12),
    new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.4, metalness: 0.4 })
  );
  sphere.castShadow = true;
  group.add(sphere);

  const fuse = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshBasicMaterial({ color: '#f97316' })
  );
  fuse.position.set(0.12, 0.28, 0);
  group.add(fuse);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.95, 20),
    new THREE.MeshBasicMaterial({
      color: '#f97316',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  return { group, fuse, ring };
}
