import * as THREE from 'three';

function makeCanvasTexture(width, height, drawFn, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeatX > 1 || repeatY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

export function createSawBladeTexture() {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    const outerR = 122;
    const innerR = 92;
    const teeth = 24;

    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const aTip = a0 + (0.64 / teeth) * Math.PI * 2;
      const aNext = ((i + 1) / teeth) * Math.PI * 2;
      if (i === 0) ctx.moveTo(cx + Math.cos(a0) * innerR, cy + Math.sin(a0) * innerR);
      ctx.lineTo(cx + Math.cos(aTip) * outerR, cy + Math.sin(aTip) * outerR);
      ctx.lineTo(cx + Math.cos(aNext) * innerR, cy + Math.sin(aNext) * innerR);
    }
    ctx.closePath();

    const grad = ctx.createRadialGradient(cx, cy, 14, cx, cy, outerR);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, '#e9ecef');
    grad.addColorStop(0.85, '#adb5bd');
    grad.addColorStop(1, '#f8f9fa');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#6c757d';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 28, 0, Math.PI * 2);
    ctx.fillStyle = '#495057';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#212529';
    ctx.fill();
  });
}

export function createWoodRingTexture() {
  return makeCanvasTexture(128, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    ctx.fillStyle = '#e6be8a';
    ctx.fillRect(0, 0, w, h);
    [52, 42, 31, 20, 10].forEach((r, idx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = idx % 2 === 0 ? '#b88449' : '#d6aa72';
      ctx.lineWidth = 3;
      ctx.stroke();
    });
  });
}

export function createLushGrassTexture() {
  return makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#4ea832';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 650; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        ctx.fillStyle = i % 3 === 0 ? '#5bbd3b' : i % 3 === 1 ? '#439429' : '#68cc45';
        ctx.fillRect(x, y, 4, 8);
      }
    },
    26,
    26
  );
}

export function createRoadAsphaltTexture() {
  return makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#434952';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#dee2e6';
      ctx.fillRect(10, 0, 6, h);
      ctx.fillRect(w - 16, 0, 6, h);
      ctx.fillStyle = '#fcc419';
      for (let y = 16; y < h; y += 64) {
        ctx.fillRect(w / 2 - 4, y, 8, 34);
      }
    },
    1,
    18
  );
}

export function createWaterWaveTexture() {
  return makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#1b85c9';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 24; i++) {
        const x = (i * 37) % w;
        const y = (i * 53) % h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 18, y - 8, x + 36, y);
        ctx.stroke();
      }
    },
    4,
    22
  );
}

export function createHazardPadTexture(locked = false) {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = locked ? '#6e737b' : '#5f656e';
    ctx.fillRect(0, 0, w, h);

    const border = 14;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.rect(border, border, w - border * 2, h - border * 2);
    ctx.clip('evenodd');

    ctx.fillStyle = '#f59f00';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#212529';
    ctx.lineWidth = 14;
    for (let i = -h; i < w + h; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h, h);
      ctx.stroke();
    }
    ctx.restore();
  });
}

export function createPackagingRoofTexture() {
  return makeCanvasTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f1f3f5';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ced4da';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#1864ab';
    ctx.font = '900 54px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PACKAGING', w / 2, h / 2);
  });
}

export function createChevronTexture() {
  return makeCanvasTexture(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.moveTo(22, 18);
    ctx.lineTo(66, 18);
    ctx.lineTo(106, 64);
    ctx.lineTo(66, 110);
    ctx.lineTo(22, 110);
    ctx.lineTo(60, 64);
    ctx.closePath();
    ctx.fill();
  });
}

export function createUnlockBracketTexture(color = '#1c7ed6') {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.roundRect(18, 18, w - 36, h - 36, 22);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    const len = 58;
    const m = 18;
    [
      [m, m + len, m, m, m + len, m],
      [w - m - len, m, w - m, m, w - m, m + len],
      [m, h - m - len, m, h - m, m + len, h - m],
      [w - m - len, h - m, w - m, h - m, w - m, h - m - len],
    ].forEach(([x1, y1, x2, y2, x3, y3]) => {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.stroke();
    });
  });
}

export function createWhiteDropPadTexture() {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.roundRect(14, 14, w - 28, h - 28, 20);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 12;
    ctx.stroke();
  });
}

// Custom Atmospheric Sky Dome Shader (Supports Day, Sunset & Starlit Night!)
export function createSkyDomeMesh() {
  const geo = new THREE.SphereGeometry(230, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x1c7ed6) },
      horizonColor: { value: new THREE.Color(0xa5d8ff) },
      sunDir: { value: new THREE.Vector3(0.4, 0.6, -0.5).normalize() },
      sunColor: { value: new THREE.Color(0xfff3bf) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y * 1.35, 0.0, 1.0);
        vec3 col = mix(horizonColor, topColor, pow(h, 0.65));
        float sunAmt = max(dot(dir, sunDir), 0.0);
        col += sunColor * pow(sunAmt, 48.0) * 0.85;
        col += sunColor * pow(sunAmt, 6.0) * 0.16;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

let cachedMaterials = null;

export function getMaterials() {
  if (cachedMaterials) return cachedMaterials;

  const woodRingTex = createWoodRingTexture();
  const sawBladeTex = createSawBladeTexture();
  const grassTex = createLushGrassTexture();
  const roadTex = createRoadAsphaltTexture();
  const waterTex = createWaterWaveTexture();
  const hazardTex = createHazardPadTexture(false);
  const hazardLockedTex = createHazardPadTexture(true);
  const packagingTex = createPackagingRoofTexture();
  const chevronTex = createChevronTexture();
  const unlockPadTex = createUnlockBracketTexture('#1971c2');
  const dropPadTex = createWhiteDropPadTexture();

  cachedMaterials = {
    textures: {
      woodRingTex,
      sawBladeTex,
      grassTex,
      roadTex,
      waterTex,
      hazardTex,
      hazardLockedTex,
      packagingTex,
      chevronTex,
      unlockPadTex,
      dropPadTex,
    },
    worldGrass: new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92, metalness: 0.0 }),
    autumnGrass: new THREE.MeshStandardMaterial({ color: 0x7cb342, roughness: 0.9 }),
    goldenGrass: new THREE.MeshStandardMaterial({ color: 0x8bc34a, roughness: 0.88 }),
    sandyRoad: new THREE.MeshStandardMaterial({ color: 0xd8b480, roughness: 0.92 }),
    highwayRoad: new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.82 }),
    riverWater: new THREE.MeshStandardMaterial({
      map: waterTex,
      color: 0x2299dd,
      roughness: 0.16,
      metalness: 0.25,
      transparent: true,
      opacity: 0.9,
    }),
    rockGrey: new THREE.MeshStandardMaterial({ color: 0x6c757d, roughness: 0.88, flatShading: true }),
    mountainDark: new THREE.MeshStandardMaterial({ color: 0x495663, roughness: 0.92, flatShading: true }),
    snowWhite: new THREE.MeshStandardMaterial({ color: 0xf8f9fa, roughness: 0.65, flatShading: true }),
    cloudWhite: new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 }),
    concreteFloor: new THREE.MeshStandardMaterial({ color: 0x868b94, roughness: 0.85 }),
    asphalt: new THREE.MeshStandardMaterial({ color: 0x525862, roughness: 0.82 }),
    wallWhite: new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.65 }),
    wallTrimRed: new THREE.MeshStandardMaterial({ color: 0xd9383a, roughness: 0.5 }),
    wallTrimBlue: new THREE.MeshStandardMaterial({ color: 0x1c64d1, roughness: 0.5 }),
    barkBrown: new THREE.MeshStandardMaterial({ color: 0x7c4d25, roughness: 0.88 }),
    woodEnd: new THREE.MeshStandardMaterial({ map: woodRingTex, roughness: 0.78 }),
    peeledWood: new THREE.MeshStandardMaterial({ color: 0xdba463, roughness: 0.7 }),
    cantOrange: new THREE.MeshStandardMaterial({ color: 0xe88b28, roughness: 0.6 }),
    roughPlank: new THREE.MeshStandardMaterial({ color: 0xf0b45b, roughness: 0.65 }),
    smoothPlank: new THREE.MeshStandardMaterial({ color: 0xffe09e, roughness: 0.25, metalness: 0.1 }),
    tractorRed: new THREE.MeshStandardMaterial({ color: 0xd92626, roughness: 0.34, metalness: 0.18 }),
    pickupRed: new THREE.MeshStandardMaterial({ color: 0xc94a44, roughness: 0.42, metalness: 0.12 }),
    tireBlack: new THREE.MeshStandardMaterial({ color: 0x212529, roughness: 0.85 }),
    hubSilver: new THREE.MeshStandardMaterial({ color: 0xd0d7de, roughness: 0.3, metalness: 0.65 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x3b424b, roughness: 0.45, metalness: 0.55 }),
    yellowCab: new THREE.MeshStandardMaterial({ color: 0xf59f00, roughness: 0.36, metalness: 0.15 }),
    orangeTruck: new THREE.MeshStandardMaterial({ color: 0xe8590c, roughness: 0.38, metalness: 0.12 }),
    glassCyan: new THREE.MeshStandardMaterial({ color: 0x74c0fc, roughness: 0.15, metalness: 0.35 }),
    lampGlow: new THREE.MeshBasicMaterial({ color: 0xffe066 }),
    windowWarm: new THREE.MeshStandardMaterial({
      color: 0xffe8a3,
      emissive: 0xffb703,
      emissiveIntensity: 0.2,
      roughness: 0.25,
    }),
    skinYellow: new THREE.MeshLambertMaterial({ color: 0xfce356 }),
    skinWarm: new THREE.MeshLambertMaterial({ color: 0xf1c27d }),
    helmetBlue: new THREE.MeshStandardMaterial({ color: 0x1c7ed6, roughness: 0.4 }),
    helmetYellow: new THREE.MeshStandardMaterial({ color: 0xfcc419, roughness: 0.4 }),
    helmetGreen: new THREE.MeshStandardMaterial({ color: 0x40c057, roughness: 0.4 }),
    vestOrange: new THREE.MeshLambertMaterial({ color: 0xf76707 }),
    shirtBlue: new THREE.MeshLambertMaterial({ color: 0x228be6 }),
    shirtGreen: new THREE.MeshLambertMaterial({ color: 0x2f9e44 }),
    fenceWood: new THREE.MeshStandardMaterial({ color: 0x9c6635, roughness: 0.85 }),
    bridgePlank: new THREE.MeshStandardMaterial({ color: 0xb07840, roughness: 0.82 }),
    sawBlade: new THREE.MeshBasicMaterial({
      map: sawBladeTex,
      transparent: true,
      alphaTest: 0.15,
      side: THREE.DoubleSide,
    }),
    sawBladeGold: new THREE.MeshBasicMaterial({
      map: sawBladeTex,
      color: 0xffe066,
      transparent: true,
      alphaTest: 0.15,
      side: THREE.DoubleSide,
    }),
    hazardPad: new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.8 }),
    hazardLockedPad: new THREE.MeshStandardMaterial({ map: hazardLockedTex, roughness: 0.85 }),
    packagingRoof: new THREE.MeshStandardMaterial({ map: packagingTex, roughness: 0.65 }),
    chevronMat: new THREE.MeshBasicMaterial({ map: chevronTex, transparent: true, depthWrite: false }),
    unlockPadMat: new THREE.MeshBasicMaterial({ map: unlockPadTex, transparent: true, depthWrite: false }),
    dropPadMat: new THREE.MeshBasicMaterial({ map: dropPadTex, transparent: true, depthWrite: false }),
  };

  return cachedMaterials;
}
