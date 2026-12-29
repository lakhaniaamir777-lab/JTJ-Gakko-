import * as THREE from 'three';

export interface IntroProceduralTextures {
  mistTexture: THREE.CanvasTexture;
  sunGlowTexture: THREE.CanvasTexture;
  contactShadowTexture: THREE.CanvasTexture;
  dispose: () => void;
}

/** Creates a soft horizontal cloud/mist wisp texture on an offscreen canvas. */
function createMistTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Layer several soft radial puffs so the mist reads organic rather than boxy
    const puffs = [
      { x: 140, y: 105, rx: 120, ry: 52, a: 0.28 },
      { x: 256, y: 88, rx: 165, ry: 68, a: 0.42 },
      { x: 372, y: 104, rx: 125, ry: 50, a: 0.26 },
      { x: 205, y: 112, rx: 105, ry: 42, a: 0.24 },
      { x: 315, y: 94, rx: 110, ry: 48, a: 0.24 },
    ];

    for (const puff of puffs) {
      ctx.save();
      ctx.translate(puff.x, puff.y);
      ctx.scale(puff.rx, puff.ry);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      grad.addColorStop(0, `rgba(247, 243, 234, ${puff.a})`);
      grad.addColorStop(0.55, `rgba(233, 185, 194, ${puff.a * 0.48})`);
      grad.addColorStop(1, 'rgba(247, 243, 234, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Creates a warm Japanese sunrise corona radial glow texture. */
function createSunGlowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const grad = ctx.createRadialGradient(cx, cx, size * 0.04, cx, cx, size * 0.5);
    grad.addColorStop(0, 'rgba(255, 248, 232, 0.95)');
    grad.addColorStop(0.18, 'rgba(250, 206, 178, 0.72)');
    grad.addColorStop(0.42, 'rgba(233, 152, 138, 0.32)');
    grad.addColorStop(0.72, 'rgba(200, 61, 53, 0.09)');
    grad.addColorStop(1, 'rgba(200, 61, 53, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Soft radial contact grounding texture for the lakeside torii and trees. */
function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
    grad.addColorStop(0, 'rgba(18, 26, 40, 0.45)');
    grad.addColorStop(0.6, 'rgba(18, 26, 40, 0.16)');
    grad.addColorStop(1, 'rgba(18, 26, 40, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createIntroProceduralTextures(): IntroProceduralTextures {
  const mistTexture = createMistTexture();
  const sunGlowTexture = createSunGlowTexture();
  const contactShadowTexture = createContactShadowTexture();

  return {
    mistTexture,
    sunGlowTexture,
    contactShadowTexture,
    dispose: () => {
      mistTexture.dispose();
      sunGlowTexture.dispose();
      contactShadowTexture.dispose();
    },
  };
}
