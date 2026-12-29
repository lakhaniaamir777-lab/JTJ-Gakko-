import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createIntroProceduralTextures } from './fujiSceneTextures';

export interface FujiSceneController {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update: (
    elapsed: number,
    delta: number,
    chapterProgress: number,
    pointerX: number,
    pointerY: number,
    exitProgress: number,
  ) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

// Reusable module-scope math helpers (zero GC inside animation loop)
const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

// Deterministic PRNG so the scene composition is identical across loads
function createSeededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Custom curved Japanese sakura petal geometry with characteristic subtle notch. */
function createSakuraPetalGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.14);
  shape.bezierCurveTo(0.11, -0.09, 0.14, 0.05, 0.06, 0.15);
  shape.lineTo(0, 0.1);
  shape.lineTo(-0.06, 0.15);
  shape.bezierCurveTo(-0.14, 0.05, -0.11, -0.09, 0, -0.14);

  const geo = new THREE.ShapeGeometry(shape, 5);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // Gentle organic cup curl so petals catch the sunrise from every angle
    const z = (x * x) * 2.2 - (y * y) * 0.7;
    pos.setZ(i, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted iconic Mount Fuji radial geometry with concave volcanic silhouette and snow cap vertex colors. */
function buildMountFuji(): THREE.Mesh {
  const radialSegs = 96;
  const ringSegs = 40;
  const maxRadius = 64;
  const peakHeight = 25.5;
  const craterRadius = 3.2;

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const colorFoothill = new THREE.Color('#2E3E52'); // muted deep indigo-sage base
  const colorSlope = new THREE.Color('#24344D'); // signature deep indigo
  const colorRock = new THREE.Color('#344660'); // cool slate volcanic rock
  const colorSnowCool = new THREE.Color('#DCE2EA'); // shaded morning snow
  const colorSnowWarm = new THREE.Color('#F7EFE6'); // rice-paper sunlit snow
  const colorAlpenglow = new THREE.Color('#F0C3C8'); // soft sakura sunrise blush on east flank

  for (let r = 0; r <= ringSegs; r++) {
    const t = r / ringSegs; // 0 = crater rim, 1 = outer base
    const radius = craterRadius + (maxRadius - craterRadius) * Math.pow(t, 1.08);

    for (let s = 0; s <= radialSegs; s++) {
      const theta = (s / radialSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Authentic Fuji concave exponential profile
      let h = peakHeight * Math.pow(1 - t, 1.92);

      // Subtle crater rim undulation + volcanic ridges (fluting) radiating downslope
      const flute =
        Math.sin(theta * 11 + t * 2.1) * 0.42 +
        Math.sin(theta * 19 - t * 3.0) * 0.24 +
        Math.cos(theta * 7 + 0.8) * 0.35;
      const fluteWeight = Math.sin(t * Math.PI) * 0.85;
      h += flute * fluteWeight;

      // Subtle Hoei-san side bump on the lower east-south flank for unmistakable realism
      const angleDist = Math.abs(Math.atan2(Math.sin(theta - 0.55), Math.cos(theta - 0.55)));
      if (angleDist < 0.45 && t > 0.35 && t < 0.65) {
        const bump =
          Math.cos((angleDist / 0.45) * Math.PI * 0.5) *
          Math.sin(((t - 0.35) / 0.3) * Math.PI);
        h += bump * 1.15;
      }

      // Slight rim notch at summit
      if (t < 0.08) {
        h -= (0.08 - t) * 7.0;
        h += Math.sin(theta * 5) * 0.28;
      }

      const x = cosT * radius;
      const z = sinT * radius;
      positions.push(x, Math.max(h - 0.4, -1.2), z);

      // Irregular snow-line tongues descending down volcanic gullies
      const snowTongue =
        Math.sin(theta * 9 + 0.4) * 0.055 +
        Math.sin(theta * 16 - 0.9) * 0.032 +
        Math.cos(theta * 5) * 0.038;
      const snowLine = 0.41 + snowTongue;

      // East-facing sunrise alignment (sun is positioned to the upper right/back-right)
      const sunFacing = THREE.MathUtils.clamp((cosT * 0.72 - sinT * 0.45 + 0.35) * 0.85, 0, 1);

      if (t < snowLine - 0.03) {
        _color.copy(colorSnowCool).lerp(colorSnowWarm, sunFacing * 0.75 + 0.15);
        // Subtle sakura alpenglow rim near the sunlit flank
        _color.lerp(colorAlpenglow, sunFacing * (1 - t * 0.6) * 0.42);
      } else if (t < snowLine + 0.07) {
        const blend = (t - (snowLine - 0.03)) / 0.1;
        const snowColor = _color.copy(colorSnowCool).lerp(colorSnowWarm, sunFacing * 0.7);
        _color.copy(snowColor).lerp(colorRock, blend);
      } else {
        const slopeBlend = THREE.MathUtils.clamp((t - snowLine) / 0.55, 0, 1);
        _color.copy(colorSlope).lerp(colorFoothill, slopeBlend);
        _color.lerp(colorRock, sunFacing * 0.2 * (1 - slopeBlend));
      }

      colors.push(_color.r, _color.g, _color.b);
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < ringSegs; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * stride + s;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: false,
  });

  const fuji = new THREE.Mesh(geo, mat);
  fuji.position.set(0, -0.3, -58);
  fuji.receiveShadow = true;
  return fuji;
}

/** Layered flanking mountain ridge to frame Mount Fuji naturally across the entire horizon. */
function buildMountainRidge(
  radiusZ: number,
  width: number,
  baseHeight: number,
  amplitude: number,
  colorHex: string,
  seed: number,
  opacity = 1,
): THREE.Mesh {
  const segsX = 80;
  const segsY = 10;
  const geo = new THREE.PlaneGeometry(width, baseHeight + amplitude * 2, segsX, segsY);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (width * 0.5); // -1 .. 1
    const vNorm = (y + (baseHeight + amplitude * 2) * 0.5) / (baseHeight + amplitude * 2);

    // Dip cleanly near center so Mount Fuji remains the regal focal silhouette
    const valleyMask = 0.25 + 0.75 * Math.min(1, Math.pow(Math.abs(nx) * 1.45, 1.4));
    const ridgeNoise =
      Math.sin(nx * 5.2 + seed) * 0.45 +
      Math.sin(nx * 11.4 + seed * 1.7) * 0.3 +
      Math.cos(nx * 21.0 - seed * 0.6) * 0.14;
    const ridgeHeight = Math.max(0.5, (baseHeight + ridgeNoise * amplitude) * valleyMask);

    pos.setY(i, vNorm * ridgeHeight - 0.8);
    // Slight curve around the viewer so wide screens never see flat edges
    pos.setZ(i, Math.pow(nx, 2) * 18);
  }
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.95,
    metalness: 0.0,
    transparent: opacity < 1,
    opacity,
  });

  const ridge = new THREE.Mesh(geo, mat);
  ridge.position.set(0, -0.4, radiusZ);
  return ridge;
}

/** Composite 8-part traditional Japanese vermilion Torii gate grounded at the lake edge. */
function buildToriiGate(contactShadowTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();

  const vermilionMat = new THREE.MeshStandardMaterial({
    color: '#C83D35',
    roughness: 0.42,
    metalness: 0.08,
  });
  const darkCapMat = new THREE.MeshStandardMaterial({
    color: '#1F242C',
    roughness: 0.68,
    metalness: 0.12,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#3A3E44',
    roughness: 0.92,
    metalness: 0.02,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#C9A96E',
    roughness: 0.28,
    metalness: 0.82,
  });

  const pillarX = 2.45;
  const pillarH = 5.4;

  // Stone nemaki base plinths (resting slightly below water surface y = 0)
  const baseGeo = new THREE.CylinderGeometry(0.32, 0.4, 0.95, 16);
  const leftBase = new THREE.Mesh(baseGeo, stoneMat);
  leftBase.position.set(-pillarX, 0.25, 0);
  const rightBase = new THREE.Mesh(baseGeo, stoneMat);
  rightBase.position.set(pillarX, 0.25, 0);
  group.add(leftBase, rightBase);

  // Tapered vermilion hashira pillars (slight inward korobi lean for authentic silhouette)
  const pillarGeo = new THREE.CylinderGeometry(0.22, 0.27, pillarH, 20);
  const leftPillar = new THREE.Mesh(pillarGeo, vermilionMat);
  leftPillar.position.set(-pillarX, 0.45 + pillarH * 0.5, 0);
  leftPillar.rotation.z = -0.022;
  leftPillar.castShadow = true;

  const rightPillar = new THREE.Mesh(pillarGeo, vermilionMat);
  rightPillar.position.set(pillarX, 0.45 + pillarH * 0.5, 0);
  rightPillar.rotation.z = 0.022;
  rightPillar.castShadow = true;
  group.add(leftPillar, rightPillar);

  // Subtle brass collar rings wrapping the pillar bases
  const collarGeo = new THREE.TorusGeometry(0.285, 0.032, 10, 20);
  collarGeo.rotateX(Math.PI / 2);
  const leftCollar = new THREE.Mesh(collarGeo, brassMat);
  leftCollar.position.set(-pillarX, 0.72, 0);
  const rightCollar = new THREE.Mesh(collarGeo, brassMat);
  rightCollar.position.set(pillarX, 0.72, 0);
  group.add(leftCollar, rightCollar);

  // Lower horizontal tie beam (nuki) with protruding tips
  const nukiGeo = new THREE.BoxGeometry(6.75, 0.32, 0.22);
  const nuki = new THREE.Mesh(nukiGeo, vermilionMat);
  nuki.position.set(0, 4.48, 0);
  nuki.castShadow = true;
  group.add(nuki);

  // Curved upper crossbeam (shimaki + kasagi) built with ExtrudeGeometry for refined upturned ends
  const kasagiShape = new THREE.Shape();
  kasagiShape.moveTo(-4.15, 0.38);
  kasagiShape.quadraticCurveTo(0, -0.08, 4.15, 0.38);
  kasagiShape.lineTo(4.02, -0.02);
  kasagiShape.quadraticCurveTo(0, -0.44, -4.02, -0.02);
  kasagiShape.closePath();

  const shimakiGeo = new THREE.ExtrudeGeometry(kasagiShape, {
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.025,
    bevelSegments: 2,
    curveSegments: 24,
  });
  shimakiGeo.translate(0, 0, -0.22);
  const shimaki = new THREE.Mesh(shimakiGeo, vermilionMat);
  shimaki.position.set(0, 5.75, 0);
  shimaki.castShadow = true;
  group.add(shimaki);

  // Dark charcoal kasagi cap curving seamlessly along the top
  const capShape = new THREE.Shape();
  capShape.moveTo(-4.28, 0.62);
  capShape.quadraticCurveTo(0, 0.14, 4.28, 0.62);
  capShape.lineTo(4.18, 0.36);
  capShape.quadraticCurveTo(0, -0.1, -4.18, 0.36);
  capShape.closePath();

  const capGeo = new THREE.ExtrudeGeometry(capShape, {
    depth: 0.56,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 24,
  });
  capGeo.translate(0, 0, -0.28);
  const cap = new THREE.Mesh(capGeo, darkCapMat);
  cap.position.set(0, 5.78, 0);
  group.add(cap);

  // Central gakuzuka tablet plaque between nuki and shimaki
  const plaqueFrameGeo = new THREE.BoxGeometry(0.58, 0.92, 0.18);
  const plaqueFrame = new THREE.Mesh(plaqueFrameGeo, darkCapMat);
  plaqueFrame.position.set(0, 5.02, 0);
  group.add(plaqueFrame);

  const plaqueTrimGeo = new THREE.BoxGeometry(0.42, 0.72, 0.21);
  const plaqueTrim = new THREE.Mesh(plaqueTrimGeo, brassMat);
  plaqueTrim.position.set(0, 5.02, 0);
  group.add(plaqueTrim);

  // Soft water contact shadow beneath each pillar
  const shadowGeo = new THREE.PlaneGeometry(2.4, 2.4);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const sL = new THREE.Mesh(shadowGeo, shadowMat);
  sL.position.set(-pillarX, 0.04, 0);
  const sR = new THREE.Mesh(shadowGeo, shadowMat);
  sR.position.set(pillarX, 0.04, 0);
  group.add(sL, sR);

  // Slightly off-center left in the serene lake framing Mount Fuji
  group.position.set(-7.6, -0.05, -10.5);
  group.rotation.y = 0.34;
  group.scale.setScalar(0.92);
  return group;
}

/** Graceful foreground sakura tree framing the edge of the viewport using curved TubeGeometry + instanced blossoms. */
function buildSakuraTree(
  seed: number,
  side: 'left' | 'right',
): { group: THREE.Group; disposables: Array<{ dispose: () => void }> } {
  const rand = createSeededRandom(seed);
  const group = new THREE.Group();
  const dir = side === 'left' ? 1 : -1;
  const disposables: Array<{ dispose: () => void }> = [];

  const barkMat = new THREE.MeshStandardMaterial({
    color: '#2B2427',
    roughness: 0.94,
    metalness: 0.0,
  });
  disposables.push(barkMat);

  // Curved main trunk sweeping gently across the frame corner
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(dir * 0.7, 2.1, -0.2),
    new THREE.Vector3(dir * 2.2, 4.1, 0.3),
    new THREE.Vector3(dir * 4.2, 5.2, 0.1),
  ]);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 18, 0.24, 8, false);
  const trunkPos = trunkGeo.attributes.position as THREE.BufferAttribute;
  // Taper tube radius along length toward branch tips
  for (let i = 0; i < trunkPos.count; i++) {
    const ringIndex = Math.floor(i / 9);
    const t = ringIndex / 18;
    const center = trunkCurve.getPoint(Math.min(1, t));
    const scale = 1 - t * 0.68;
    trunkPos.setXYZ(
      i,
      center.x + (trunkPos.getX(i) - center.x) * scale,
      center.y + (trunkPos.getY(i) - center.y) * scale,
      center.z + (trunkPos.getZ(i) - center.z) * scale,
    );
  }
  trunkGeo.computeVertexNormals();
  disposables.push(trunkGeo);
  group.add(new THREE.Mesh(trunkGeo, barkMat));

  // Secondary graceful boughs
  const branchCurves = [
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(dir * 1.9, 3.8, 0.2),
      new THREE.Vector3(dir * 3.1, 5.1, -0.6),
      new THREE.Vector3(dir * 4.8, 5.9, -0.8),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(dir * 2.6, 4.3, 0.2),
      new THREE.Vector3(dir * 3.8, 4.2, 1.0),
      new THREE.Vector3(dir * 5.2, 4.6, 1.2),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(dir * 1.2, 2.8, 0.0),
      new THREE.Vector3(dir * 2.4, 3.2, 0.8),
      new THREE.Vector3(dir * 3.4, 3.7, 1.1),
    ]),
  ];

  const blossomAnchors: THREE.Vector3[] = [];
  for (const curve of branchCurves) {
    const bGeo = new THREE.TubeGeometry(curve, 12, 0.1, 6, false);
    disposables.push(bGeo);
    group.add(new THREE.Mesh(bGeo, barkMat));
    for (let u = 0.35; u <= 1.0; u += 0.18) {
      blossomAnchors.push(curve.getPoint(u));
    }
  }
  for (let u = 0.55; u <= 1.0; u += 0.15) {
    blossomAnchors.push(trunkCurve.getPoint(u));
  }

  // Instanced organic sakura blossom clusters catching sunrise light
  const clusterCount = 135;
  const blossomGeo = new THREE.IcosahedronGeometry(0.32, 0);
  const blossomMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.78,
    metalness: 0.0,
    emissive: '#E9B9C2',
    emissiveIntensity: 0.22,
  });
  disposables.push(blossomGeo, blossomMat);

  const blossoms = new THREE.InstancedMesh(blossomGeo, blossomMat, clusterCount);
  const palette = [
    new THREE.Color('#F7DDE2'),
    new THREE.Color('#E9B9C2'),
    new THREE.Color('#F2CBD3'),
    new THREE.Color('#FBF5F2'),
    new THREE.Color('#E2A3B0'),
  ];

  for (let i = 0; i < clusterCount; i++) {
    const anchor = blossomAnchors[Math.floor(rand() * blossomAnchors.length)];
    const ox = (rand() - 0.5) * 1.95;
    const oy = (rand() - 0.42) * 1.15;
    const oz = (rand() - 0.5) * 1.6;
    _dummy.position.set(anchor.x + ox, anchor.y + oy, anchor.z + oz);
    _dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    const s = 0.65 + rand() * 0.95;
    _dummy.scale.set(s * 1.25, s * 0.72, s * 1.15);
    _dummy.updateMatrix();
    blossoms.setMatrixAt(i, _dummy.matrix);
    blossoms.setColorAt(i, palette[Math.floor(rand() * palette.length)]);
  }
  blossoms.instanceMatrix.needsUpdate = true;
  if (blossoms.instanceColor) blossoms.instanceColor.needsUpdate = true;
  blossoms.computeBoundingSphere();
  group.add(blossoms);

  return { group, disposables };
}

interface PetalSeed {
  x: number;
  y: number;
  z: number;
  speedY: number;
  speedX: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spinX: number;
  spinY: number;
  scale: number;
}

export function createFujiSunriseScene(
  renderer: THREE.WebGLRenderer,
  width: number,
  height: number,
  isSoftwareGl: boolean,
): FujiSceneController {
  const scene = new THREE.Scene();
  const horizonFogColor = new THREE.Color('#E4C7C3');
  scene.background = new THREE.Color('#24344D');
  scene.fog = new THREE.FogExp2(horizonFogColor.getHex(), 0.0085);

  const camera = new THREE.PerspectiveCamera(44, Math.max(width / Math.max(height, 1), 0.4), 0.2, 420);
  camera.position.set(1.2, 3.3, 18.5);
  camera.lookAt(-0.4, 5.4, -52);

  // Mandatory procedural RoomEnvironment for authentic PBR metal/water bounce
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  const textures = createIntroProceduralTextures();

  // Balanced warm sunrise key + cool indigo sky hemisphere + soft rim fill
  const hemiLight = new THREE.HemisphereLight('#D8C8D4', '#24344D', 1.15);
  scene.add(hemiLight);

  const sunKeyLight = new THREE.DirectionalLight('#FFD9C2', 2.45);
  sunKeyLight.position.set(36, 16, -42);
  sunKeyLight.castShadow = !isSoftwareGl;
  if (!isSoftwareGl) {
    sunKeyLight.shadow.mapSize.set(1024, 1024);
    sunKeyLight.shadow.camera.left = -28;
    sunKeyLight.shadow.camera.right = 28;
    sunKeyLight.shadow.camera.top = 24;
    sunKeyLight.shadow.camera.bottom = -10;
    sunKeyLight.shadow.bias = -0.0005;
    sunKeyLight.shadow.normalBias = 0.02;
  }
  scene.add(sunKeyLight);

  const coolFillLight = new THREE.DirectionalLight('#8EA4C8', 0.72);
  coolFillLight.position.set(-22, 12, 24);
  scene.add(coolFillLight);

  // 1. Custom GLSL Japanese Sunrise Sky Dome
  const skyGeo = new THREE.SphereGeometry(280, 32, 24);
  const skyUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.36, 0.14, -0.92).normalize() },
    uSunriseMix: { value: 0.75 },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uSunriseMix;
      varying vec3 vWorldDir;

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.25, 1.0);

        // JTJ dawn palette: deep indigo zenith -> dusty sakura -> vermilion/peach glow -> rice paper horizon
        vec3 zenith = vec3(0.11, 0.16, 0.27);      // deep midnight indigo
        vec3 midSky = vec3(0.20, 0.28, 0.42);      // signature indigo #24344D
        vec3 sakuraBand = vec3(0.91, 0.73, 0.76);  // sakura #E9B9C2
        vec3 horizonWarm = vec3(0.97, 0.89, 0.81); // warm rice paper #F7F3EA
        vec3 dawnCoral = vec3(0.84, 0.36, 0.32);   // soft vermilion dawn #C83D35 tint

        vec3 col = mix(horizonWarm, sakuraBand, smoothstep(0.0, 0.22, h));
        col = mix(col, midSky, smoothstep(0.18, 0.50, h));
        col = mix(col, zenith, smoothstep(0.45, 0.92, h));

        // Broad atmospheric sunrise wash hugging the eastern horizon
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float glowWide = pow(sunDot, 4.0) * (0.45 + 0.3 * uSunriseMix);
        float glowMid = pow(sunDot, 22.0) * 0.55;
        col += dawnCoral * glowWide * (1.0 - smoothstep(0.0, 0.48, h));
        col += vec3(1.0, 0.90, 0.78) * glowMid;

        // Subtle misty horizontal veil right above the lake horizon
        float veil = 1.0 - smoothstep(-0.02, 0.09, h);
        col = mix(col, vec3(0.95, 0.91, 0.86), veil * 0.58);

        // Delicate fading stars near zenith
        float starMask = smoothstep(0.32, 0.72, h);
        float hash = fract(sin(dot(floor(dir.xz * 260.0), vec2(12.9898, 78.233))) * 43758.5453);
        float star = step(0.9968, hash) * starMask * (0.35 + 0.25 * sin(uTime * 1.5 + hash * 40.0));
        col += vec3(0.97, 0.95, 0.92) * star * (1.0 - uSunriseMix * 0.45);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // 2. Rising Japanese Sun Disc + Atmospheric Corona Glow
  const sunGroup = new THREE.Group();
  const sunDiscGeo = new THREE.CircleGeometry(7.6, 48);
  const sunDiscMat = new THREE.MeshBasicMaterial({
    color: '#FFF2DC',
    fog: false,
    depthWrite: false,
  });
  const sunDisc = new THREE.Mesh(sunDiscGeo, sunDiscMat);
  sunGroup.add(sunDisc);

  const sunHaloGeo = new THREE.PlaneGeometry(46, 46);
  const sunHaloMat = new THREE.MeshBasicMaterial({
    map: textures.sunGlowTexture,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    opacity: 0.92,
  });
  const sunHalo = new THREE.Mesh(sunHaloGeo, sunHaloMat);
  sunHalo.position.z = -0.2;
  sunGroup.add(sunHalo);

  sunGroup.position.set(34, 13.5, -138);
  scene.add(sunGroup);

  // 3. Hero Mount Fuji + Natural Layered Foothill Ranges
  const mountFuji = buildMountFuji();
  scene.add(mountFuji);

  const farRange = buildMountainRidge(-92, 220, 10.5, 5.2, '#4A546D', 1.4, 0.9);
  const midRange = buildMountainRidge(-46, 175, 4.8, 2.8, '#33425B', 4.1, 0.96);
  const nearRange = buildMountainRidge(-26, 130, 2.2, 1.6, '#263348', 7.3, 1.0);
  scene.add(farRange, midRange, nearRange);

  // 4. Reflective Calm Lake Kawaguchiko (custom animated GLSL dawn water shader)
  const lakeGeo = new THREE.PlaneGeometry(240, 150, 1, 1);
  lakeGeo.rotateX(-Math.PI / 2);
  const lakeUniforms = {
    uTime: { value: 0 },
    uSunX: { value: 0.24 },
  };
  const lakeMat = new THREE.ShaderMaterial({
    uniforms: lakeUniforms,
    transparent: false,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uSunX;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        // Depth across lake from foreground to Fuji horizon
        float distZ = clamp((-vWorldPos.z + 18.0) / 86.0, 0.0, 1.0);

        // Gentle horizontal wind ripples
        float r1 = sin(vWorldPos.z * 1.45 - uTime * 0.85 + sin(vWorldPos.x * 0.35) * 1.6);
        float r2 = sin(vWorldPos.z * 3.1 - uTime * 1.25 + vWorldPos.x * 0.48) * 0.45;
        float ripple = (r1 + r2) * 0.015;

        // Base water gradient: deep indigo close to viewer -> soft rose/rice-paper reflection near shore
        vec3 deepIndigo = vec3(0.11, 0.16, 0.25);
        vec3 duskRose = vec3(0.56, 0.46, 0.52);
        vec3 dawnMist = vec3(0.91, 0.82, 0.78);
        vec3 col = mix(deepIndigo, duskRose, smoothstep(0.08, 0.72, distZ));
        col = mix(col, dawnMist, smoothstep(0.62, 1.0, distZ));

        // Subtle mirrored silhouette reflection of Mount Fuji centered at x = 0
        float fx = (vWorldPos.x + ripple * 26.0) / 36.0;
        float fujiProfile = exp(-pow(abs(fx), 1.45) * 2.1);
        float fujiBand = smoothstep(0.18, 0.55, fujiProfile) * (1.0 - smoothstep(0.58, 0.72, distZ));
        col = mix(col, vec3(0.13, 0.19, 0.30), fujiBand * 0.42);
        // Subtle reflected snow peak
        float snowRef = smoothstep(0.66, 0.86, fujiProfile) * smoothstep(0.28, 0.50, distZ) * (1.0 - smoothstep(0.52, 0.65, distZ));
        col = mix(col, vec3(0.88, 0.84, 0.82), snowRef * 0.32);

        // Warm shimmering sunrise path dancing across the water surface
        float sunCenter = uSunX * 62.0;
        float dx = (vWorldPos.x - sunCenter) + ripple * 120.0;
        float sunStreak = exp(-(dx * dx) / (180.0 + distZ * 420.0)) * (0.28 + 0.55 * distZ);
        float glint = pow(max(0.0, 0.5 + 0.5 * sin(vWorldPos.z * 4.4 - uTime * 2.1 + vWorldPos.x * 0.3)), 7.0);
        col += vec3(0.99, 0.78, 0.62) * sunStreak * (0.65 + glint * 0.85);

        // Horizon mist blend seamlessly matching Scene fog
        col = mix(col, vec3(0.89, 0.78, 0.76), smoothstep(0.76, 1.0, distZ) * 0.78);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const lake = new THREE.Mesh(lakeGeo, lakeMat);
  lake.position.set(0, 0, -28);
  lake.receiveShadow = true;
  scene.add(lake);

  // 5. Traditional Vermilion Torii Gate anchored in the calm morning lake
  const torii = buildToriiGate(textures.contactShadowTexture);
  scene.add(torii);

  // 6. Framing Shoreline Sakura Trees (left & right natural vignette)
  const leftTree = buildSakuraTree(101, 'left');
  leftTree.group.position.set(-14.6, -0.35, 8.2);
  leftTree.group.rotation.y = 0.25;
  leftTree.group.scale.setScalar(1.38);
  scene.add(leftTree.group);

  const rightTree = buildSakuraTree(209, 'right');
  rightTree.group.position.set(14.8, -0.35, 7.6);
  rightTree.group.rotation.y = -0.35;
  rightTree.group.scale.setScalar(1.32);
  scene.add(rightTree.group);

  // 7. Layered Drifting Mist Ribbons across Fuji's lower flanks
  const mistPlanes: Array<{ mesh: THREE.Mesh; baseX: number; speed: number; amp: number }> = [];
  const mistSpecs = [
    { x: -18, y: 3.4, z: -34, w: 38, h: 11, opacity: 0.42, speed: 0.14, amp: 5.5 },
    { x: 16, y: 4.5, z: -42, w: 46, h: 12, opacity: 0.36, speed: 0.1, amp: 6.2 },
    { x: -4, y: 1.8, z: -22, w: 34, h: 8, opacity: 0.3, speed: 0.18, amp: 4.8 },
    { x: 24, y: 8.6, z: -49, w: 42, h: 10, opacity: 0.28, speed: 0.08, amp: 7.0 },
  ];
  for (const spec of mistSpecs) {
    const mGeo = new THREE.PlaneGeometry(spec.w, spec.h);
    const mMat = new THREE.MeshBasicMaterial({
      map: textures.mistTexture,
      transparent: true,
      depthWrite: false,
      opacity: spec.opacity,
      fog: false,
    });
    const mMesh = new THREE.Mesh(mGeo, mMat);
    mMesh.position.set(spec.x, spec.y, spec.z);
    scene.add(mMesh);
    mistPlanes.push({ mesh: mMesh, baseX: spec.x, speed: spec.speed, amp: spec.amp });
  }

  // 8. Instanced Drifting Sakura Petals (smooth GPU animation, zero GC)
  const petalCount = 260;
  const petalGeo = createSakuraPetalGeometry();
  const petalMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.65,
    metalness: 0.0,
    side: THREE.DoubleSide,
    emissive: '#E9B9C2',
    emissiveIntensity: 0.32,
  });
  const petals = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
  petals.frustumCulled = false;

  const rand = createSeededRandom(777);
  const petalSeeds: PetalSeed[] = [];
  const petalPalette = [
    new THREE.Color('#F8DEE3'),
    new THREE.Color('#E9B9C2'),
    new THREE.Color('#FCEEEF'),
    new THREE.Color('#F3CBD3'),
    new THREE.Color('#FFF7F4'),
  ];

  for (let i = 0; i < petalCount; i++) {
    const seed: PetalSeed = {
      x: (rand() - 0.5) * 40,
      y: rand() * 18 - 1,
      z: rand() * 26 - 8,
      speedY: 0.42 + rand() * 0.55,
      speedX: 0.38 + rand() * 0.52,
      swayAmp: 0.4 + rand() * 0.85,
      swayFreq: 0.7 + rand() * 1.1,
      phase: rand() * Math.PI * 2,
      rotX: rand() * Math.PI * 2,
      rotY: rand() * Math.PI * 2,
      rotZ: rand() * Math.PI * 2,
      spinX: (rand() - 0.5) * 1.8,
      spinY: (rand() - 0.5) * 1.6,
      scale: 0.65 + rand() * 0.9,
    };
    petalSeeds.push(seed);
    petals.setColorAt(i, petalPalette[Math.floor(rand() * petalPalette.length)]);
  }
  if (petals.instanceColor) petals.instanceColor.needsUpdate = true;
  scene.add(petals);

  // Camera framing presets across the 3 poetic chapters (all keeping Mount Fuji unobstructed!)
  const camStart = new THREE.Vector3(1.8, 3.0, 20.0);
  const lookStart = new THREE.Vector3(-0.6, 5.2, -52);
  const camEnd = new THREE.Vector3(-0.4, 4.1, 13.8);
  const lookEnd = new THREE.Vector3(0.2, 6.2, -56);

  _camPos.copy(camStart);
  _camLook.copy(lookStart);
  camera.position.copy(_camPos);
  camera.lookAt(_camLook);

  const update = (
    elapsed: number,
    delta: number,
    chapterProgress: number,
    pointerX: number,
    pointerY: number,
    exitProgress: number,
  ) => {
    const dt = Math.min(Math.max(delta, 0.001), 0.1);

    // Subtle rising Japanese sun animation over the opening seconds
    const rise = Math.min(1, elapsed * 0.12);
    const sunY = 11.4 + rise * 4.4;
    sunGroup.position.set(33, sunY, -138);
    skyUniforms.uTime.value = elapsed;
    skyUniforms.uSunDir.value.set(33, sunY - 1.5, -138).normalize();
    skyUniforms.uSunriseMix.value = 0.55 + rise * 0.45;
    sunHaloMat.opacity = 0.78 + Math.sin(elapsed * 0.9) * 0.08;

    lakeUniforms.uTime.value = elapsed;

    // Gentle mist drifting across Mount Fuji's shoulders
    for (const m of mistPlanes) {
      m.mesh.position.x = m.baseX + Math.sin(elapsed * m.speed + m.amp) * m.amp;
    }

    // Update drifting sakura petals smoothly without allocating objects
    for (let i = 0; i < petalCount; i++) {
      const p = petalSeeds[i];
      const travelY = ((p.y - elapsed * p.speedY + 2) % 19 + 19) % 19 - 2;
      const travelX = ((p.x + elapsed * p.speedX + 20) % 40 + 40) % 40 - 20;
      const swayX = Math.sin(elapsed * p.swayFreq + p.phase) * p.swayAmp;
      const swayZ = Math.cos(elapsed * p.swayFreq * 0.8 + p.phase) * p.swayAmp * 0.55;

      _dummy.position.set(travelX + swayX, travelY, p.z + swayZ);
      _dummy.rotation.set(
        p.rotX + elapsed * p.spinX,
        p.rotY + elapsed * p.spinY,
        p.rotZ + Math.sin(elapsed * 1.4 + p.phase) * 0.65,
      );
      _dummy.scale.setScalar(p.scale);
      _dummy.updateMatrix();
      petals.setMatrixAt(i, _dummy.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;

    // Subtle organic breathing & pointer/touch parallax + smooth chapter glide
    const glide = THREE.MathUtils.clamp(chapterProgress, 0, 1);
    const gentleOrbit = Math.sin(elapsed * 0.14) * 1.1;

    _targetPos.lerpVectors(camStart, camEnd, glide);
    _targetPos.x += gentleOrbit + pointerX * 1.25;
    _targetPos.y += Math.sin(elapsed * 0.22) * 0.2 + pointerY * 0.55;

    // On ENTER JTJ, gently push camera forward toward Mount Fuji over the calm lake
    if (exitProgress > 0) {
      const easedExit = exitProgress * exitProgress * (3 - 2 * exitProgress);
      _targetPos.z -= easedExit * 11.5;
      _targetPos.y += easedExit * 1.4;
    }

    _targetLook.lerpVectors(lookStart, lookEnd, glide);
    _targetLook.x += pointerX * 0.45;
    _targetLook.y += pointerY * 0.22;

    const dampFactor = exitProgress > 0 ? 5.5 : 2.2;
    _camPos.x = THREE.MathUtils.damp(_camPos.x, _targetPos.x, dampFactor, dt);
    _camPos.y = THREE.MathUtils.damp(_camPos.y, _targetPos.y, dampFactor, dt);
    _camPos.z = THREE.MathUtils.damp(_camPos.z, _targetPos.z, dampFactor, dt);

    _camLook.x = THREE.MathUtils.damp(_camLook.x, _targetLook.x, dampFactor, dt);
    _camLook.y = THREE.MathUtils.damp(_camLook.y, _targetLook.y, dampFactor, dt);
    _camLook.z = THREE.MathUtils.damp(_camLook.z, _targetLook.z, dampFactor, dt);

    camera.position.copy(_camPos);
    camera.lookAt(_camLook);
  };

  const resize = (w: number, h: number) => {
    const safeW = Math.max(w, 1);
    const safeH = Math.max(h, 1);
    camera.aspect = safeW / safeH;
    // Slightly widen vertical FOV on narrow portrait phones so Mount Fuji + Torii + Sakura all breathe nicely
    camera.fov = safeW / safeH < 0.78 ? 56 : 44;
    camera.updateProjectionMatrix();
  };

  const dispose = () => {
    scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else if (mat) {
          mat.dispose();
        }
      }
    });
    for (const d of leftTree.disposables) d.dispose();
    for (const d of rightTree.disposables) d.dispose();
    textures.dispose();
    envTex.dispose();
  };

  return { scene, camera, update, resize, dispose };
}
