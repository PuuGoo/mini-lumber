import * as THREE from 'three';
import {
  MACHINES_CONFIG,
  FOREST_LOTS,
  TREE_SPECIES,
  WORKSHOP_HOUSES,
  formatNumber,
} from '../data/gameData.js';
import { getMaterials, createSkyDomeMesh } from './materials.js';
import {
  createOpenWorldTree,
  createForestTree,
  createLogMesh,
  createRedTractor,
  createWorker,
  createRedPickupTruck,
  createCraneLogTruck,
  createForklift,
  createMachineStation,
  createPackagingWarehouse,
  createDeliveryTruck,
  createVipBoostVan,
  createVillageHouse,
  createMountainPeak,
  createCloudCluster,
  createWoodenBridge,
  createStreetLamp,
  createBoulderCluster,
  createSawmillRoofStructure,
} from './models.js';
import { ParticleSystem } from './particles.js';

const LIGHTING_PRESETS = {
  day: {
    topColor: 0x1864ab,
    horizonColor: 0xa5d8ff,
    fogColor: 0xb2e2ff,
    fogDensity: 0.0042,
    sunColor: 0xfff8e7,
    sunIntensity: 1.65,
    sunPos: [55, 72, 38],
    hemiSky: 0xd0ebff,
    hemiGround: 0x51cf66,
    hemiIntensity: 0.85,
    headlightPower: 0,
    windowEmissive: 0.15,
  },
  sunset: {
    topColor: 0x2b1e54,
    horizonColor: 0xff7b39,
    fogColor: 0xf4a27e,
    fogDensity: 0.0052,
    sunColor: 0xff9e44,
    sunIntensity: 1.45,
    sunPos: [-75, 24, -45],
    hemiSky: 0xffb482,
    hemiGround: 0x4a3b32,
    hemiIntensity: 0.72,
    headlightPower: 18,
    windowEmissive: 0.85,
  },
  night: {
    topColor: 0x060c1a,
    horizonColor: 0x162947,
    fogColor: 0x0f1d35,
    fogDensity: 0.006,
    sunColor: 0x74c0fc,
    sunIntensity: 0.52,
    sunPos: [35, 58, -40],
    hemiSky: 0x2c4975,
    hemiGround: 0x162219,
    hemiIntensity: 0.48,
    headlightPower: 38,
    windowEmissive: 1.25,
  },
};

export class WorldScene {
  constructor(canvas, worldLabelsEl, onInteract) {
    this.canvas = canvas;
    this.labelsEl = worldLabelsEl;
    this.onInteract = onInteract;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xb2e2ff, 0.0042);

    this.camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.6, 420);
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this.particles = new ParticleSystem(this.scene, worldLabelsEl);
    this.interactables = [];
    this.worldBadges = new Map();
    this.clouds = [];
    this.streetLights = [];

    // True PC 3D Orbit & Chase Camera State
    this.rtsTarget = new THREE.Vector3(-4, 0, 11);
    this.rtsYaw = 0.72;
    this.rtsPitch = 0.56; // ~32 deg sleek low-angle 3D RTS view!
    this.rtsDist = 42;

    this.chaseYawOffset = 0;
    this.chasePitch = 0.36; // ~20.6 deg horizon-rich 3rd-person view!
    this.chaseDist = 13.5;
    this.cabinView = false;

    this.pointerButton = -1;
    this.isDragging = false;
    this.dragMoved = false;
    this.lastPointer = { x: 0, y: 0 };

    // Entity registries
    this.arcadeTreeViews = [];
    this.groundLogMeshes = [];
    this.helperViews = [];
    this.forestLotViews = {};
    this.machineViews = {};
    this.houseViews = {};
    this.forkliftViews = [];
    this.rawYardStack = [];
    this.arcadeFenceStack = [];
    this.appliedLighting = null;

    this.setupSkyAndLighting();
    this.buildOpenWorldTerrain();
    this.buildMountainHorizonAndClouds();
    this.buildArcadeHarvesterHub();
    this.buildForestLots();
    this.buildFactory();
    this.buildLumberTownAndParking();
    this.bindPCInputEvents();
    this.resize();
  }

  setupSkyAndLighting() {
    this.skyDome = createSkyDomeMesh();
    this.scene.add(this.skyDome);

    this.hemiLight = new THREE.HemisphereLight(0xd0ebff, 0x51cf66, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff8e7, 1.65);
    this.sunLight.position.set(55, 72, 38);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 210;
    this.sunLight.shadow.camera.left = -78;
    this.sunLight.shadow.camera.right = 78;
    this.sunLight.shadow.camera.top = 78;
    this.sunLight.shadow.camera.bottom = -78;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    // Warm Factory & Town Night PointLights
    this.factoryNightLight = new THREE.PointLight(0xffb703, 0, 48, 1.4);
    this.factoryNightLight.position.set(-1.5, 6.0, 15.0);
    this.scene.add(this.factoryNightLight);

    this.townNightLight = new THREE.PointLight(0xffca3a, 0, 44, 1.4);
    this.townNightLight.position.set(32, 6.0, 16.0);
    this.scene.add(this.townNightLight);
  }

  applyTimeOfDay(mode = 'day') {
    if (this.appliedLighting === mode) return;
    this.appliedLighting = mode;
    const p = LIGHTING_PRESETS[mode] || LIGHTING_PRESETS.day;
    const mats = getMaterials();

    this.skyDome.material.uniforms.topColor.value.setHex(p.topColor);
    this.skyDome.material.uniforms.horizonColor.value.setHex(p.horizonColor);
    this.skyDome.material.uniforms.sunColor.value.setHex(p.sunColor);
    this.skyDome.material.uniforms.sunDir.value.set(...p.sunPos).normalize();

    this.scene.fog.color.setHex(p.fogColor);
    this.scene.fog.density = p.fogDensity;

    this.sunLight.color.setHex(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.sunLight.position.set(...p.sunPos);

    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;

    if (this.tractorMesh?.userData?.headlight) {
      this.tractorMesh.userData.headlight.intensity = p.headlightPower;
    }
    this.factoryNightLight.intensity = mode === 'night' ? 14 : mode === 'sunset' ? 6 : 0;
    this.townNightLight.intensity = mode === 'night' ? 12 : mode === 'sunset' ? 5 : 0;
    mats.windowWarm.emissiveIntensity = p.windowEmissive;
  }

  buildOpenWorldTerrain() {
    const mats = getMaterials();

    // Vast 320m x 320m Lush Valley Floor
    const mainTerrain = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), mats.worldGrass);
    mainTerrain.rotation.x = -Math.PI / 2;
    mainTerrain.position.y = -0.04;
    mainTerrain.receiveShadow = true;
    this.scene.add(mainTerrain);

    // Biome Ground Accents (Autumn Hills & Golden Peninsula)
    const autumnBiomePatch = new THREE.Mesh(new THREE.CircleGeometry(38, 24), mats.autumnGrass);
    autumnBiomePatch.rotation.x = -Math.PI / 2;
    autumnBiomePatch.position.set(44, -0.02, -32);
    autumnBiomePatch.receiveShadow = true;
    this.scene.add(autumnBiomePatch);

    const goldenBiomePatch = new THREE.Mesh(new THREE.CircleGeometry(32, 24), mats.goldenGrass);
    goldenBiomePatch.rotation.x = -Math.PI / 2;
    goldenBiomePatch.position.set(46, -0.02, 52);
    goldenBiomePatch.receiveShadow = true;
    this.scene.add(goldenBiomePatch);

    // Shimmering Blue River (X = +16.5, width 9.2m) + Southern Scenic Lake!
    const riverBed = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 260), mats.sandyRoad);
    riverBed.rotation.x = -Math.PI / 2;
    riverBed.position.set(16.5, -0.01, 0);
    this.scene.add(riverBed);

    this.riverMesh = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 260), mats.riverWater);
    this.riverMesh.rotation.x = -Math.PI / 2;
    this.riverMesh.position.set(16.5, 0.04, 0);
    this.scene.add(this.riverMesh);

    const scenicLake = new THREE.Mesh(new THREE.CircleGeometry(22, 28), mats.riverWater);
    scenicLake.rotation.x = -Math.PI / 2;
    scenicLake.position.set(18, 0.04, 72);
    this.scene.add(scenicLake);

    // Two Heavy Wooden River Bridges (North Bridge Z = -8, Town Bridge Z = +18)
    const northBridge = createWoodenBridge(7.5, 13.5);
    northBridge.rotation.y = Math.PI / 2;
    northBridge.position.set(16.5, 0, -8.0);
    this.scene.add(northBridge);

    const townBridge = createWoodenBridge(7.5, 13.5);
    townBridge.rotation.y = Math.PI / 2;
    townBridge.position.set(16.5, 0, 18.0);
    this.scene.add(townBridge);

    // Asphalt Main Highway & Country Sandy Roads connecting all regions!
    const southHighway = new THREE.Mesh(new THREE.PlaneGeometry(180, 6.8), mats.highwayRoad);
    southHighway.rotation.x = -Math.PI / 2;
    southHighway.rotation.z = Math.PI / 2;
    southHighway.position.set(0, 0.015, 42.5);
    southHighway.receiveShadow = true;
    this.scene.add(southHighway);

    const northLoggingRoad = new THREE.Mesh(new THREE.PlaneGeometry(92, 5.6), mats.sandyRoad);
    northLoggingRoad.rotation.x = -Math.PI / 2;
    northLoggingRoad.position.set(4, 0.015, -5.0);
    northLoggingRoad.receiveShadow = true;
    this.scene.add(northLoggingRoad);

    const townRoad = new THREE.Mesh(new THREE.PlaneGeometry(46, 5.4), mats.sandyRoad);
    townRoad.rotation.x = -Math.PI / 2;
    townRoad.position.set(32, 0.015, 18.0);
    townRoad.receiveShadow = true;
    this.scene.add(townRoad);

    const westRoad = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 32), mats.sandyRoad);
    westRoad.rotation.x = -Math.PI / 2;
    westRoad.position.set(-18.2, 0.015, 22.0);
    westRoad.receiveShadow = true;
    this.scene.add(westRoad);

    // Roadside Streetlamps & Boulders
    const lampCoords = [
      [-15, -2.2],
      [9.5, -2.2],
      [23.5, -5.2],
      [9.5, 15.2],
      [23.5, 15.2],
      [28, 21.2],
      [-14, 38.5],
      [8, 38.5],
    ];
    lampCoords.forEach(([lx, lz]) => {
      const lamp = createStreetLamp();
      lamp.position.set(lx, 0, lz);
      this.scene.add(lamp);
      this.streetLights.push(lamp);
    });

    const boulderCoords = [
      [-42, -22, 1.4],
      [-55, 12, 1.8],
      [11.2, 4.5, 0.9],
      [21.8, -19, 1.2],
      [56, -42, 2.1],
      [34, 46, 1.5],
      [-34, 34, 1.3],
    ];
    boulderCoords.forEach(([bx, bz, s]) => {
      const b = createBoulderCluster(s);
      b.position.set(bx, 0, bz);
      b.rotation.y = bx * 0.7;
      this.scene.add(b);
    });
  }

  buildMountainHorizonAndClouds() {
    // 18 Majestic Snow-Capped Alpine Peaks Ringing the Valley Horizon!
    const count = 18;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const dist = 138 + (i % 3) * 16;
      const radius = 26 + (i % 4) * 7;
      const height = 38 + (i % 5) * 9;
      const peak = createMountainPeak(radius, height, i % 4 !== 1);
      peak.position.set(Math.cos(angle) * dist, -1, Math.sin(angle) * dist);
      peak.rotation.y = angle;
      this.scene.add(peak);
    }

    // 14 Drifting Fluffy Low-Poly Sky Clouds
    for (let i = 0; i < 14; i++) {
      const cloud = createCloudCluster();
      cloud.position.set(
        -110 + (i * 37) % 220,
        36 + (i % 4) * 6,
        -110 + ((i * 67) % 220)
      );
      const s = 1.1 + (i % 3) * 0.45;
      cloud.scale.setScalar(s);
      this.scene.add(cloud);
      this.clouds.push({ mesh: cloud, speed: 1.1 + (i % 3) * 0.45 });
    }
  }

  buildArcadeHarvesterHub() {
    const mats = getMaterials();

    // Hero Red Saw-Tractor
    this.tractorMesh = createRedTractor();
    this.tractorMesh.position.set(-24, 0, 8);
    this.scene.add(this.tractorMesh);

    const tractorHit = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 3.0, 4.5),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    tractorHit.position.y = 1.4;
    tractorHit.userData = { interactType: 'tractor' };
    this.tractorMesh.add(tractorHit);
    this.interactables.push(tractorHit);

    // Foreman Character (visible when player dismounts with [F]!)
    this.foremanMesh = createWorker('foreman');
    this.foremanMesh.visible = false;
    this.scene.add(this.foremanMesh);

    // Timber Fence & Base Log Drop Pad (-29.5, 14.5)
    for (let fx = -33.5; fx <= -21.5; fx += 1.5) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.4, 8), mats.fenceWood);
      post.position.set(fx, 0.7, 10.2);
      post.castShadow = true;
      this.scene.add(post);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.18, 0.16), mats.fenceWood);
    rail.position.set(-27.5, 0.98, 10.2);
    this.scene.add(rail);

    const dropPad = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), mats.dropPadMat);
    dropPad.rotation.x = -Math.PI / 2;
    dropPad.position.set(-29.5, 0.03, 14.5);
    this.scene.add(dropPad);

    for (let i = 0; i < 18; i++) {
      const log = createLogMesh('rawLogs');
      log.scale.set(1.3, 1, 1);
      log.position.set(-29.5 + ((i % 3) - 1) * 0.65, 0.22 + Math.floor(i / 3) * 0.34, 11.4);
      log.visible = false;
      this.scene.add(log);
      this.arcadeFenceStack.push(log);
    }

    for (let i = 0; i < 4; i++) {
      const chev = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), mats.chevronMat);
      chev.rotation.x = -Math.PI / 2;
      chev.position.set(-26.8 + i * 1.45, 0.035, 15.8 + i * 0.65);
      chev.rotation.z = -0.42;
      this.scene.add(chev);
    }

    // Saw Bench Station (-21.8, 13.8)
    this.arcadeBenchGroup = new THREE.Group();
    this.arcadeBenchGroup.position.set(-21.8, 0, 13.8);

    const unlockPad = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), mats.unlockPadMat);
    unlockPad.rotation.x = -Math.PI / 2;
    unlockPad.position.y = 0.035;
    this.arcadeBenchGroup.add(unlockPad);

    const sawTableGroup = new THREE.Group();
    const tableFrame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 1.7), mats.tractorRed);
    tableFrame.position.y = 0.45;
    tableFrame.castShadow = true;
    sawTableGroup.add(tableFrame);

    const benchBlade = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), mats.sawBlade);
    benchBlade.rotation.y = Math.PI / 2;
    benchBlade.position.set(0, 1.1, 0);
    sawTableGroup.add(benchBlade);
    this.arcadeBenchBlade = benchBlade;

    this.arcadeBenchGroup.add(sawTableGroup);
    this.arcadeBenchUnlockedGroup = sawTableGroup;
    this.scene.add(this.arcadeBenchGroup);

    // Red Pickup Export Station (-17.8, 20.5)
    for (const fz of [17.5, 23.5]) {
      const fRail = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.78, 0.22), mats.fenceWood);
      fRail.position.set(-18.2, 0.46, fz);
      fRail.castShadow = true;
      this.scene.add(fRail);
    }

    const truckLoadPad = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 3.0), mats.dropPadMat);
    truckLoadPad.rotation.x = -Math.PI / 2;
    truckLoadPad.position.set(-21.4, 0.035, 20.5);
    this.scene.add(truckLoadPad);

    this.redPickupMesh = createRedPickupTruck();
    this.redPickupMesh.position.set(-17.8, 0, 20.5);
    this.redPickupMesh.rotation.y = Math.PI / 2;
    this.scene.add(this.redPickupMesh);

    this.createBadge('pickupTruck', new THREE.Vector3(-17.8, 2.5, 20.5), 'pickup-badge');
    this.createBadge('arcadeBench', new THREE.Vector3(-21.8, 2.25, 13.8), 'bench-badge');
  }

  buildForestLots() {
    const mats = getMaterials();
    // Keep all 4 Managed Sawmill Forest Lots West of the River (X: -12, -4, +4, -12..-4 North)
    const lotCoords = [
      [-11.0, -15.5],
      [-3.0, -15.5],
      [5.0, -15.5],
      [-3.0, -30.5],
    ];

    FOREST_LOTS.forEach((lotCfg, lotIdx) => {
      const [cx, cz] = lotCoords[lotIdx];
      const lotGroup = new THREE.Group();
      lotGroup.position.set(cx, 0, cz);

      for (const fx of [-3.2, -1.6, 1.6, 3.2]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.9, 6), mats.fenceWood);
        post.position.set(fx, 0.45, 6.4);
        lotGroup.add(post);
      }

      const treeViews = [];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 3; c++) {
          const t = createForestTree(TREE_SPECIES.pine);
          t.position.set((c - 1) * 2.25, 0, -4.5 + r * 2.85);
          lotGroup.add(t);
          treeViews.push(t);
        }
      }

      const planter = createWorker('planter');
      planter.position.set(-1.2, 0, 4.8);
      lotGroup.add(planter);

      const lumberjack = createWorker('lumberjack');
      lumberjack.position.set(1.2, 0, 4.8);
      lotGroup.add(lumberjack);

      const hitBox = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 3.0, 13.2),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitBox.position.y = 1.5;
      hitBox.userData = { interactType: 'forest', lotId: lotCfg.id };
      lotGroup.add(hitBox);
      this.interactables.push(hitBox);

      this.scene.add(lotGroup);
      this.forestLotViews[lotCfg.id] = {
        group: lotGroup,
        treeViews,
        planter,
        lumberjack,
        speciesApplied: 'pine',
      };
    });

    this.forestRoadPile = [];
    for (let i = 0; i < 12; i++) {
      const m = createLogMesh('rawLogs');
      m.position.set(-6.0 + (i % 3) * 0.45, 0.22 + Math.floor(i / 3) * 0.32, -7.2);
      m.visible = false;
      this.scene.add(m);
      this.forestRoadPile.push(m);
    }

    this.craneTruckMesh = createCraneLogTruck();
    this.craneTruckMesh.position.set(-5.5, 0, -4.8);
    this.craneTruckMesh.rotation.y = Math.PI / 2;
    this.scene.add(this.craneTruckMesh);
  }

  buildFactory() {
    const mats = getMaterials();

    // Industrial Concrete Floor & Open-Truss Roof + Smokestack!
    const factoryFloor = new THREE.Mesh(new THREE.PlaneGeometry(23.5, 37.5), mats.concreteFloor);
    factoryFloor.rotation.x = -Math.PI / 2;
    factoryFloor.position.set(-1.5, 0.018, 17.2);
    factoryFloor.receiveShadow = true;
    this.scene.add(factoryFloor);

    const lineMat = new THREE.MeshBasicMaterial({ color: 0xf8f9fa });
    for (const lx of [-3.2, 0.2]) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 27.5), lineMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(lx, 0.025, 15.2);
      this.scene.add(strip);
    }

    for (let cz = 4; cz <= 26; cz += 5.5) {
      const arrow = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), mats.chevronMat);
      arrow.rotation.x = -Math.PI / 2;
      arrow.rotation.z = -Math.PI / 2;
      arrow.position.set(-1.5, 0.03, cz);
      this.scene.add(arrow);
    }

    // Low perimeter curb walls so 3rd-person horizontal views see right into the bustling factory!
    const addCurbWall = (w, d, x, z) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 1.25, d), mats.wallWhite);
      wall.position.set(x, 0.62, z);
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.scene.add(wall);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.25, d + 0.06), mats.wallTrimRed);
      trim.position.set(x, 0.12, z);
      this.scene.add(trim);
    };
    addCurbWall(7.5, 0.45, -9.2, -1.2);
    addCurbWall(10.0, 0.45, 4.8, -1.2);

    this.roofStructure = createSawmillRoofStructure();
    this.scene.add(this.roofStructure);

    for (let i = 0; i < 18; i++) {
      const m = createLogMesh('rawLogs');
      m.position.set(-1.5 + ((i % 3) - 1) * 0.55, 0.22 + Math.floor(i / 3) * 0.32, 0.25);
      m.visible = false;
      this.scene.add(m);
      this.rawYardStack.push(m);
    }

    MACHINES_CONFIG.forEach((cfg) => {
      const station = createMachineStation(cfg);
      this.scene.add(station);
      this.machineViews[cfg.id] = station;
      this.interactables.push(station.userData.hitBox);

      this.createBadge(
        `machine_${cfg.id}`,
        new THREE.Vector3(cfg.pos.x, 2.75, cfg.pos.z),
        'machine-world-badge',
        () => this.onInteract && this.onInteract({ interactType: 'machine', machineId: cfg.id })
      );
    });

    for (let i = 0; i < 4; i++) {
      const fk = createForklift(i % 2 === 1);
      fk.position.set(i % 2 === 0 ? -2.25 : -0.75, 0, 5 + i * 6.5);
      const cargoMesh = createLogMesh(
        i === 0 ? 'peeledLogs' : i === 1 ? 'cants' : i === 2 ? 'roughPlanks' : 'smoothLumber'
      );
      cargoMesh.scale.set(0.85, 0.85, 0.85);
      fk.userData.cargoHolder.add(cargoMesh);
      fk.userData.cargoMesh = cargoMesh;
      this.scene.add(fk);
      this.forkliftViews.push(fk);
    }

    const pkg = createPackagingWarehouse();
    pkg.group.position.set(-1.5, 0, 31.8);
    this.scene.add(pkg.group);
    this.interactables.push(pkg.hitBox);

    this.createBadge(
      'packaging',
      new THREE.Vector3(-1.5, 3.85, 31.8),
      'packaging-world-badge',
      () => this.onInteract && this.onInteract({ interactType: 'packaging' })
    );

    this.deliveryTruckMesh = createDeliveryTruck();
    this.deliveryTruckMesh.position.set(-1.5, 0, 36.8);
    this.deliveryTruckMesh.rotation.y = Math.PI;
    this.scene.add(this.deliveryTruckMesh);
  }

  buildLumberTownAndParking() {
    const mats = getMaterials();

    // VIP & Staff Parking Lot
    const parkingLot = new THREE.Mesh(new THREE.PlaneGeometry(12.5, 6.5), mats.asphalt);
    parkingLot.rotation.x = -Math.PI / 2;
    parkingLot.position.set(-9.5, 0.02, 38.0);
    parkingLot.receiveShadow = true;
    this.scene.add(parkingLot);

    const vip = createVipBoostVan();
    vip.group.position.set(-11.8, 0, 38.0);
    this.vipVanMesh = vip.group;
    this.scene.add(vip.group);
    this.interactables.push(vip.hitBox);

    this.createBadge(
      'vipVan',
      new THREE.Vector3(-11.8, 2.55, 38.0),
      'vip-world-badge',
      () => this.onInteract && this.onInteract({ interactType: 'vipVan' })
    );

    // East Across the Town Bridge (X: 27..45, Z: 8..28): Scenic Lakeside Lumber Town!
    const townCoords = [
      [28.5, 11.5, 0],
      [37.5, 11.5, 0],
      [28.5, 24.5, Math.PI],
      [37.5, 24.5, Math.PI],
    ];
    WORKSHOP_HOUSES.forEach((hCfg, idx) => {
      const [hx, hz, rotY] = townCoords[idx];
      const house = createVillageHouse(hCfg);
      house.position.set(hx, 0, hz);
      house.rotation.y = rotY;
      this.scene.add(house);
      this.houseViews[hCfg.id] = house;
      this.interactables.push(house.userData.hitBox);

      this.createBadge(
        `house_${hCfg.id}`,
        new THREE.Vector3(hx, 4.6, hz),
        'house-world-badge',
        () => this.onInteract && this.onInteract({ interactType: 'workshop', houseId: hCfg.id })
      );
    });
  }

  syncOpenWorldTrees(treesState) {
    while (this.arcadeTreeViews.length < treesState.length) {
      const idx = this.arcadeTreeViews.length;
      const tData = treesState[idx];
      const mesh = createOpenWorldTree(tData.biome, tData.scale || 1.0);
      mesh.position.set(tData.x, 0, tData.z);
      mesh.rotation.y = (idx * 1.7) % (Math.PI * 2);
      this.scene.add(mesh);
      this.arcadeTreeViews.push(mesh);
    }

    for (let i = 0; i < treesState.length; i++) {
      const st = treesState[i];
      const view = this.arcadeTreeViews[i];
      const { crownPivot } = view.userData;

      if (st.state === 'mature') {
        crownPivot.visible = true;
        crownPivot.scale.setScalar(1);
        crownPivot.rotation.set(
          Math.sin(st.shakeTimer * 36) * st.shakeAmp,
          0,
          Math.cos(st.shakeTimer * 36) * st.shakeAmp
        );
      } else if (st.state === 'falling') {
        crownPivot.visible = true;
        crownPivot.rotation.set(0, st.fallDir, st.fallProgress * (Math.PI / 2));
        crownPivot.scale.setScalar(1 - st.fallProgress * 0.2);
      } else if (st.state === 'stump') {
        crownPivot.visible = false;
      } else if (st.state === 'growing') {
        crownPivot.visible = true;
        crownPivot.rotation.set(0, 0, 0);
        crownPivot.scale.setScalar(Math.max(0.18, st.growProgress));
      }
    }
  }

  syncGroundLogs(groundLogs) {
    while (this.groundLogMeshes.length < groundLogs.length) {
      const m = createLogMesh('rawLogs');
      m.scale.set(0.92, 0.92, 0.92);
      this.scene.add(m);
      this.groundLogMeshes.push(m);
    }
    for (let i = 0; i < this.groundLogMeshes.length; i++) {
      const mesh = this.groundLogMeshes[i];
      if (i < groundLogs.length) {
        const gl = groundLogs[i];
        mesh.visible = true;
        mesh.position.set(gl.x, 0.2 + Math.sin(gl.bob) * 0.04, gl.z);
        mesh.rotation.y = gl.rotY;
      } else {
        mesh.visible = false;
      }
    }
  }

  createBadge(key, worldPos, className, onClick = null) {
    const el = document.createElement('div');
    el.className = `world-badge ${className}`;
    if (onClick) {
      el.style.pointerEvents = 'auto';
      el.style.cursor = 'pointer';
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        onClick();
      });
    }
    this.labelsEl.appendChild(el);
    this.worldBadges.set(key, { el, worldPos });
  }

  bindPCInputEvents() {
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.dragMoved = false;
      this.pointerButton = e.button;
      this.lastPointer.x = e.clientX;
      this.lastPointer.y = e.clientY;
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      if (Math.hypot(dx, dy) > 4) this.dragMoved = true;
      this.lastPointer.x = e.clientX;
      this.lastPointer.y = e.clientY;

      if (this.currentMode === 'factory') {
        if (this.pointerButton === 2 || e.shiftKey) {
          // Right-click drag: 360° 3D Orbit & Tilt!
          this.rtsYaw -= dx * 0.0065;
          this.rtsPitch = THREE.MathUtils.clamp(this.rtsPitch + dy * 0.0055, 0.24, 1.25);
        } else {
          // Left-click drag: Camera-relative ground pan!
          const panScale = 0.0022 * this.rtsDist;
          const forwardX = -Math.sin(this.rtsYaw);
          const forwardZ = -Math.cos(this.rtsYaw);
          const rightX = Math.cos(this.rtsYaw);
          const rightZ = -Math.sin(this.rtsYaw);

          this.rtsTarget.x -= (rightX * dx - forwardX * dy) * panScale;
          this.rtsTarget.z -= (rightZ * dx - forwardZ * dy) * panScale;
          this.rtsTarget.x = THREE.MathUtils.clamp(this.rtsTarget.x, -85, 85);
          this.rtsTarget.z = THREE.MathUtils.clamp(this.rtsTarget.z, -85, 85);
        }
      } else {
        // Tractor or Walk mode: Drag mouse (Left or Right) to orbit 3rd-person camera!
        this.chaseYawOffset -= dx * 0.0065;
        this.chasePitch = THREE.MathUtils.clamp(this.chasePitch + dy * 0.0048, 0.16, 0.88);
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (!this.isDragging) return;
      const wasClick = !this.dragMoved && e.button === 0 && e.target === this.canvas;
      this.isDragging = false;
      this.pointerButton = -1;

      if (wasClick) {
        const rect = this.canvas.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, this.camera);
        const hits = raycaster.intersectObjects(this.interactables, false);
        if (hits.length > 0 && this.onInteract) {
          this.onInteract(hits[0].object.userData);
        }
      }
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (this.currentMode === 'factory') {
          this.rtsDist = THREE.MathUtils.clamp(this.rtsDist + Math.sign(e.deltaY) * 4.5, 11, 95);
        } else {
          this.chaseDist = THREE.MathUtils.clamp(this.chaseDist + Math.sign(e.deltaY) * 1.6, 6.5, 28);
        }
      },
      { passive: false }
    );

    window.addEventListener('resize', () => this.resize());
  }

  focusPosition(x, z, dist = 34) {
    this.rtsTarget.set(x, 0, z);
    this.rtsDist = dist;
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth || window.innerWidth;
    const h = parent.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.frameRect = { width: w, height: h };
  }

  syncTractorStack(stackGroup, count) {
    while (stackGroup.children.length < count) {
      const log = createLogMesh('rawLogs');
      log.scale.set(0.95, 0.82, 0.82);
      stackGroup.add(log);
    }
    for (let i = 0; i < stackGroup.children.length; i++) {
      const m = stackGroup.children[i];
      if (i < count) {
        m.visible = true;
        const col = i % 2;
        const row = Math.floor(i / 2);
        m.position.set((col - 0.5) * 0.46, row * 0.25, 0);
      } else {
        m.visible = false;
      }
    }
  }

  syncHelperStack(stackGroup, count, swayPhase = 0) {
    while (stackGroup.children.length < count) {
      const log = createLogMesh('rawLogs');
      log.scale.set(0.75, 0.72, 0.72);
      stackGroup.add(log);
    }
    for (let i = 0; i < stackGroup.children.length; i++) {
      const m = stackGroup.children[i];
      if (i < count) {
        m.visible = true;
        m.position.set(Math.sin(swayPhase - i * 0.35) * (i * 0.025), i * 0.22, 0);
      } else {
        m.visible = false;
      }
    }
  }

  render(sim, dt, elapsed) {
    this.currentMode = sim.state.cameraMode;
    const mats = getMaterials();

    // Time of Day Lighting & Animated River + Drifting Clouds
    this.applyTimeOfDay(sim.state.timeOfDay || 'day');
    mats.textures.waterTex.offset.y -= dt * 0.24;

    this.clouds.forEach((c) => {
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 135) c.mesh.position.x = -135;
    });

    // Factory Chimney Gentle Smoke
    this._chimneyTimer = (this._chimneyTimer || 0) + dt;
    if (this._chimneyTimer >= 0.45 && this.roofStructure?.userData?.chimneyTip) {
      this._chimneyTimer = 0;
      const cPos = new THREE.Vector3();
      this.roofStructure.userData.chimneyTip.getWorldPosition(cPos);
      this.particles.spawnSmoke(cPos);
    }

    // 1. Update Tractor & Foreman Walking Character
    const tr = sim.tractor;
    this.tractorMesh.position.set(tr.x, 0, tr.z);
    this.tractorMesh.rotation.y = tr.angle;
    this.tractorMesh.userData.driver.visible = sim.state.cameraMode !== 'walk';

    const sawScale = 1 + (sim.state.arcade.sawLevel - 1) * 0.14;
    this.tractorMesh.userData.sawDisc.scale.setScalar(sawScale);
    this.tractorMesh.userData.sawDisc.rotation.z += dt * (18 + sim.state.arcade.sawLevel * 3);
    this.tractorMesh.userData.sawDiscGold.visible = sim.state.arcade.sawLevel >= 3;
    this.tractorMesh.userData.sawDiscGold.rotation.z -= dt * 24;

    if (tr.speed > 0.4) {
      const wheelSpin = dt * tr.speed * 1.8;
      this.tractorMesh.userData.rearWheelL.rotation.x += wheelSpin;
      this.tractorMesh.userData.rearWheelR.rotation.x += wheelSpin;
      this.tractorMesh.userData.frontWheelL.rotation.x += wheelSpin * 1.4;
      this.tractorMesh.userData.frontWheelR.rotation.x += wheelSpin * 1.4;
    }
    this.syncTractorStack(this.tractorMesh.userData.stackRoot, Math.min(28, tr.carrying));

    tr.smokeTimer = (tr.smokeTimer || 0) + dt;
    const smokeInterval = tr.boosting ? 0.07 : tr.speed > 0.5 ? 0.16 : 0.45;
    if (tr.smokeTimer > smokeInterval) {
      tr.smokeTimer = 0;
      const tipWorld = new THREE.Vector3();
      this.tractorMesh.userData.exhaustTip.getWorldPosition(tipWorld);
      this.particles.spawnSmoke(tipWorld);
    }

    // Foreman On-Foot Character
    const fm = sim.foreman;
    this.foremanMesh.visible = sim.state.cameraMode === 'walk';
    if (this.foremanMesh.visible) {
      this.foremanMesh.position.set(fm.x, 0, fm.z);
      this.foremanMesh.rotation.y = fm.angle;
      const legSwing = Math.sin(elapsed * 13) * (fm.moving ? 0.65 : 0.04);
      this.foremanMesh.userData.leftLeg.rotation.x = legSwing;
      this.foremanMesh.userData.rightLeg.rotation.x = -legSwing;
      this.foremanMesh.userData.leftArm.rotation.x = -legSwing * 0.8;
      this.foremanMesh.userData.rightArm.rotation.x = legSwing * 0.8;
    }

    this.syncOpenWorldTrees(sim.arcadeTrees);
    this.syncGroundLogs(sim.groundLogs);

    const fenceVis = Math.min(18, Math.floor(sim.state.arcade.baseWoodPile / 2));
    for (let i = 0; i < this.arcadeFenceStack.length; i++) {
      this.arcadeFenceStack[i].visible = i < fenceVis;
    }

    const benchUnlocked = sim.state.arcade.sawBenchUnlocked;
    this.arcadeBenchUnlockedGroup.visible = benchUnlocked;
    if (benchUnlocked) this.arcadeBenchBlade.rotation.z += dt * 20;
    const benchBadge = this.worldBadges.get('arcadeBench');
    if (benchBadge) {
      benchBadge.el.innerHTML = benchUnlocked
        ? `<span class="wb-tag green">Bàn Cưa: ${Math.floor(sim.state.arcade.sawBenchBuffer)}/500</span>`
        : `<span class="wb-tag blue">Mở Bàn Cưa ($${formatNumber(300 - sim.state.arcade.sawBenchPaid)})</span>`;
    }

    const pk = sim.pickupTruck;
    this.redPickupMesh.position.x = -17.8 + pk.driveOffset;
    const bedLogs = this.redPickupMesh.userData.bedLogs;
    const filledRatio = Math.round((pk.loaded / pk.capacity) * 10);
    for (let i = 0; i < bedLogs.length; i++) bedLogs[i].visible = i < filledRatio;

    const pickupBadge = this.worldBadges.get('pickupTruck');
    if (pickupBadge) {
      pickupBadge.el.innerHTML =
        pk.state === 'parked'
          ? `<span class="wb-tag red">Xe Bán Tải ${pk.loaded}/${pk.capacity}</span>`
          : `<span class="wb-tag gold">Đang xuất hàng...</span>`;
    }

    while (this.helperViews.length < sim.helpers.length) {
      const hv = createWorker('arcadeHelper');
      this.scene.add(hv);
      this.helperViews.push(hv);
    }
    for (let i = 0; i < this.helperViews.length; i++) {
      const hv = this.helperViews[i];
      if (i < sim.helpers.length) {
        const h = sim.helpers[i];
        hv.visible = true;
        hv.position.set(h.x, 0, h.z);
        hv.rotation.y = h.angle;
        const swing = Math.sin(elapsed * 12 + i) * (h.moving ? 0.55 : 0.05);
        hv.userData.leftLeg.rotation.x = swing;
        hv.userData.rightLeg.rotation.x = -swing;
        this.syncHelperStack(hv.userData.stackRoot, Math.min(12, h.carrying), elapsed * 7 + i);
      } else {
        hv.visible = false;
      }
    }

    // 2. Managed Forests & Crane Log Truck
    FOREST_LOTS.forEach((lotCfg) => {
      const lotState = sim.state.forests[lotCfg.id];
      const view = this.forestLotViews[lotCfg.id];
      if (!view || !lotState) return;

      view.planter.visible = lotState.unlocked && sim.state.planterCount > 0;
      view.lumberjack.visible = lotState.unlocked;

      if (view.speciesApplied !== lotState.species) {
        const sp = TREE_SPECIES[lotState.species] || TREE_SPECIES.pine;
        view.treeViews.forEach((tv) => {
          tv.userData.matB.color.setHex(sp.colorBottom);
          tv.userData.matM.color.setHex(sp.colorMid);
          tv.userData.matT.color.setHex(sp.colorTop);
        });
        view.speciesApplied = lotState.species;
      }

      const trees = sim.forestTrees[lotCfg.id] || [];
      view.treeViews.forEach((tv, idx) => {
        if (!lotState.unlocked) {
          tv.userData.crownPivot.visible = idx % 2 === 0;
          tv.userData.crownPivot.scale.setScalar(0.55);
          return;
        }
        const ts = trees[idx];
        if (!ts) return;
        if (ts.stage === 'stump') tv.userData.crownPivot.visible = false;
        else {
          tv.userData.crownPivot.visible = true;
          tv.userData.crownPivot.scale.setScalar(0.2 + ts.growth * 0.8);
        }
      });

      if (lotState.unlocked) {
        view.lumberjack.position.x = Math.sin(elapsed * 1.3 + lotCfg.unlockCost) * 2.2;
        view.lumberjack.position.z = Math.cos(elapsed * 0.9) * 3.8;
        if (view.lumberjack.userData.toolPivot) {
          view.lumberjack.userData.toolPivot.rotation.x = Math.sin(elapsed * 9) * 0.65;
        }
        view.planter.position.x = Math.cos(elapsed * 1.1) * -2.1;
        view.planter.position.z = Math.sin(elapsed * 0.85) * 3.8;
      }
    });

    const fPileCount = Math.min(12, Math.floor(sim.state.buffers.forestLogs / 2));
    this.forestRoadPile.forEach((m, i) => {
      m.visible = i < fPileCount;
    });

    const ct = sim.craneTruck;
    this.craneTruckMesh.position.set(ct.x, 0, -4.8);
    this.craneTruckMesh.rotation.y = ct.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    this.craneTruckMesh.userData.craneTurret.rotation.y =
      ct.phase === 'loading' || ct.phase === 'unloading' ? Math.sin(elapsed * 5) * 1.1 : 0;
    this.craneTruckMesh.userData.clawLog.visible = ct.phase === 'loading' || ct.phase === 'unloading';
    this.craneTruckMesh.userData.cargoLogs.forEach((m, idx) => {
      m.visible = idx < Math.ceil((ct.carrying / Math.max(1, ct.capacity)) * 6);
    });

    // 3. Sawmill Machines & Forklifts
    const rawVis = Math.min(18, Math.ceil(sim.state.buffers.rawLogs / 2));
    this.rawYardStack.forEach((m, i) => {
      m.visible = i < rawVis;
    });

    MACHINES_CONFIG.forEach((cfg) => {
      const mst = sim.state.machines[cfg.id];
      const view = this.machineViews[cfg.id];
      const ud = view.userData;

      if (!mst.unlocked) {
        ud.lockedGroup.visible = true;
        ud.unlockedGroup.visible = false;
        ud.padMesh.material = mats.hazardLockedPad;
      } else {
        ud.lockedGroup.visible = false;
        ud.unlockedGroup.visible = true;
        ud.padMesh.material = mats.hazardPad;

        const evolved = mst.level >= 25;
        ud.tier1Group.visible = !evolved;
        ud.tier2Group.visible = evolved;

        if (ud.rotorMesh && !mst.sleeping && mst.working) {
          if (cfg.stage === 'sanding') ud.rotorMesh.rotation.x += dt * 14;
          else ud.rotorMesh.rotation.z += dt * 18;
        }

        if (ud.workerA && !mst.sleeping && mst.working) {
          const armSwing = Math.sin(elapsed * 11) * 0.55;
          ud.workerA.userData.leftArm.rotation.x = armSwing;
          ud.workerA.userData.rightArm.rotation.x = -armSwing;
          if (ud.workerB) {
            ud.workerB.userData.leftArm.rotation.x = -armSwing;
            ud.workerB.userData.rightArm.rotation.x = armSwing;
          }
        }

        if (mst.working && !mst.sleeping) {
          const p = mst.progress;
          ud.activeInputMesh.visible = p < 0.5;
          ud.activeOutputMesh.visible = p >= 0.5;
          if (p < 0.5) ud.activeInputMesh.position.z = -1.45 + p * 2.9;
          else ud.activeOutputMesh.position.z = -1.45 + p * 2.9;
        } else {
          ud.activeInputMesh.visible = false;
          ud.activeOutputMesh.visible = false;
        }

        const inCount = Math.min(6, Math.ceil(sim.getInputBufferCount(cfg.inputType) / 3));
        ud.inputStack.forEach((m, i) => {
          m.visible = i < inCount;
        });
        const outCount = Math.min(8, Math.ceil((mst.outputBuffer || 0) / 2));
        ud.outputStack.forEach((m, i) => {
          m.visible = i < outCount;
        });
      }

      const badge = this.worldBadges.get(`machine_${cfg.id}`);
      if (badge) {
        if (!mst.unlocked) {
          const canBuy = sim.state.cash >= cfg.unlockCost;
          badge.el.innerHTML = `<div class="mb-locked ${canBuy ? 'affordable' : ''}">
            <span>${cfg.viName}</span>
            <strong>$${formatNumber(cfg.unlockCost)}</strong>
          </div>`;
        } else if (mst.sleeping) {
          badge.el.innerHTML = `<div class="mb-sleep">Zzz (Nhấp đánh thức!)</div>`;
        } else {
          const mgr = sim.state.managers[cfg.managerId];
          const mgrTag = mgr && mgr.unlocked ? `★ ${mgr.name}` : 'Thủ công';
          badge.el.innerHTML = `<div class="mb-active ${mst.level >= 25 ? 'evolved' : ''}">
            <span class="mb-lvl">${cfg.viName} • Lv.${mst.level} (${mgrTag})</span>
            <div class="mb-bar"><div class="mb-fill" style="width:${Math.round(mst.progress * 100)}%"></div></div>
          </div>`;
        }
      }
    });

    this.forkliftViews.forEach((fkView, idx) => {
      const fk = sim.forklifts[idx];
      if (!fk) return;
      fkView.position.set(fk.x, 0, fk.z);
      fkView.rotation.y = fk.dir > 0 ? 0 : Math.PI;
      fkView.userData.cargoMesh.visible = fk.carrying > 0;
      fkView.userData.forkGroup.position.y = fk.carrying > 0 ? 0.55 : 0.25;
    });

    const pkgBadge = this.worldBadges.get('packaging');
    if (pkgBadge) {
      const totalStock = Math.floor(
        sim.state.warehouse.cants + sim.state.warehouse.roughPlanks + sim.state.warehouse.smoothLumber
      );
      pkgBadge.el.innerHTML = `<div class="pkg-pill">Kho Đóng Gói: <strong>${totalStock}</strong> kiện • Đơn hàng</div>`;
    }

    const dtState = sim.deliveryTruck;
    this.deliveryTruckMesh.position.z = 36.8 + dtState.zOffset;
    this.deliveryTruckMesh.userData.cargo.forEach((m, idx) => {
      m.visible = dtState.loadedVisual > idx;
    });

    if (this.vipVanMesh) {
      this.vipVanMesh.visible = sim.vipOffer.active;
      this.vipVanMesh.position.x = -11.8 + (sim.vipOffer.active ? 0 : -12);
    }
    const vipBadge = this.worldBadges.get('vipVan');
    if (vipBadge) {
      vipBadge.el.style.display = sim.vipOffer.active ? 'block' : 'none';
      if (sim.vipOffer.active) {
        vipBadge.el.innerHTML = `<div class="vip-pill">VIP Đầu Tư: <strong>+$${formatNumber(sim.vipOffer.cashReward)}</strong>!</div>`;
      }
    }

    WORKSHOP_HOUSES.forEach((hCfg) => {
      const hState = sim.state.houses[hCfg.id];
      const hView = this.houseViews[hCfg.id];
      if (!hState || !hView) return;
      hView.userData.builtGroup.visible = hState.builtCount > 0;
      hView.userData.scaffoldGroup.visible = hState.building;

      const hBadge = this.worldBadges.get(`house_${hCfg.id}`);
      if (hBadge) {
        hBadge.el.innerHTML = hState.building
          ? `<div class="house-pill building">Đang xây ${Math.round(hState.progress * 100)}%</div>`
          : `<div class="house-pill">${hCfg.name.split('(')[0].trim()} ${hState.builtCount > 0 ? `(Cấp ${hState.builtCount})` : ''}</div>`;
      }
    });

    // 4. Update 3 PC Camera Modes!
    this.updatePCCamera(sim, dt);
    this.skyDome.position.copy(this.camera.position);

    this.updateWorldBadges();
    this.particles.update(dt, this.camera, this.frameRect);
    this.renderer.render(this.scene, this.camera);
  }

  updatePCCamera(sim, dt) {
    if (!this.desiredCamPos) this.desiredCamPos = new THREE.Vector3();
    if (!this.desiredLookAt) this.desiredLookAt = new THREE.Vector3();
    if (!this.currentLookAt) this.currentLookAt = new THREE.Vector3(-10, 1.5, 5);

    const keys = sim.keys;

    if (sim.state.cameraMode === 'factory') {
      // RTS Keyboard Panning (WASD / Arrows) + Q/E Rotation!
      const panSpd = 26 * dt * (this.rtsDist / 36);
      const fwdX = -Math.sin(this.rtsYaw);
      const fwdZ = -Math.cos(this.rtsYaw);
      const rightX = Math.cos(this.rtsYaw);
      const rightZ = -Math.sin(this.rtsYaw);

      if (keys.up) {
        this.rtsTarget.x += fwdX * panSpd;
        this.rtsTarget.z += fwdZ * panSpd;
      }
      if (keys.down) {
        this.rtsTarget.x -= fwdX * panSpd;
        this.rtsTarget.z -= fwdZ * panSpd;
      }
      if (keys.right) {
        this.rtsTarget.x += rightX * panSpd;
        this.rtsTarget.z += rightZ * panSpd;
      }
      if (keys.left) {
        this.rtsTarget.x -= rightX * panSpd;
        this.rtsTarget.z -= rightZ * panSpd;
      }
      if (keys.rotLeft) this.rtsYaw += 1.6 * dt;
      if (keys.rotRight) this.rtsYaw -= 1.6 * dt;

      this.rtsTarget.x = THREE.MathUtils.clamp(this.rtsTarget.x, -85, 85);
      this.rtsTarget.z = THREE.MathUtils.clamp(this.rtsTarget.z, -85, 85);

      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 44, dt * 6);
      this.camera.updateProjectionMatrix();

      const horiz = Math.cos(this.rtsPitch) * this.rtsDist;
      const vert = Math.sin(this.rtsPitch) * this.rtsDist;
      this.desiredCamPos.set(
        this.rtsTarget.x + Math.sin(this.rtsYaw) * horiz,
        Math.max(2.5, vert),
        this.rtsTarget.z + Math.cos(this.rtsYaw) * horiz
      );
      this.desiredLookAt.set(this.rtsTarget.x, 1.2, this.rtsTarget.z);
    } else if (sim.state.cameraMode === 'walk') {
      const fm = sim.foreman;
      if (keys.rotLeft) this.chaseYawOffset += 1.8 * dt;
      if (keys.rotRight) this.chaseYawOffset -= 1.8 * dt;

      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 54, dt * 6);
      this.camera.updateProjectionMatrix();

      const camAngle = fm.angle + Math.PI + this.chaseYawOffset;
      const d = Math.min(14, this.chaseDist * 0.72);
      const horiz = Math.cos(this.chasePitch) * d;
      const vert = Math.sin(this.chasePitch) * d + 1.6;
      this.desiredCamPos.set(
        fm.x + Math.sin(camAngle) * horiz,
        Math.max(1.8, vert),
        fm.z + Math.cos(camAngle) * horiz
      );
      this.desiredLookAt.set(fm.x, 1.5, fm.z);
    } else {
      // 'tractor' mode: Horizon-Rich 3rd-Person Chase OR [C] First-Person Cabin Hood View!
      const tr = sim.tractor;
      if (keys.rotLeft) this.chaseYawOffset += 1.8 * dt;
      if (keys.rotRight) this.chaseYawOffset -= 1.8 * dt;

      if (this.cabinView) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 64, dt * 8);
        this.camera.updateProjectionMatrix();
        this.desiredCamPos.set(
          tr.x + Math.sin(tr.angle) * 0.15,
          2.35,
          tr.z + Math.cos(tr.angle) * 0.15
        );
        this.desiredLookAt.set(
          tr.x + Math.sin(tr.angle) * 14,
          1.4,
          tr.z + Math.cos(tr.angle) * 14
        );
      } else {
        const targetFov = tr.boosting ? 62 : 54;
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, dt * 6);
        this.camera.updateProjectionMatrix();

        // Gently auto-recenter chase yaw when driving unless dragging mouse
        if (!this.isDragging && tr.speed > 2.5) {
          this.chaseYawOffset = THREE.MathUtils.lerp(this.chaseYawOffset, 0, dt * 1.4);
        }

        const camAngle = tr.angle + Math.PI + this.chaseYawOffset;
        const horiz = Math.cos(this.chasePitch) * this.chaseDist;
        const vert = Math.sin(this.chasePitch) * this.chaseDist + 1.8;

        this.desiredCamPos.set(
          tr.x + Math.sin(camAngle) * horiz,
          Math.max(2.2, vert),
          tr.z + Math.cos(camAngle) * horiz
        );
        this.desiredLookAt.set(
          tr.x + Math.sin(tr.angle) * 3.8,
          1.65,
          tr.z + Math.cos(tr.angle) * 3.8
        );
      }
    }

    const lerpRate = this.cabinView && sim.state.cameraMode === 'tractor' ? 18 : 8.5;
    this.camera.position.lerp(this.desiredCamPos, Math.min(1, dt * lerpRate));
    this.currentLookAt.lerp(this.desiredLookAt, Math.min(1, dt * (lerpRate + 2)));
    this.camera.lookAt(this.currentLookAt);
  }

  updateWorldBadges() {
    if (!this.frameRect || this.frameRect.width === 0) return;
    const proj = new THREE.Vector3();
    for (const [key, item] of this.worldBadges.entries()) {
      if (item.el.style.display === 'none' && key === 'vipVan') continue;
      const dist = this.camera.position.distanceTo(item.worldPos);
      if (dist > 68) {
        item.el.style.visibility = 'hidden';
        continue;
      }

      proj.copy(item.worldPos);
      proj.project(this.camera);

      if (proj.z > 1 || proj.x < -1.1 || proj.x > 1.1 || proj.y < -1.1 || proj.y > 1.1) {
        item.el.style.visibility = 'hidden';
        continue;
      }
      const x = (proj.x * 0.5 + 0.5) * this.frameRect.width;
      const y = (-proj.y * 0.5 + 0.5) * this.frameRect.height;
      item.el.style.visibility = 'visible';
      item.el.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }
}
