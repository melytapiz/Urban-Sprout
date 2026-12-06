/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

export function createWoodTexture(
  baseColor: string,
  grainColor: string,
  planks = 6,
  anisotropy = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 512);

  let seed = planks * 31 + 11;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const plankH = 512 / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    // Slight per-plank warmth variation
    ctx.fillStyle = p % 2 === 0 ? 'rgba(255,220,175,0.06)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(0, y0, 512, plankH);

    // Subtle top bevel highlight & bottom shadow per plank
    ctx.fillStyle = 'rgba(255,235,205,0.09)';
    ctx.fillRect(0, y0 + 2, 512, 3);
    ctx.fillStyle = 'rgba(15,8,3,0.18)';
    ctx.fillRect(0, y0 + plankH - 4, 512, 3);

    // Fine wood grain fibers
    ctx.strokeStyle = grainColor;
    ctx.lineWidth = 1.4;
    for (let g = 0; g < 16; g++) {
      const gy = y0 + (g + 0.5) * (plankH / 16);
      ctx.globalAlpha = 0.2 + (g % 3) * 0.09;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(
        165,
        gy + Math.sin(g + p * 1.3) * 4.5,
        345,
        gy - Math.cos(g + p * 1.7) * 4.5,
        512,
        gy,
      );
      ctx.stroke();
    }

    // Occasional subtle wood knot
    if (rand() > 0.35) {
      const kx = 70 + rand() * 370;
      const ky = y0 + plankH * (0.3 + rand() * 0.4);
      const kr = 4 + rand() * 5;
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = grainColor;
      ctx.beginPath();
      ctx.ellipse(kx, ky, kr * 2.1, kr * 0.85, (rand() - 0.5) * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;

    // Plank seam
    ctx.fillStyle = 'rgba(14, 7, 2, 0.65)';
    ctx.fillRect(0, y0, 512, 2.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Linear-space bump/roughness height map matching createWoodTexture planks.
 */
export function createWoodBumpTexture(planks = 6, anisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#9a9a9a';
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 512 / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    ctx.strokeStyle = '#707070';
    ctx.lineWidth = 1.2;
    for (let g = 0; g < 16; g++) {
      const gy = y0 + (g + 0.5) * (plankH / 16);
      ctx.globalAlpha = 0.25 + (g % 2) * 0.12;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(
        165,
        gy + Math.sin(g + p * 1.3) * 4.5,
        345,
        gy - Math.cos(g + p * 1.7) * 4.5,
        512,
        gy,
      );
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#181818';
    ctx.fillRect(0, y0, 512, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createSoilTexture(
  variant: 'dry' | 'plowed' | 'wet',
  anisotropy = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const palette = {
    dry: { bg: '#9b7456', dark: '#75533a', light: '#bb9372', speck: '#d6b292' },
    plowed: { bg: '#5a3b28', dark: '#382114', light: '#76513a', speck: '#8d654b' },
    wet: { bg: '#26140b', dark: '#140904', light: '#3b2113', speck: '#54321e' },
  }[variant];

  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, 512, 512);

  if (variant === 'plowed' || variant === 'wet') {
    // Deep furrow ridges
    for (let i = 0; i < 10; i++) {
      const x = i * 51.2;
      const grad = ctx.createLinearGradient(x, 0, x + 51.2, 0);
      grad.addColorStop(0, palette.dark);
      grad.addColorStop(0.5, palette.light);
      grad.addColorStop(1, palette.dark);
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, 51.2, 512);
    }
  } else {
    // Subtle dry-earth cracks
    ctx.strokeStyle = palette.dark;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.28;
    for (let c = 0; c < 18; c++) {
      const cx = (c * 73) % 480;
      const cy = (c * 119) % 480;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + 22, cy + 16);
      ctx.lineTo(cx + 14, cy + 38);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  let seed = variant === 'dry' ? 17 : variant === 'plowed' ? 53 : 97;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 720; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 1 + rand() * 3.4;
    const pick = rand();
    ctx.fillStyle = pick > 0.65 ? palette.speck : pick > 0.3 ? palette.light : palette.dark;
    ctx.globalAlpha = 0.22 + rand() * 0.35;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Linear-space bump/roughness maps for soil furrow depth and wet sheen puddles.
 */
export function createSoilDetailTextures(
  anisotropy = 4,
): { furrowBumpTex: THREE.CanvasTexture; wetRoughnessTex: THREE.CanvasTexture } {
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d')!;
  for (let i = 0; i < 10; i++) {
    const x = i * 25.6;
    const g = bCtx.createLinearGradient(x, 0, x + 25.6, 0);
    g.addColorStop(0, '#262626');
    g.addColorStop(0.5, '#dcdcdc');
    g.addColorStop(1, '#262626');
    bCtx.fillStyle = g;
    bCtx.fillRect(x, 0, 25.6, 256);
  }
  const furrowBumpTex = new THREE.CanvasTexture(bumpCanvas);
  furrowBumpTex.anisotropy = anisotropy;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#585858'; // glossy damp base
  rCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 10; i++) {
    // Extra glossy wet puddle troughs between furrows
    const x = i * 25.6;
    const g = rCtx.createLinearGradient(x, 0, x + 25.6, 0);
    g.addColorStop(0, '#1e1e1e');
    g.addColorStop(0.5, '#7a7a7a');
    g.addColorStop(1, '#1e1e1e');
    rCtx.fillStyle = g;
    rCtx.fillRect(x, 0, 25.6, 256);
  }
  const wetRoughnessTex = new THREE.CanvasTexture(roughCanvas);
  wetRoughnessTex.anisotropy = anisotropy;

  return { furrowBumpTex, wetRoughnessTex };
}

/**
 * Procedural brushed galvanized steel texture for greenhouse brackets & hydro frame.
 */
export function createBrushedMetalTexture(anisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8b95a5';
  ctx.fillRect(0, 0, 256, 256);

  let seed = 73;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 240; i++) {
    const y = rand() * 256;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.14)';
    ctx.fillRect(0, y, 256, 1 + rand() * 1.5);
  }

  // Subtle rivet seam lines
  ctx.fillStyle = 'rgba(15,23,42,0.28)';
  ctx.fillRect(0, 0, 256, 2);
  ctx.fillRect(0, 128, 256, 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Procedural PVC hydroponic channel texture with subtle segment ribs and flow sheen.
 */
export function createHydroPipeTexture(anisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#cbd5e1');
  grad.addColorStop(0.5, '#f8fafc');
  grad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle joint rings along pipe length
  [32, 96, 160, 224].forEach((y) => {
    ctx.fillStyle = 'rgba(100,116,139,0.22)';
    ctx.fillRect(0, y, 256, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(0, y + 4, 256, 2);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Soft additive glow halo sprite texture for hanging greenhouse grow lamps.
 */
export function createGlowHaloTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 244, 200, 0.95)');
  grad.addColorStop(0.28, 'rgba(255, 204, 102, 0.52)');
  grad.addColorStop(0.65, 'rgba(245, 158, 11, 0.14)');
  grad.addColorStop(1, 'rgba(245, 158, 11, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft bokeh particle texture for drifting golden-hour dust motes & calm night mist specks.
 */
export function createAmbientMoteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.32, 'rgba(255, 248, 220, 0.72)');
  grad.addColorStop(0.7, 'rgba(255, 232, 175, 0.18)');
  grad.addColorStop(1, 'rgba(255, 232, 175, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft feathered vertical light-shaft gradient for subtle golden-hour greenhouse sunbeams.
 */
export function createSunbeamTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const vertGrad = ctx.createLinearGradient(0, 0, 0, 256);
  vertGrad.addColorStop(0, 'rgba(255, 236, 179, 0.85)');
  vertGrad.addColorStop(0.45, 'rgba(253, 210, 120, 0.36)');
  vertGrad.addColorStop(1, 'rgba(253, 210, 120, 0)');
  ctx.fillStyle = vertGrad;
  ctx.fillRect(0, 0, 128, 256);

  // Soft horizontal edge feathering via destination-in mask
  ctx.globalCompositeOperation = 'destination-in';
  const horizGrad = ctx.createLinearGradient(0, 0, 128, 0);
  horizGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  horizGrad.addColorStop(0.32, 'rgba(0, 0, 0, 1)');
  horizGrad.addColorStop(0.68, 'rgba(0, 0, 0, 1)');
  horizGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = horizGrad;
  ctx.fillRect(0, 0, 128, 256);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Crisp procedural floating badge icon textures for plots needing water or ready to harvest.
 */
export function createStatusBadgeTexture(kind: 'water' | 'ready'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Soft circular backing pill
  ctx.beginPath();
  ctx.arc(64, 64, 50, 0, Math.PI * 2);
  ctx.fillStyle = kind === 'water' ? 'rgba(12, 74, 110, 0.88)' : 'rgba(20, 83, 45, 0.9)';
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = kind === 'water' ? '#38bdf8' : '#facc15';
  ctx.stroke();

  if (kind === 'water') {
    // Clean water droplet silhouette
    ctx.beginPath();
    ctx.moveTo(64, 26);
    ctx.bezierCurveTo(86, 56, 92, 72, 86, 86);
    ctx.arc(64, 78, 22, 0.35, Math.PI - 0.35, false);
    ctx.bezierCurveTo(36, 72, 42, 56, 64, 26);
    ctx.closePath();
    ctx.fillStyle = '#7dd3fc';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(57, 74, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#e0f2fe';
    ctx.fill();
  } else {
    // Crisp golden harvest star/sparkle emblem
    ctx.beginPath();
    const spikes = 4;
    const outer = 34;
    const inner = 13;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i * Math.PI) / spikes - Math.PI / 2;
      const px = 64 + Math.cos(a) * r;
      const py = 64 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#fde047';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(64, 64, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSunsetSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#1e1b4b'); // deep twilight indigo
  grad.addColorStop(0.28, '#581c87'); // purple twilight
  grad.addColorStop(0.45, '#be185d'); // rose dusk
  grad.addColorStop(0.58, '#f97316'); // sunset orange
  grad.addColorStop(0.68, '#fbbf24'); // warm golden horizon
  grad.addColorStop(0.78, '#fde68a'); // horizon glow
  grad.addColorStop(1.0, '#451a03'); // below horizon

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle warm sun halo near horizon
  const sunGrad = ctx.createRadialGradient(256, 330, 8, 256, 330, 120);
  sunGrad.addColorStop(0, 'rgba(255, 251, 220, 0.95)');
  sunGrad.addColorStop(0.25, 'rgba(253, 224, 71, 0.55)');
  sunGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 180, 512, 260);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCityFacadeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b1e2e';
  ctx.fillRect(0, 0, 128, 256);

  let seed = 42;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 12; y < 244; y += 16) {
    for (let x = 10; x < 118; x += 14) {
      if (rand() > 0.45) {
        ctx.fillStyle = rand() > 0.3 ? 'rgba(253, 210, 115, 0.72)' : 'rgba(186, 230, 253, 0.35)';
        ctx.fillRect(x, y, 7, 9);
      } else {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
        ctx.fillRect(x, y, 7, 9);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
