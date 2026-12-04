import * as THREE from 'three';
import { getMaterials } from './materials.js';

export function createLogMesh(itemType = 'rawLogs') {
  const mats = getMaterials();
  const group = new THREE.Group();

  if (itemType === 'rawLogs' || itemType === 'peeledLogs') {
    const bodyMat = itemType === 'rawLogs' ? mats.barkBrown : mats.peeledWood;
    const cylGeo = new THREE.CylinderGeometry(0.19, 0.19, 1.2, 10);
    cylGeo.rotateZ(Math.PI / 2);
    const body = new THREE.Mesh(cylGeo, [bodyMat, mats.woodEnd, mats.woodEnd]);
    body.castShadow = true;
    group.add(body);
  } else if (itemType === 'cants') {
    const cantGeo = new THREE.BoxGeometry(1.18, 0.3, 0.32);
    const mesh = new THREE.Mesh(cantGeo, mats.cantOrange);
    mesh.castShadow = true;
    group.add(mesh);
  } else if (itemType === 'roughPlanks' || itemType === 'smoothLumber') {
    const mat = itemType === 'smoothLumber' ? mats.smoothPlank : mats.roughPlank;
    for (let i = 0; i < 3; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.085, 0.36), mat);
      plank.position.y = (i - 1) * 0.1;
      plank.castShadow = true;
      group.add(plank);
    }
  }
  return group;
}

const BIOME_PALETTES = {
  pine: [0x1f7a34, 0x2b9e3f, 0x3cc454, 0x52db68],
  oak: [0xc9481c, 0xe86c1a, 0xf59f00, 0xffc038],
  redwood: [0x145a38, 0x1c754a, 0x289660, 0x3ab579],
  golden: [0xc77d0a, 0xe69912, 0xfab005, 0xffe066],
};

const biomeMatCache = {};
function getBiomeMats(biome) {
  if (!biomeMatCache[biome]) {
    const cols = BIOME_PALETTES[biome] || BIOME_PALETTES.pine;
    biomeMatCache[biome] = cols.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, flatShading: true })
    );
  }
  return biomeMatCache[biome];
}

export function createOpenWorldTree(biome = 'pine', scaleVar = 1.0) {
  const mats = getMaterials();
  const root = new THREE.Group();
  const bMats = getBiomeMats(biome);

  // Ringed tree stump
  const stumpRadius = biome === 'redwood' ? 0.52 : 0.36;
  const stump = new THREE.Mesh(
    new THREE.CylinderGeometry(stumpRadius * 0.85, stumpRadius * 1.12, 0.42, 9),
    [mats.barkBrown, mats.woodEnd, mats.barkBrown]
  );
  stump.position.y = 0.21;
  stump.castShadow = true;
  stump.receiveShadow = true;
  root.add(stump);

  const crownPivot = new THREE.Group();
  crownPivot.position.y = 0.25;

  if (biome === 'oak') {
    // Broad Autumn Oak with sculptural foliage spheres
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.38, 2.2, 8), mats.barkBrown);
    trunk.position.y = 1.05;
    trunk.castShadow = true;
    crownPivot.add(trunk);

    const puffs = [
      [0, 2.75, 0, 1.45, bMats[1]],
      [-0.85, 2.35, 0.45, 1.05, bMats[0]],
      [0.85, 2.45, -0.35, 1.1, bMats[2]],
      [0.2, 3.45, 0.2, 1.05, bMats[3]],
    ];
    puffs.forEach(([px, py, pz, r, m]) => {
      const sp = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), m);
      sp.position.set(px, py, pz);
      sp.castShadow = true;
      crownPivot.add(sp);
    });
  } else {
    // Tall Majestic Evergreen / Redwood / Golden Conifer
    const isRedwood = biome === 'redwood';
    const hMult = isRedwood ? 1.42 : 1.08;
    const wMult = isRedwood ? 1.25 : 1.0;

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22 * wMult, 0.34 * wMult, 1.8 * hMult, 8),
      mats.barkBrown
    );
    trunk.position.y = 0.85 * hMult;
    trunk.castShadow = true;
    crownPivot.add(trunk);

    const tiers = [
      [1.55 * wMult, 2.0 * hMult, 1.75 * hMult, bMats[0]],
      [1.3 * wMult, 1.85 * hMult, 2.85 * hMult, bMats[1]],
      [1.02 * wMult, 1.7 * hMult, 3.85 * hMult, bMats[2]],
      [0.72 * wMult, 1.45 * hMult, 4.75 * hMult, bMats[3]],
    ];
    tiers.forEach(([rad, ht, py, m]) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(rad, ht, 9), m);
      cone.position.y = py;
      cone.castShadow = true;
      crownPivot.add(cone);
    });
  }

  root.scale.setScalar(scaleVar);
  root.add(crownPivot);
  root.userData = { crownPivot, stump };
  return root;
}

export function createForestTree(speciesColors = { colorBottom: 0x2b9e3f, colorMid: 0x37b84d, colorTop: 0x4ad65f }) {
  const mats = getMaterials();
  const root = new THREE.Group();

  const stump = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.3, 0.28, 7),
    [mats.barkBrown, mats.woodEnd, mats.barkBrown]
  );
  stump.position.y = 0.14;
  stump.castShadow = true;
  root.add(stump);

  const crownPivot = new THREE.Group();
  crownPivot.position.y = 0.15;

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.1, 7), mats.barkBrown);
  trunk.position.y = 0.52;
  trunk.castShadow = true;
  crownPivot.add(trunk);

  const matB = new THREE.MeshStandardMaterial({ color: speciesColors.colorBottom, roughness: 0.8, flatShading: true });
  const matM = new THREE.MeshStandardMaterial({ color: speciesColors.colorMid, roughness: 0.8, flatShading: true });
  const matT = new THREE.MeshStandardMaterial({ color: speciesColors.colorTop, roughness: 0.8, flatShading: true });

  const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.45, 8), matB);
  c1.position.y = 1.4;
  c1.castShadow = true;
  crownPivot.add(c1);

  const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.35, 8), matM);
  c2.position.y = 2.25;
  c2.castShadow = true;
  crownPivot.add(c2);

  const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.15, 8), matT);
  c3.position.y = 3.0;
  c3.castShadow = true;
  crownPivot.add(c3);

  root.add(crownPivot);
  root.userData = { crownPivot, stump, matB, matM, matT };
  return root;
}

export function createMountainPeak(radius = 28, height = 46, hasSnow = true) {
  const mats = getMaterials();
  const group = new THREE.Group();

  const base = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 7), mats.mountainDark);
  base.position.y = height / 2 - 1;
  group.add(base);

  if (hasSnow) {
    const capH = height * 0.36;
    const capR = radius * 0.37;
    const snow = new THREE.Mesh(new THREE.ConeGeometry(capR, capH, 7), mats.snowWhite);
    snow.position.y = height - capH / 2 - 0.8;
    snow.rotation.y = 0.02;
    group.add(snow);
  }
  return group;
}

export function createCloudCluster() {
  const mats = getMaterials();
  const group = new THREE.Group();
  const blobs = [
    [0, 0, 0, 3.8],
    [-3.2, -0.4, 0.5, 2.7],
    [3.4, -0.3, -0.4, 2.9],
    [1.2, 0.9, 1.1, 2.5],
  ];
  blobs.forEach(([x, y, z, r]) => {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mats.cloudWhite);
    m.position.set(x, y, z);
    m.scale.y = 0.58;
    group.add(m);
  });
  return group;
}

export function createWoodenBridge(width = 8.5, length = 16) {
  const mats = getMaterials();
  const group = new THREE.Group();

  // Heavy timber deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.42, length), mats.bridgePlank);
  deck.position.y = 0.38;
  deck.receiveShadow = true;
  deck.castShadow = true;
  group.add(deck);

  // Plank slats & side railings
  const plankCount = Math.floor(length / 1.1);
  for (let i = 0; i < plankCount; i++) {
    const z = -length / 2 + 0.6 + i * 1.1;
    const slat = new THREE.Mesh(new THREE.BoxGeometry(width - 0.3, 0.08, 0.78), mats.fenceWood);
    slat.position.set(0, 0.62, z);
    slat.receiveShadow = true;
    group.add(slat);
  }

  for (const sx of [-width / 2 + 0.25, width / 2 - 0.25]) {
    for (let pz = -length / 2 + 0.8; pz <= length / 2 - 0.5; pz += 2.8) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.2, 0.28), mats.barkBrown);
      post.position.set(sx, 0.65, pz);
      post.castShadow = true;
      group.add(post);
    }
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, length), mats.fenceWood);
    railTop.position.set(sx, 1.62, 0);
    railTop.castShadow = true;
    group.add(railTop);

    const railMid = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, length), mats.fenceWood);
    railMid.position.set(sx, 1.12, 0);
    group.add(railMid);
  }

  return group;
}

export function createStreetLamp() {
  const mats = getMaterials();
  const group = new THREE.Group();

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 4.6, 8), mats.steelDark);
  pole.position.y = 2.3;
  pole.castShadow = true;
  group.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.12), mats.steelDark);
  arm.position.set(0.48, 4.52, 0);
  group.add(arm);

  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), mats.lampGlow);
  lantern.position.set(0.95, 4.32, 0);
  group.add(lantern);

  group.userData = { lantern };
  return group;
}

export function createBoulderCluster(scale = 1.0) {
  const mats = getMaterials();
  const group = new THREE.Group();
  const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15 * scale, 0), mats.rockGrey);
  r1.position.set(0, 0.55 * scale, 0);
  r1.scale.y = 0.72;
  r1.castShadow = true;
  r1.receiveShadow = true;
  group.add(r1);

  const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72 * scale, 0), mats.rockGrey);
  r2.position.set(0.9 * scale, 0.35 * scale, 0.45 * scale);
  r2.castShadow = true;
  group.add(r2);
  return group;
}

export function createSawmillRoofStructure() {
  const mats = getMaterials();
  const group = new THREE.Group();

  // Grand industrial steel columns along factory sides so camera still sees inside clearly!
  for (const sx of [-12.4, 9.4]) {
    for (let sz = 1.5; sz <= 28.5; sz += 6.75) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 6.2, 0.42), mats.steelDark);
      col.position.set(sx, 3.1, sz);
      col.castShadow = true;
      group.add(col);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.45, 29.0), mats.wallTrimRed);
    beam.position.set(sx, 6.2, 15.0);
    group.add(beam);
  }

  // Open steel roof trusses overhead (lets sunlight shine through while framing 3D factory!)
  for (let sz = 1.5; sz <= 28.5; sz += 6.75) {
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(22.4, 0.32, 0.32), mats.steelDark);
    crossBeam.position.set(-1.5, 6.35, sz);
    crossBeam.castShadow = true;
    group.add(crossBeam);
  }

  // Tall Industrial Brick & Steel Smokestack at North-East Factory Corner!
  const chimneyBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.5, 2.2), mats.wallTrimRed);
  chimneyBase.position.set(11.4, 1.75, 1.2);
  chimneyBase.castShadow = true;
  group.add(chimneyBase);

  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.85, 11.5, 12), mats.steelDark);
  stack.position.set(11.4, 8.5, 1.2);
  stack.castShadow = true;
  group.add(stack);

  const chimneyTip = new THREE.Object3D();
  chimneyTip.position.set(11.4, 14.5, 1.2);
  group.add(chimneyTip);

  group.userData = { chimneyTip };
  return group;
}

export function createWorker(role = 'arcadeHelper') {
  const mats = getMaterials();
  const group = new THREE.Group();

  const isArcade = role === 'arcadeHelper';
  const skinMat = isArcade ? mats.skinYellow : mats.skinWarm;
  const shirtMat =
    role === 'lumberjack' || role === 'foreman'
      ? mats.vestOrange
      : role === 'planter'
      ? mats.shirtGreen
      : mats.shirtBlue;
  const hatMat =
    role === 'arcadeHelper'
      ? mats.helmetBlue
      : role === 'operator'
      ? mats.helmetGreen
      : mats.helmetYellow;

  const legGeo = new THREE.CapsuleGeometry(0.11, 0.3, 4, 6);
  const leftLeg = new THREE.Mesh(legGeo, mats.steelDark);
  leftLeg.position.set(-0.14, 0.25, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, mats.steelDark);
  rightLeg.position.set(0.14, 0.25, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.23, 0.36, 4, 8), shirtMat);
  torso.position.y = 0.68;
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), skinMat);
  head.position.y = 1.15;
  head.castShadow = true;
  group.add(head);

  const hatDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hatMat
  );
  hatDome.position.y = 1.2;
  group.add(hatDome);

  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 12), hatMat);
  hatBrim.position.set(0, 1.2, 0.04);
  group.add(hatBrim);

  const armGeo = new THREE.CapsuleGeometry(0.08, 0.3, 4, 6);
  const leftArm = new THREE.Mesh(armGeo, skinMat);
  leftArm.position.set(-0.29, 0.74, 0.08);
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, skinMat);
  rightArm.position.set(0.29, 0.74, 0.08);
  group.add(rightArm);

  let toolPivot = null;
  if (role === 'lumberjack' || role === 'foreman') {
    toolPivot = new THREE.Group();
    toolPivot.position.set(0.29, 0.76, 0.15);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.68, 6), mats.fenceWood);
    handle.rotation.x = Math.PI / 3;
    handle.position.set(0, 0.15, 0.2);
    toolPivot.add(handle);
    const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.28), mats.hubSilver);
    axeHead.position.set(0, 0.34, 0.44);
    toolPivot.add(axeHead);
    group.add(toolPivot);
  }

  const stackRoot = new THREE.Group();
  stackRoot.position.set(0, 0.58, -0.34);
  group.add(stackRoot);

  group.userData = { leftLeg, rightLeg, leftArm, rightArm, toolPivot, stackRoot };
  return group;
}

export function createRedTractor() {
  const mats = getMaterials();
  const root = new THREE.Group();

  // Heavy Open-World Harvester Red Tractor with ROPS cage & Twin Headlights!
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.66, 2.35), mats.tractorRed);
  chassis.position.set(0, 0.72, 0);
  chassis.castShadow = true;
  root.add(chassis);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 1.25), mats.tractorRed);
  hood.position.set(0, 1.1, 0.52);
  hood.castShadow = true;
  root.add(hood);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.46, 0.08), mats.hubSilver);
  grille.position.set(0, 1.08, 1.16);
  root.add(grille);

  // Twin Front Headlight Pods + Real SpotLight!
  for (const hx of [-0.34, 0.34]) {
    const pod = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), mats.lampGlow);
    pod.position.set(hx, 1.22, 1.17);
    root.add(pod);
  }

  const headlight = new THREE.SpotLight(0xfff4cc, 0, 34, Math.PI / 4.2, 0.45, 1.2);
  headlight.position.set(0, 1.45, 1.2);
  const hlTarget = new THREE.Object3D();
  hlTarget.position.set(0, 0.2, 14.0);
  root.add(hlTarget);
  headlight.target = hlTarget;
  root.add(headlight);

  // ROPS Rollbar Canopy Frame
  for (const rx of [-0.56, 0.56]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.25, 6), mats.steelDark);
    post.position.set(rx, 1.65, -0.78);
    root.add(post);
  }
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.1, 0.85), mats.tractorRed);
  topBar.position.set(0, 2.28, -0.62);
  topBar.castShadow = true;
  root.add(topBar);

  // Mudguards
  const fenderGeo = new THREE.BoxGeometry(0.42, 0.16, 1.15);
  for (const fx of [-0.8, 0.8]) {
    const fender = new THREE.Mesh(fenderGeo, mats.tractorRed);
    fender.position.set(fx, 1.14, -0.58);
    fender.castShadow = true;
    root.add(fender);
  }

  // Exhaust stack
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.85, 8), mats.hubSilver);
  exhaust.position.set(-0.36, 1.68, 0.68);
  root.add(exhaust);

  const exhaustTip = new THREE.Object3D();
  exhaustTip.position.set(-0.36, 2.15, 0.68);
  root.add(exhaustTip);

  // Steering wheel
  const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 6, 14), mats.tireBlack);
  wheelRing.position.set(0, 1.54, -0.15);
  wheelRing.rotation.x = Math.PI / 2 - 0.45;
  root.add(wheelRing);

  function makeWheel(radius, width) {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 16), mats.tireBlack);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wg.add(tire);
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, width + 0.03, 12),
      mats.hubSilver
    );
    hub.rotation.z = Math.PI / 2;
    wg.add(hub);
    return wg;
  }

  const rearWheelL = makeWheel(0.68, 0.46);
  rearWheelL.position.set(-0.86, 0.68, -0.58);
  root.add(rearWheelL);

  const rearWheelR = makeWheel(0.68, 0.46);
  rearWheelR.position.set(0.86, 0.68, -0.58);
  root.add(rearWheelR);

  const frontWheelL = makeWheel(0.42, 0.3);
  frontWheelL.position.set(-0.72, 0.42, 0.88);
  root.add(frontWheelL);

  const frontWheelR = makeWheel(0.42, 0.3);
  frontWheelR.position.set(0.72, 0.42, 0.88);
  root.add(frontWheelR);

  // Seated Driver (hidden when player dismounts with [F]!)
  const driver = new THREE.Group();
  driver.position.set(0, 1.02, -0.52);
  const driverTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.32, 4, 8), mats.vestOrange);
  driverTorso.position.y = 0.34;
  driver.add(driverTorso);
  const driverHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), mats.skinWarm);
  driverHead.position.y = 0.76;
  driver.add(driverHead);
  const driverHat = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6),
    mats.helmetYellow
  );
  driverHat.position.y = 0.8;
  driver.add(driverHat);
  root.add(driver);

  // Front Spinning Forestry Circular Saw Boom
  const sawMount = new THREE.Group();
  sawMount.position.set(0, 0.48, 1.25);

  for (const ax of [-0.28, 0.28]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 1.05), mats.steelDark);
    arm.position.set(ax, 0, 0.45);
    sawMount.add(arm);
  }

  const sawDisc = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 2.35), mats.sawBlade);
  sawDisc.rotation.x = -Math.PI / 2;
  sawDisc.position.set(0, 0.02, 1.05);
  sawMount.add(sawDisc);

  const sawCenterCap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.16, 12), mats.tractorRed);
  sawCenterCap.position.set(0, 0.09, 1.05);
  sawMount.add(sawCenterCap);

  const sawDiscGold = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 1.65), mats.sawBladeGold);
  sawDiscGold.rotation.x = -Math.PI / 2;
  sawDiscGold.position.set(0, 0.1, 1.05);
  sawDiscGold.visible = false;
  sawMount.add(sawDiscGold);

  root.add(sawMount);

  // Heavy Timber Rear Rack
  const rackBase = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.12, 0.92), mats.steelDark);
  rackBase.position.set(0, 0.96, -1.52);
  root.add(rackBase);

  const stackRoot = new THREE.Group();
  stackRoot.position.set(0, 1.08, -1.52);
  root.add(stackRoot);

  root.userData = {
    sawDisc,
    sawDiscGold,
    sawMount,
    exhaustTip,
    rearWheelL,
    rearWheelR,
    frontWheelL,
    frontWheelR,
    stackRoot,
    driver,
    headlight,
  };
  return root;
}

export function createRedPickupTruck() {
  const mats = getMaterials();
  const group = new THREE.Group();

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.48, 4.35), mats.pickupRed);
  chassis.position.set(0, 0.54, 0);
  chassis.castShadow = true;
  group.add(chassis);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.88, 1.3), mats.pickupRed);
  cab.position.set(0, 1.15, 0.85);
  cab.castShadow = true;
  group.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.54, 1.34), mats.glassCyan);
  windshield.position.set(0, 1.2, 0.85);
  group.add(windshield);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.45, 0.98), mats.pickupRed);
  hood.position.set(0, 0.95, 1.8);
  hood.castShadow = true;
  group.add(hood);

  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.08, 2.2), mats.tireBlack);
  bedFloor.position.set(0, 0.78, -0.95);
  group.add(bedFloor);

  for (const side of [-0.86, 0.86]) {
    for (const zOff of [-1.88, -1.25, -0.65, -0.05]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.82, 0.09), mats.fenceWood);
      post.position.set(side, 1.15, zOff);
      group.add(post);
    }
    const rail1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 2.1), mats.fenceWood);
    rail1.position.set(side, 1.18, -0.95);
    group.add(rail1);
    const rail2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 2.1), mats.fenceWood);
    rail2.position.set(side, 1.46, -0.95);
    group.add(rail2);
  }

  for (const [wx, wz] of [
    [-0.98, 1.38],
    [0.98, 1.38],
    [-0.98, -1.28],
    [0.98, -1.28],
  ]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 12), mats.tireBlack);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.4, wz);
    group.add(w);
  }

  const bedLogs = [];
  for (let i = 0; i < 10; i++) {
    const log = createLogMesh('rawLogs');
    log.scale.set(1.15, 0.85, 0.85);
    const row = Math.floor(i / 5);
    const col = i % 5;
    log.position.set(0, 0.96 + row * 0.32, -0.25 - col * 0.38);
    log.visible = false;
    group.add(log);
    bedLogs.push(log);
  }

  group.userData = { bedLogs };
  return group;
}

export function createCraneLogTruck() {
  const mats = getMaterials();
  const group = new THREE.Group();

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 1.3), mats.yellowCab);
  cab.position.set(0, 0.85, 1.5);
  cab.castShadow = true;
  group.add(cab);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.48, 1.34), mats.glassCyan);
  glass.position.set(0, 1.08, 1.5);
  group.add(glass);

  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.25, 2.95), mats.steelDark);
  bed.position.set(0, 0.5, -0.55);
  bed.castShadow = true;
  group.add(bed);

  for (const sx of [-0.78, 0.78]) {
    for (const sz of [-1.75, -0.7, 0.35]) {
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 6), mats.steelDark);
      stake.position.set(sx, 1.0, sz);
      group.add(stake);
    }
  }

  for (const [wx, wz] of [
    [-0.84, 1.5],
    [0.84, 1.5],
    [-0.84, -0.5],
    [0.84, -0.5],
    [-0.84, -1.5],
    [0.84, -1.5],
  ]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.25, 10), mats.tireBlack);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.35, wz);
    group.add(wheel);
  }

  const craneTurret = new THREE.Group();
  craneTurret.position.set(0, 0.65, 0.68);
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 1.0, 8), mats.yellowCab);
  pillar.position.y = 0.5;
  craneTurret.add(pillar);
  const boom = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.17, 1.7), mats.yellowCab);
  boom.position.set(0, 1.02, -0.7);
  boom.rotation.x = 0.22;
  craneTurret.add(boom);

  const clawLog = createLogMesh('rawLogs');
  clawLog.position.set(0, 0.56, -1.4);
  clawLog.visible = false;
  craneTurret.add(clawLog);
  group.add(craneTurret);

  const cargoLogs = [];
  for (let i = 0; i < 6; i++) {
    const l = createLogMesh('rawLogs');
    l.rotation.y = Math.PI / 2;
    l.scale.set(1.55, 0.95, 0.95);
    l.position.set((i % 3 - 1) * 0.42, 0.8 + Math.floor(i / 3) * 0.34, -0.75);
    l.visible = false;
    group.add(l);
    cargoLogs.push(l);
  }

  group.userData = { craneTurret, clawLog, cargoLogs };
  return group;
}

export function createForklift(isRed = false) {
  const mats = getMaterials();
  const group = new THREE.Group();

  const bodyMat = isRed ? mats.tractorRed : mats.yellowCab;
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.56, 1.28), bodyMat);
  body.position.set(0, 0.44, -0.1);
  body.castShadow = true;
  group.add(body);

  for (const [cx, cz] of [
    [-0.4, 0.35],
    [0.4, 0.35],
    [-0.4, -0.55],
    [0.4, -0.55],
  ]) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.8, 6), mats.tireBlack);
    bar.position.set(cx, 1.06, cz);
    group.add(bar);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.06, 1.04), mats.tireBlack);
  roof.position.set(0, 1.46, -0.1);
  group.add(roof);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), mats.skinWarm);
  head.position.set(0, 1.04, -0.1);
  group.add(head);
  const hat = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6),
    mats.helmetGreen
  );
  hat.position.set(0, 1.08, -0.1);
  group.add(hat);

  for (const [wx, wz] of [
    [-0.48, 0.35],
    [0.48, 0.35],
    [-0.48, -0.48],
    [0.48, -0.48],
  ]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 10), mats.tireBlack);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.22, wz);
    group.add(w);
  }

  for (const mx of [-0.28, 0.28]) {
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.38, 0.08), mats.steelDark);
    mast.position.set(mx, 0.76, 0.58);
    group.add(mast);
  }

  const forkGroup = new THREE.Group();
  forkGroup.position.set(0, 0.35, 0.62);
  for (const px of [-0.24, 0.24]) {
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.78), mats.steelDark);
    prong.position.set(px, 0, 0.36);
    forkGroup.add(prong);
  }

  const cargoHolder = new THREE.Group();
  cargoHolder.position.set(0, 0.2, 0.38);
  forkGroup.add(cargoHolder);
  group.add(forkGroup);

  group.userData = { forkGroup, cargoHolder };
  return group;
}

export function createMachineStation(cfg) {
  const mats = getMaterials();
  const root = new THREE.Group();
  root.position.set(cfg.pos.x, 0, cfg.pos.z);

  const padMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 4.6), mats.hazardLockedPad);
  padMesh.rotation.x = -Math.PI / 2;
  padMesh.position.y = 0.025;
  padMesh.receiveShadow = true;
  root.add(padMesh);

  const outZoneDir = cfg.line === 1 ? 3.4 : -3.4;
  const outRect = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.2), mats.dropPadMat);
  outRect.rotation.x = -Math.PI / 2;
  outRect.position.set(outZoneDir, 0.03, 0.8);
  root.add(outRect);

  const lockedGroup = new THREE.Group();
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.92, 1.6), mats.fenceWood);
  crate.position.y = 0.46;
  crate.castShadow = true;
  lockedGroup.add(crate);
  root.add(lockedGroup);

  const unlockedGroup = new THREE.Group();
  unlockedGroup.visible = false;

  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.54, 3.5), mats.steelDark);
  bed.position.y = 0.27;
  bed.castShadow = true;
  unlockedGroup.add(bed);

  for (let rz = -1.45; rz <= 1.45; rz += 0.48) {
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.42, 8), mats.hubSilver);
    roller.rotation.z = Math.PI / 2;
    roller.position.set(0, 0.58, rz);
    unlockedGroup.add(roller);
  }

  const tier1Group = new THREE.Group();
  const tier2Group = new THREE.Group();
  tier2Group.visible = false;

  let rotorMesh = null;
  let workerA = null;
  let workerB = null;

  if (cfg.stage === 'debarker') {
    workerA = createWorker('operator');
    workerA.position.set(-1.18, 0, 0);
    workerA.rotation.y = Math.PI / 2;
    tier1Group.add(workerA);

    workerB = createWorker('operator');
    workerB.position.set(1.18, 0, 0);
    workerB.rotation.y = -Math.PI / 2;
    tier1Group.add(workerB);

    const arch = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.62, 1.3), mats.tractorRed);
    arch.position.y = 1.18;
    arch.castShadow = true;
    tier2Group.add(arch);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.26, 1.4), mats.orangeTruck);
    trim.position.y = 1.92;
    tier2Group.add(trim);

    rotorMesh = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.1, 8, 16), mats.yellowCab);
    rotorMesh.position.set(0, 0.98, 0.68);
    tier2Group.add(rotorMesh);
  } else if (cfg.stage === 'canting') {
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 1.4, 1.35),
      new THREE.MeshStandardMaterial({ color: 0x0ca678, roughness: 0.4 })
    );
    housing.position.y = 1.1;
    housing.castShadow = true;
    tier1Group.add(housing);

    rotorMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), mats.sawBlade);
    rotorMesh.rotation.y = Math.PI / 2;
    rotorMesh.position.set(0, 0.98, 0.74);
    unlockedGroup.add(rotorMesh);

    const evoHousing = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.7, 1.6), mats.orangeTruck);
    evoHousing.position.y = 1.24;
    evoHousing.castShadow = true;
    tier2Group.add(evoHousing);

    workerA = createWorker('operator');
    workerA.position.set(cfg.line === 1 ? -1.48 : 1.48, 0, -0.8);
    workerA.rotation.y = cfg.line === 1 ? Math.PI / 2 : -Math.PI / 2;
    unlockedGroup.add(workerA);
  } else if (cfg.stage === 'resawing') {
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.5, 1.55),
      new THREE.MeshStandardMaterial({ color: 0x1971c2, roughness: 0.38 })
    );
    housing.position.y = 1.15;
    housing.castShadow = true;
    tier1Group.add(housing);

    const evoHousing = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.82, 1.72), mats.yellowCab);
    evoHousing.position.y = 1.28;
    evoHousing.castShadow = true;
    tier2Group.add(evoHousing);

    rotorMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), mats.sawBladeGold);
    rotorMesh.position.set(0, 1.02, 0.88);
    unlockedGroup.add(rotorMesh);

    workerA = createWorker('operator');
    workerA.position.set(cfg.line === 1 ? -1.48 : 1.48, 0, -0.8);
    workerA.rotation.y = cfg.line === 1 ? Math.PI / 2 : -Math.PI / 2;
    unlockedGroup.add(workerA);
  } else {
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(2.25, 1.6, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x5f3dc4, roughness: 0.32 })
    );
    housing.position.y = 1.2;
    housing.castShadow = true;
    tier1Group.add(housing);

    const evoHousing = new THREE.Mesh(
      new THREE.BoxGeometry(2.45, 1.9, 1.95),
      new THREE.MeshStandardMaterial({ color: 0xf59f00, roughness: 0.25, metalness: 0.35 })
    );
    evoHousing.position.y = 1.32;
    evoHousing.castShadow = true;
    tier2Group.add(evoHousing);

    rotorMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.48, 12), mats.yellowCab);
    rotorMesh.rotation.z = Math.PI / 2;
    rotorMesh.position.set(0, 0.95, 0.98);
    unlockedGroup.add(rotorMesh);

    workerA = createWorker('operator');
    workerA.position.set(cfg.line === 1 ? -1.48 : 1.48, 0, -0.8);
    workerA.rotation.y = cfg.line === 1 ? Math.PI / 2 : -Math.PI / 2;
    unlockedGroup.add(workerA);
  }

  unlockedGroup.add(tier1Group);
  unlockedGroup.add(tier2Group);

  const activeInputMesh = createLogMesh(cfg.inputType);
  activeInputMesh.rotation.y = Math.PI / 2;
  activeInputMesh.position.set(0, 0.8, -1.1);
  unlockedGroup.add(activeInputMesh);

  const activeOutputMesh = createLogMesh(cfg.outputType);
  activeOutputMesh.rotation.y = Math.PI / 2;
  activeOutputMesh.position.set(0, 0.8, 1.1);
  activeOutputMesh.visible = false;
  unlockedGroup.add(activeOutputMesh);

  const inputStack = [];
  for (let i = 0; i < 6; i++) {
    const m = createLogMesh(cfg.inputType);
    m.position.set(cfg.line === 1 ? -1.75 : 1.75, 0.22 + Math.floor(i / 2) * 0.32, -1.35 + (i % 2) * 0.42);
    m.visible = false;
    unlockedGroup.add(m);
    inputStack.push(m);
  }

  const outputStack = [];
  for (let i = 0; i < 8; i++) {
    const m = createLogMesh(cfg.outputType);
    m.position.set(outZoneDir, 0.2 + Math.floor(i / 2) * 0.3, 0.45 + (i % 2) * 0.5);
    m.visible = false;
    unlockedGroup.add(m);
    outputStack.push(m);
  }

  root.add(unlockedGroup);

  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 3.0, 4.6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.y = 1.5;
  hitBox.userData = { interactType: 'machine', machineId: cfg.id };
  root.add(hitBox);

  root.userData = {
    padMesh,
    lockedGroup,
    unlockedGroup,
    tier1Group,
    tier2Group,
    rotorMesh,
    workerA,
    workerB,
    activeInputMesh,
    activeOutputMesh,
    inputStack,
    outputStack,
    hitBox,
  };
  return root;
}

export function createPackagingWarehouse() {
  const mats = getMaterials();
  const group = new THREE.Group();

  const walls = new THREE.Mesh(new THREE.BoxGeometry(10.2, 3.4, 5.8), mats.wallWhite);
  walls.position.y = 1.7;
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  const redBase = new THREE.Mesh(new THREE.BoxGeometry(10.35, 0.48, 5.95), mats.wallTrimRed);
  redBase.position.y = 0.24;
  group.add(redBase);

  const roof = new THREE.Mesh(new THREE.PlaneGeometry(10.1, 5.7), mats.packagingRoof);
  roof.rotation.x = -Math.PI / 2;
  roof.position.y = 3.42;
  group.add(roof);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.26, 1.5), mats.wallTrimBlue);
  canopy.position.set(0, 2.55, 3.45);
  canopy.castShadow = true;
  group.add(canopy);

  const dockDoor = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.2, 0.16), mats.steelDark);
  dockDoor.position.set(0, 1.1, 2.92);
  group.add(dockDoor);

  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(10.5, 3.6, 6.6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.y = 1.8;
  hitBox.userData = { interactType: 'packaging' };
  group.add(hitBox);

  return { group, hitBox };
}

export function createDeliveryTruck() {
  const mats = getMaterials();
  const group = new THREE.Group();

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.25, 1.3), mats.orangeTruck);
  cab.position.set(0, 0.88, 1.6);
  cab.castShadow = true;
  group.add(cab);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.48, 1.34), mats.glassCyan);
  glass.position.set(0, 1.12, 1.6);
  group.add(glass);

  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.24, 3.0), mats.wallWhite);
  bed.position.set(0, 0.54, -0.5);
  bed.castShadow = true;
  group.add(bed);

  const cargo = [];
  for (let i = 0; i < 4; i++) {
    const stack = createLogMesh(i % 2 === 0 ? 'cants' : 'smoothLumber');
    stack.position.set(0, 0.84 + Math.floor(i / 2) * 0.36, -0.1 - (i % 2) * 1.15);
    stack.visible = false;
    group.add(stack);
    cargo.push(stack);
  }

  for (const [wx, wz] of [
    [-0.9, 1.55],
    [0.9, 1.55],
    [-0.9, -1.15],
    [0.9, -1.15],
  ]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 10), mats.tireBlack);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.36, wz);
    group.add(w);
  }

  group.userData = { cargo };
  return group;
}

export function createVipBoostVan() {
  const mats = getMaterials();
  const group = new THREE.Group();

  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf06595, roughness: 0.32 });
  const skyMat = new THREE.MeshStandardMaterial({ color: 0x4dabf7, roughness: 0.32 });

  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.76, 3.2), pinkMat);
  lower.position.y = 0.65;
  lower.castShadow = true;
  group.add(lower);

  const upper = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.76, 3.05), skyMat);
  upper.position.y = 1.38;
  group.add(upper);

  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.16, 3.15), mats.wallWhite);
  roofCap.position.y = 1.82;
  group.add(roofCap);

  for (const [wx, wz] of [
    [-0.88, 1.0],
    [0.88, 1.0],
    [-0.88, -1.0],
    [0.88, -1.0],
  ]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.25, 10), mats.tireBlack);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.34, wz);
    group.add(w);
  }

  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 2.6, 3.8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.y = 1.2;
  hitBox.userData = { interactType: 'vipVan' };
  group.add(hitBox);

  return { group, hitBox };
}

export function createVillageHouse(houseCfg) {
  const mats = getMaterials();
  const group = new THREE.Group();

  const foundation = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.32, 5.2), mats.asphalt);
  foundation.position.y = 0.16;
  foundation.receiveShadow = true;
  group.add(foundation);

  const builtGroup = new THREE.Group();
  builtGroup.visible = false;

  const wallMat = new THREE.MeshStandardMaterial({ color: houseCfg.wallColor, roughness: 0.72 });
  const roofMat = new THREE.MeshStandardMaterial({ color: houseCfg.roofColor, roughness: 0.6 });

  const walls = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.5, 3.8), wallMat);
  walls.position.y = 1.55;
  walls.castShadow = true;
  walls.receiveShadow = true;
  builtGroup.add(walls);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.65, 2.1, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 3.82;
  roof.castShadow = true;
  builtGroup.add(roof);

  // Brick chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.6, 0.55), mats.wallTrimRed);
  chimney.position.set(1.1, 3.8, -0.7);
  chimney.castShadow = true;
  builtGroup.add(chimney);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.45, 0.1), mats.barkBrown);
  door.position.set(0, 1.02, 1.92);
  builtGroup.add(door);

  // Warm glowing windows!
  for (const wx of [-1.18, 1.18]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.1), mats.windowWarm);
    win.position.set(wx, 1.72, 1.92);
    builtGroup.add(win);
  }

  group.add(builtGroup);

  const scaffoldGroup = new THREE.Group();
  scaffoldGroup.visible = false;
  for (const [sx, sz] of [
    [-2.0, -1.8],
    [2.0, -1.8],
    [-2.0, 1.8],
    [2.0, 1.8],
  ]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.9, 6), mats.cantOrange);
    pole.position.set(sx, 1.6, sz);
    scaffoldGroup.add(pole);
  }
  group.add(scaffoldGroup);

  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(5.8, 4.5, 5.4),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.y = 2.2;
  hitBox.userData = { interactType: 'workshop', houseId: houseCfg.id };
  group.add(hitBox);

  group.userData = { builtGroup, scaffoldGroup, hitBox };
  return group;
}
