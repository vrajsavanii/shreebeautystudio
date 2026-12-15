import * as THREE from 'three';

export interface SalonTextureSet {
  floorColor: THREE.CanvasTexture;
  floorRoughness: THREE.CanvasTexture;
  floorBump: THREE.CanvasTexture;
  wallColor: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  flutedTealColor: THREE.CanvasTexture;
  flutedTealBump: THREE.CanvasTexture;
  woodPanelColor: THREE.CanvasTexture;
  woodPanelRoughness: THREE.CanvasTexture;
  featureMosaicColor: THREE.CanvasTexture;
  poloShirtColor: THREE.CanvasTexture;
  poloShirtBump: THREE.CanvasTexture;
  poloShirtRoughness: THREE.CanvasTexture;
  receptionLogoSign: THREE.CanvasTexture;
  receptionMedallion: THREE.CanvasTexture;
  receptionTvEyebrow: THREE.CanvasTexture;
  emeraldMarbleRug: THREE.CanvasTexture;
  diamondQuiltBump: THREE.CanvasTexture;
  curtainPleatColor: THREE.CanvasTexture;
  curtainPleatBump: THREE.CanvasTexture;
  diplomaCertificate: THREE.CanvasTexture;
  folkPlateTextures: Record<'elephant' | 'peacock' | 'lotus' | 'mandala', THREE.CanvasTexture>;
  retailLabels: Record<string, THREE.CanvasTexture>;
  photoTextures: Map<string, THREE.Texture>;
  getPhotoTexture: (path: string) => THREE.Texture;
  createZoneSignTexture: (title: string, subtitle: string) => THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable for 3D procedural textures');
  }
  return [canvas, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates warm ivory veined marble-plank floor textures matching the staggered porcelain tiles
 * visible across Shree Beauty Studio's real styling floor and reception.
 */
function createFloorTextures(
  anisotropy: number,
  disposables: THREE.Texture[]
): {
  floorColor: THREE.CanvasTexture;
  floorRoughness: THREE.CanvasTexture;
  floorBump: THREE.CanvasTexture;
} {
  const size = 1024;
  const [cCanvas, cCtx] = makeCanvas(size, size);
  const [rCanvas, rCtx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);

  cCtx.fillStyle = '#e7e1d7';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#484848';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#d4d4d4';
  bCtx.fillRect(0, 0, size, size);

  const rand = seededRand(1042);
  const rows = 8;
  const cols = 4;
  const plankH = size / rows;
  const plankW = size / cols;

  for (let row = 0; row < rows; row++) {
    const offsetX = (row % 2) * (plankW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * plankW + offsetX;
      const y = row * plankH;
      const shade = Math.floor((rand() - 0.5) * 10);
      const baseR = 232 + shade;
      const baseG = 226 + shade;
      const baseB = 216 + shade;
      cCtx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
      cCtx.fillRect(x, y, plankW, plankH);

      // Subtle polished variation per tile
      const rVal = 52 + Math.floor(rand() * 24);
      rCtx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
      rCtx.fillRect(x, y, plankW, plankH);

      // Fine soft marble / travertine veins along plank length
      for (let v = 0; v < 5; v++) {
        cCtx.beginPath();
        const startY = y + rand() * plankH;
        cCtx.moveTo(x, startY);
        cCtx.bezierCurveTo(
          x + plankW * 0.33,
          startY + (rand() - 0.5) * 26,
          x + plankW * 0.66,
          startY + (rand() - 0.5) * 26,
          x + plankW,
          startY + (rand() - 0.5) * 14
        );
        cCtx.strokeStyle = `rgba(176, 166, 152, ${0.12 + rand() * 0.14})`;
        cCtx.lineWidth = 0.8 + rand() * 1.4;
        cCtx.stroke();
      }

      // Micro terrazzo flecks
      for (let f = 0; f < 14; f++) {
        const fx = x + rand() * plankW;
        const fy = y + rand() * plankH;
        cCtx.fillStyle = rand() > 0.5 ? 'rgba(255,252,246,0.35)' : 'rgba(175,165,150,0.22)';
        cCtx.fillRect(fx, fy, 1.8, 1.8);
      }

      // Crisp thin grout lines
      cCtx.strokeStyle = '#c5bdb0';
      cCtx.lineWidth = 2.2;
      cCtx.strokeRect(x, y, plankW, plankH);

      bCtx.strokeStyle = '#686868';
      bCtx.lineWidth = 2.5;
      bCtx.strokeRect(x, y, plankW, plankH);

      rCtx.strokeStyle = '#b0b0b0';
      rCtx.lineWidth = 2.5;
      rCtx.strokeRect(x, y, plankW, plankH);
    }
  }

  const configure = (canvas: HTMLCanvasElement, isSRGB: boolean): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 5);
    tex.anisotropy = anisotropy;
    if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
    disposables.push(tex);
    return tex;
  };

  return {
    floorColor: configure(cCanvas, true),
    floorRoughness: configure(rCanvas, false),
    floorBump: configure(bCanvas, false),
  };
}

/**
 * Generates large-format alabaster/ivory architectural wall tiles with subtle marble veining
 * and thin dark grout joints matching the salon walls in every studio photo.
 */
function createWallTextures(
  anisotropy: number,
  disposables: THREE.Texture[]
): { wallColor: THREE.CanvasTexture; wallBump: THREE.CanvasTexture } {
  const size = 1024;
  const [cCanvas, cCtx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);

  cCtx.fillStyle = '#ece7df';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#dcdcdc';
  bCtx.fillRect(0, 0, size, size);

  const rand = seededRand(2026);
  const tileW = size / 2;
  const tileH = size / 2;

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const x = col * tileW;
      const y = row * tileH;
      const grad = cCtx.createLinearGradient(x, y, x + tileW, y + tileH);
      grad.addColorStop(0, '#efeae2');
      grad.addColorStop(0.5, '#eae4db');
      grad.addColorStop(1, '#e6dfd5');
      cCtx.fillStyle = grad;
      cCtx.fillRect(x, y, tileW, tileH);

      // Soft warm cloudy marble wisps
      for (let w = 0; w < 9; w++) {
        cCtx.beginPath();
        const sx = x + rand() * tileW;
        const sy = y + rand() * tileH;
        cCtx.moveTo(sx, sy);
        cCtx.quadraticCurveTo(
          x + rand() * tileW,
          y + rand() * tileH,
          x + rand() * tileW,
          y + rand() * tileH
        );
        cCtx.strokeStyle = `rgba(190, 181, 168, ${0.14 + rand() * 0.14})`;
        cCtx.lineWidth = 1.5 + rand() * 3;
        cCtx.stroke();
      }

      // Crisp dark architectural grout line
      cCtx.strokeStyle = '#a59e94';
      cCtx.lineWidth = 2.5;
      cCtx.strokeRect(x, y, tileW, tileH);

      bCtx.strokeStyle = '#606060';
      bCtx.lineWidth = 3;
      bCtx.strokeRect(x, y, tileW, tileH);
    }
  }

  const wallColor = new THREE.CanvasTexture(cCanvas);
  wallColor.wrapS = THREE.RepeatWrapping;
  wallColor.wrapT = THREE.RepeatWrapping;
  wallColor.repeat.set(3, 1.5);
  wallColor.anisotropy = anisotropy;
  wallColor.colorSpace = THREE.SRGBColorSpace;

  const wallBump = new THREE.CanvasTexture(bCanvas);
  wallBump.wrapS = THREE.RepeatWrapping;
  wallBump.wrapT = THREE.RepeatWrapping;
  wallBump.repeat.set(3, 1.5);
  wallBump.anisotropy = anisotropy;

  disposables.push(wallColor, wallBump);
  return { wallColor, wallBump };
}

/**
 * Generates fluted deep-teal (#05424A / #155D69) vertical slatted cladding for the
 * reception counter and studio accent feature walls.
 */
function createFlutedTealTextures(
  anisotropy: number,
  disposables: THREE.Texture[]
): { flutedTealColor: THREE.CanvasTexture; flutedTealBump: THREE.CanvasTexture } {
  const width = 512;
  const height = 512;
  const [cCanvas, cCtx] = makeCanvas(width, height);
  const [bCanvas, bCtx] = makeCanvas(width, height);

  const flutes = 24;
  const fluteW = width / flutes;

  for (let i = 0; i < flutes; i++) {
    const x = i * fluteW;
    const grad = cCtx.createLinearGradient(x, 0, x + fluteW, 0);
    grad.addColorStop(0.0, '#03292f');
    grad.addColorStop(0.18, '#0b525c');
    grad.addColorStop(0.5, '#19707d');
    grad.addColorStop(0.82, '#094b55');
    grad.addColorStop(1.0, '#022227');
    cCtx.fillStyle = grad;
    cCtx.fillRect(x, 0, fluteW + 0.5, height);

    const bGrad = bCtx.createLinearGradient(x, 0, x + fluteW, 0);
    bGrad.addColorStop(0.0, '#222222');
    bGrad.addColorStop(0.5, '#f0f0f0');
    bGrad.addColorStop(1.0, '#222222');
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(x, 0, fluteW + 0.5, height);
  }

  const flutedTealColor = new THREE.CanvasTexture(cCanvas);
  flutedTealColor.wrapS = THREE.RepeatWrapping;
  flutedTealColor.wrapT = THREE.RepeatWrapping;
  flutedTealColor.repeat.set(3, 1);
  flutedTealColor.anisotropy = anisotropy;
  flutedTealColor.colorSpace = THREE.SRGBColorSpace;

  const flutedTealBump = new THREE.CanvasTexture(bCanvas);
  flutedTealBump.wrapS = THREE.RepeatWrapping;
  flutedTealBump.wrapT = THREE.RepeatWrapping;
  flutedTealBump.repeat.set(3, 1);
  flutedTealBump.anisotropy = anisotropy;

  disposables.push(flutedTealColor, flutedTealBump);
  return { flutedTealColor, flutedTealBump };
}

/**
 * Generates warm honey-teak wood paneling texture for cabinetry in the Bridal & Facial Suite.
 */
function createWoodTextures(
  anisotropy: number,
  disposables: THREE.Texture[]
): { woodPanelColor: THREE.CanvasTexture; woodPanelRoughness: THREE.CanvasTexture } {
  const size = 512;
  const [cCanvas, cCtx] = makeCanvas(size, size);
  const [rCanvas, rCtx] = makeCanvas(size, size);

  cCtx.fillStyle = '#a87548';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#757575';
  rCtx.fillRect(0, 0, size, size);

  const rand = seededRand(8877);
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const w = 1 + rand() * 3.5;
    cCtx.fillStyle =
      rand() > 0.45 ? `rgba(132, 86, 48, ${0.15 + rand() * 0.25})` : `rgba(196, 148, 96, ${0.12 + rand() * 0.2})`;
    cCtx.fillRect(x, 0, w, size);

    const rTone = 100 + Math.floor(rand() * 45);
    rCtx.fillStyle = `rgb(${rTone},${rTone},${rTone})`;
    rCtx.fillRect(x, 0, w, size);
  }

  // Cabinet door vertical seam lines
  const doors = 4;
  for (let d = 1; d < doors; d++) {
    const dx = (size / doors) * d;
    cCtx.fillStyle = 'rgba(42, 24, 12, 0.55)';
    cCtx.fillRect(dx - 1.5, 0, 3, size);
  }

  const woodPanelColor = new THREE.CanvasTexture(cCanvas);
  woodPanelColor.wrapS = THREE.RepeatWrapping;
  woodPanelColor.wrapT = THREE.RepeatWrapping;
  woodPanelColor.anisotropy = anisotropy;
  woodPanelColor.colorSpace = THREE.SRGBColorSpace;

  const woodPanelRoughness = new THREE.CanvasTexture(rCanvas);
  woodPanelRoughness.wrapS = THREE.RepeatWrapping;
  woodPanelRoughness.wrapT = THREE.RepeatWrapping;
  woodPanelRoughness.anisotropy = anisotropy;

  disposables.push(woodPanelColor, woodPanelRoughness);
  return { woodPanelColor, woodPanelRoughness };
}

/**
 * Generates subtle patterned Moroccan-style mosaic wall panel texture matching the Bridal Suite inset wall.
 */
function createFeatureMosaicTexture(
  anisotropy: number,
  disposables: THREE.Texture[]
): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#d3cbbd';
  ctx.fillRect(0, 0, size, size);

  const step = 64;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const cx = x + step / 2;
      const cy = y + step / 2;
      ctx.strokeStyle = 'rgba(72, 65, 57, 0.58)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, step - 4, step - 4);

      ctx.beginPath();
      ctx.arc(cx, cy, step * 0.31, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(65, 58, 50, 0.62)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, y + 5);
      ctx.lineTo(x + step - 5, cy);
      ctx.lineTo(cx, y + step - 5);
      ctx.lineTo(x + 5, cy);
      ctx.closePath();
      ctx.fillStyle = 'rgba(5, 66, 74, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(5, 66, 74, 0.48)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Inner brass accent dot
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(176, 134, 42, 0.65)';
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = anisotropy;
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

/**
 * Draws the Shree Beauty Studio crest & wordmark at a given location on the polo shirt texture.
 * Note: torso Cylinder/Lathe geometry uses thetaStart = -Math.PI * 0.5 so:
 *   u = 0.25 -> Front Center (+Z, placket + buttons)
 *   u = 0.32 -> Wearer's Left Chest (+X, +Z)
 *   u = 0.75 -> Upper Back Center (-Z)
 */
function drawPoloCrest(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  logoImage: HTMLImageElement | null,
  includeStudioName: boolean
): void {
  ctx.save();

  // Crisp subtle metallic-gold circular badge halo so dark teal eye-lash mark pops on #111317 fabric
  const badgeR = 30 * scale;
  ctx.beginPath();
  ctx.arc(cx, cy - (includeStudioName ? 12 * scale : 2 * scale), badgeR, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(248, 245, 238, 0.96)';
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, 2.2 * scale);
  ctx.strokeStyle = '#eaba38';
  ctx.stroke();

  if (logoImage && logoImage.complete && logoImage.naturalWidth > 0) {
    const imgW = badgeR * 1.62;
    const imgH = (logoImage.naturalHeight / logoImage.naturalWidth) * imgW;
    ctx.drawImage(
      logoImage,
      cx - imgW / 2,
      cy - (includeStudioName ? 12 * scale : 2 * scale) - imgH / 2,
      imgW,
      imgH
    );
  } else {
    // Crisp fallback eye + gold lash + heart emblem matching public/only-eye-icon-hd.png
    const ey = cy - (includeStudioName ? 12 * scale : 2 * scale);
    ctx.beginPath();
    ctx.moveTo(cx - 16 * scale, ey);
    ctx.quadraticCurveTo(cx, ey - 11 * scale, cx + 16 * scale, ey + 2 * scale);
    ctx.strokeStyle = '#05424a';
    ctx.lineWidth = 3 * scale;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - 12 * scale, ey + 4 * scale);
    ctx.quadraticCurveTo(cx + 2 * scale, ey + 11 * scale, cx + 15 * scale, ey + 3 * scale);
    ctx.strokeStyle = '#d4a020';
    ctx.lineWidth = 2.6 * scale;
    ctx.stroke();
  }

  if (includeStudioName) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f5d47a';
    ctx.font = `700 ${Math.round(18 * scale)}px Georgia, serif`;
    ctx.fillText('SHREE', cx, cy + 36 * scale);
    ctx.fillStyle = '#e8eef0';
    ctx.font = `600 ${Math.round(10 * scale)}px Arial, sans-serif`;
    ctx.fillText('BEAUTY STUDIO', cx, cy + 50 * scale);
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eaba38';
    ctx.font = `700 ${Math.round(9.5 * scale)}px Georgia, serif`;
    ctx.fillText('SHREE', cx, cy + 36 * scale);
  }

  ctx.restore();
}

/**
 * Builds the signature Shree Beauty Studio Staff Uniform texture:
 * #111317 knit black collared polo t-shirt with ribbed collar band, front placket + buttons,
 * and the real Shree Beauty Studio logo printed on LEFT CHEST and centered UPPER BACK.
 */
function createBlackPoloTextures(
  anisotropy: number,
  disposables: THREE.Texture[]
): {
  poloShirtColor: THREE.CanvasTexture;
  poloShirtBump: THREE.CanvasTexture;
  poloShirtRoughness: THREE.CanvasTexture;
} {
  const width = 1024;
  const height = 512;
  const [cCanvas, cCtx] = makeCanvas(width, height);
  const [bCanvas, bCtx] = makeCanvas(width, height);
  const [rCanvas, rCtx] = makeCanvas(width, height);

  const paintPolo = (logoImg: HTMLImageElement | null, backLogoImg: HTMLImageElement | null) => {
    // Base #111317 pique knit cotton fabric
    cCtx.fillStyle = '#111317';
    cCtx.fillRect(0, 0, width, height);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, width, height);

    rCtx.fillStyle = '#d8d8d8'; // matte cotton knit
    rCtx.fillRect(0, 0, width, height);

    // Subtle pique knit micro-weave pattern
    for (let y = 0; y < height; y += 4) {
      for (let x = 0; x < width; x += 4) {
        const alt = ((x + y) / 4) % 2 === 0;
        cCtx.fillStyle = alt ? 'rgba(255,255,255,0.022)' : 'rgba(0,0,0,0.16)';
        cCtx.fillRect(x, y, 2, 2);
        bCtx.fillStyle = alt ? '#969696' : '#6c6c6c';
        bCtx.fillRect(x, y, 2, 2);
      }
    }

    // Subtle side seam stitching (u=0 / u=0.5 / u=1.0)
    cCtx.strokeStyle = 'rgba(255,255,255,0.06)';
    cCtx.lineWidth = 2;
    cCtx.setLineDash([5, 4]);
    cCtx.beginPath();
    cCtx.moveTo(width * 0.5, 40);
    cCtx.lineTo(width * 0.5, height);
    cCtx.moveTo(2, 40);
    cCtx.lineTo(2, height);
    cCtx.stroke();
    cCtx.setLineDash([]);

    // Top neckline / ribbed polo collar trim + #05424A brand teal inner placket trim
    cCtx.fillStyle = '#0b0d10';
    cCtx.fillRect(0, 0, width, 46);
    cCtx.fillStyle = '#05424a';
    cCtx.fillRect(0, 38, width, 8);
    cCtx.strokeStyle = 'rgba(234, 186, 56, 0.45)';
    cCtx.lineWidth = 2;
    cCtx.beginPath();
    cCtx.moveTo(0, 46);
    cCtx.lineTo(width, 46);
    cCtx.stroke();

    // Front Placket at u = 0.25 (Front Center +Z)
    const frontX = width * 0.25;
    const placketW = 28;
    const placketH = 148;
    cCtx.fillStyle = '#181b21';
    cCtx.fillRect(frontX - placketW / 2, 34, placketW, placketH);
    cCtx.fillStyle = '#05424a';
    cCtx.fillRect(frontX - 3, 44, 6, 42);
    cCtx.strokeStyle = '#2a2f3a';
    cCtx.lineWidth = 2;
    cCtx.strokeRect(frontX - placketW / 2, 34, placketW, placketH);

    // Two dark metallic-rimmed polo buttons matching real polo placket
    for (let b = 0; b < 2; b++) {
      const by = 74 + b * 44;
      cCtx.beginPath();
      cCtx.arc(frontX, by, 5.5, 0, Math.PI * 2);
      cCtx.fillStyle = '#262b34';
      cCtx.fill();
      cCtx.lineWidth = 1.4;
      cCtx.strokeStyle = '#9b864a';
      cCtx.stroke();
      // Button thread cross
      cCtx.fillStyle = '#d4af37';
      cCtx.fillRect(frontX - 1.5, by - 1.5, 3, 3);
    }

    // LEFT CHEST Shree Beauty Studio Logo (u = 0.335 -> wearer's left chest)
    const leftChestX = width * 0.34;
    const leftChestY = height * 0.33;
    drawPoloCrest(cCtx, leftChestX, leftChestY, 0.85, logoImg, false);
    // Satin print sheen on roughness map
    rCtx.fillStyle = '#686868';
    rCtx.beginPath();
    rCtx.arc(leftChestX, leftChestY - 2, 28, 0, Math.PI * 2);
    rCtx.fill();

    // CENTERED UPPER BACK Shree Beauty Studio Logo (u = 0.75 -> Back Center -Z)
    const backX = width * 0.75;
    const backY = height * 0.31;
    drawPoloCrest(cCtx, backX, backY, 1.42, backLogoImg ?? logoImg, true);
    rCtx.fillStyle = '#686868';
    rCtx.beginPath();
    rCtx.arc(backX, backY - 12, 46, 0, Math.PI * 2);
    rCtx.fill();
  };

  let loadedChestImg: HTMLImageElement | null = null;
  let loadedBackImg: HTMLImageElement | null = null;
  const paintCurrent = () => paintPolo(loadedChestImg, loadedBackImg);

  paintCurrent();

  const poloShirtColor = new THREE.CanvasTexture(cCanvas);
  poloShirtColor.anisotropy = anisotropy;
  poloShirtColor.colorSpace = THREE.SRGBColorSpace;

  const poloShirtBump = new THREE.CanvasTexture(bCanvas);
  poloShirtBump.anisotropy = anisotropy;

  const poloShirtRoughness = new THREE.CanvasTexture(rCanvas);
  poloShirtRoughness.anisotropy = anisotropy;

  disposables.push(poloShirtColor, poloShirtBump, poloShirtRoughness);

  // Composite real /only-eye-icon-hd.png (left chest) & /shree-logo-transparent.png (upper back) once loaded
  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedChestImg = img;
      paintCurrent();
      poloShirtColor.needsUpdate = true;
    };
    img.src = '/only-eye-icon-hd.png';

    const backImg = new Image();
    backImg.crossOrigin = 'anonymous';
    backImg.onload = () => {
      loadedBackImg = backImg;
      paintCurrent();
      poloShirtColor.needsUpdate = true;
    };
    backImg.src = '/shree-logo-transparent.png';
  }

  return { poloShirtColor, poloShirtBump, poloShirtRoughness };
}

/**
 * Generates backlit reception sign (using /logo-with-name.png) and curved desk circular
 * medallion (using /only-eye-icon-hd.png).
 */
function createBrandingSignTextures(
  anisotropy: number,
  disposables: THREE.Texture[]
): {
  receptionLogoSign: THREE.CanvasTexture;
  receptionMedallion: THREE.CanvasTexture;
} {
  // 1. Backlit Reception Wall Plaque (1024x512)
  const [sCanvas, sCtx] = makeCanvas(1024, 512);
  const paintWallSign = (img: HTMLImageElement | null) => {
    const bgGrad = sCtx.createLinearGradient(0, 0, 1024, 512);
    bgGrad.addColorStop(0, '#04333a');
    bgGrad.addColorStop(0.5, '#064d56');
    bgGrad.addColorStop(1, '#03292f');
    sCtx.fillStyle = bgGrad;
    sCtx.fillRect(0, 0, 1024, 512);

    // Warm golden glow frame
    sCtx.strokeStyle = '#eaba38';
    sCtx.lineWidth = 8;
    sCtx.strokeRect(20, 20, 984, 472);
    sCtx.strokeStyle = 'rgba(234, 186, 56, 0.35)';
    sCtx.lineWidth = 2;
    sCtx.strokeRect(34, 34, 956, 444);

    // Matte champagne-ivory architectural backing card behind logo-with-name.png so dark teal script reads crisply
    const cardX = 88;
    const cardY = 58;
    const cardW = 848;
    const cardH = 342;
    const cardGrad = sCtx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
    cardGrad.addColorStop(0, '#f3ecdd');
    cardGrad.addColorStop(1, '#eae0cc');
    sCtx.fillStyle = cardGrad;
    sCtx.fillRect(cardX, cardY, cardW, cardH);
    sCtx.strokeStyle = 'rgba(201, 154, 46, 0.55)';
    sCtx.lineWidth = 3;
    sCtx.strokeRect(cardX, cardY, cardW, cardH);

    if (img && img.complete && img.naturalWidth > 0) {
      const targetW = 680;
      const targetH = (img.naturalHeight / img.naturalWidth) * targetW;
      sCtx.drawImage(img, (1024 - targetW) / 2, 225 - targetH / 2, targetW, targetH);
    } else {
      sCtx.textAlign = 'center';
      sCtx.fillStyle = '#05424a';
      sCtx.font = 'italic 700 72px Georgia, serif';
      sCtx.fillText('Shree Beauty Studio', 512, 250);
    }

    sCtx.textAlign = 'center';
    sCtx.fillStyle = '#f5d47a';
    sCtx.font = '600 22px Arial, sans-serif';
    sCtx.fillText('LUXURY HAIR  •  BRIDAL MAKEUP  •  CLINICAL SKIN STUDIO  •  SURAT', 512, 444);
  };

  paintWallSign(null);
  const receptionLogoSign = new THREE.CanvasTexture(sCanvas);
  receptionLogoSign.anisotropy = anisotropy;
  receptionLogoSign.colorSpace = THREE.SRGBColorSpace;
  disposables.push(receptionLogoSign);

  if (typeof Image !== 'undefined') {
    const wallImg = new Image();
    wallImg.crossOrigin = 'anonymous';
    wallImg.onload = () => {
      paintWallSign(wallImg);
      receptionLogoSign.needsUpdate = true;
    };
    wallImg.src = '/logo-with-name.png';
  }

  // 2. Reception Desk Front Circular White Medallion (512x512)
  const [mCanvas, mCtx] = makeCanvas(512, 512);
  const paintMedallion = (img: HTMLImageElement | null) => {
    mCtx.fillStyle = '#faf8f3';
    mCtx.fillRect(0, 0, 512, 512);

    mCtx.beginPath();
    mCtx.arc(256, 256, 244, 0, Math.PI * 2);
    mCtx.strokeStyle = '#eaba38';
    mCtx.lineWidth = 10;
    mCtx.stroke();

    if (img && img.complete && img.naturalWidth > 0) {
      const w = 380;
      const h = (img.naturalHeight / img.naturalWidth) * w;
      mCtx.drawImage(img, 256 - w / 2, 256 - h / 2, w, h);
    } else {
      mCtx.textAlign = 'center';
      mCtx.fillStyle = '#05424a';
      mCtx.font = 'italic 700 54px Georgia, serif';
      mCtx.fillText('Shree', 256, 270);
    }
  };

  paintMedallion(null);
  const receptionMedallion = new THREE.CanvasTexture(mCanvas);
  receptionMedallion.anisotropy = anisotropy;
  receptionMedallion.colorSpace = THREE.SRGBColorSpace;
  disposables.push(receptionMedallion);

  if (typeof Image !== 'undefined') {
    const eyeImg = new Image();
    eyeImg.crossOrigin = 'anonymous';
    eyeImg.onload = () => {
      paintMedallion(eyeImg);
      receptionMedallion.needsUpdate = true;
    };
    eyeImg.src = '/only-eye-icon-hd.png';
  }

  return { receptionLogoSign, receptionMedallion };
}

/**
 * Generates crisp retail bottle label textures inspired by L'Oreal Professionnel,
 * Jeannot Ceuticals, and Moroccan Hair Spa displays seen on Shree's shelves.
 */
function createRetailLabelTextures(
  anisotropy: number,
  disposables: THREE.Texture[]
): Record<string, THREE.CanvasTexture> {
  const specs: Array<{ key: string; bg: string; band: string; text: string; sub: string; fg: string }> = [
    { key: 'loreal_gold', bg: '#8a6c4c', band: '#d6b66f', text: 'ABSOLUT', sub: 'REPAIR MOLECULAR', fg: '#ffffff' },
    { key: 'loreal_pink', bg: '#e8c4cc', band: '#b5546e', text: 'VITAMINO', sub: 'COLOR CARE', fg: '#2b1920' },
    { key: 'loreal_coral', bg: '#d96953', band: '#f7ead7', text: 'INFORCER', sub: 'B6 + BIOTIN', fg: '#ffffff' },
    { key: 'loreal_metal', bg: '#f1f2f4', band: '#22262c', text: 'METAL DX', sub: 'SERIE EXPERT', fg: '#15181c' },
    { key: 'jeannot_teal', bg: '#e9f4f5', band: '#05424a', text: 'JEANNOT', sub: 'CEUTICALS', fg: '#05424a' },
    { key: 'moroccan_mask', bg: '#1e1c1a', band: '#eaba38', text: 'MOROCCAN', sub: 'ARGAN SPA MASK', fg: '#f6d57c' },
  ];

  const labels: Record<string, THREE.CanvasTexture> = {};
  for (const spec of specs) {
    const [canvas, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = spec.bg;
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = spec.band;
    ctx.fillRect(0, 42, 256, 22);
    ctx.fillRect(0, 198, 256, 12);

    ctx.textAlign = 'center';
    ctx.fillStyle = spec.fg;
    ctx.font = '700 26px Arial, sans-serif';
    ctx.fillText(spec.text, 128, 126);

    ctx.font = '600 14px Arial, sans-serif';
    ctx.fillText(spec.sub, 128, 156);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = anisotropy;
    tex.colorSpace = THREE.SRGBColorSpace;
    disposables.push(tex);
    labels[spec.key] = tex;
  }

  return labels;
}

/**
 * Emerald & white veined marble rectangular rug texture for the Reception Lounge floor.
 */
function createEmeraldMarbleRugTexture(
  anisotropy: number,
  disposables: THREE.Texture[]
): THREE.CanvasTexture {
  const w = 512;
  const h = 384;
  const [canvas, ctx] = makeCanvas(w, h);
  const rand = seededRand(4419);

  ctx.fillStyle = '#162d30';
  ctx.fillRect(0, 0, w, h);

  // Subtle emerald & charcoal blotches
  for (let i = 0; i < 42; i++) {
    const cx = rand() * w;
    const cy = rand() * h;
    const r = 35 + rand() * 85;
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    grad.addColorStop(0, rand() > 0.5 ? 'rgba(34, 82, 86, 0.35)' : 'rgba(13, 25, 27, 0.42)');
    grad.addColorStop(1, 'rgba(22, 45, 48, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }

  // Dramatic white-silver mineral marble veins
  for (let v = 0; v < 22; v++) {
    ctx.beginPath();
    let vx = rand() * w;
    let vy = rand() * h;
    ctx.moveTo(vx, vy);
    for (let s = 0; s < 5; s++) {
      vx += (rand() - 0.35) * 110;
      vy += (rand() - 0.45) * 90;
      ctx.lineTo(vx, vy);
    }
    ctx.strokeStyle = `rgba(220, 227, 226, ${0.28 + rand() * 0.42})`;
    ctx.lineWidth = 1.2 + rand() * 3.5;
    ctx.stroke();
  }

  // Crisp light-silver woven border
  ctx.strokeStyle = 'rgba(218, 225, 224, 0.48)';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = anisotropy;
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

/**
 * 45-degree diamond quilting stitch bump map for the Backwash & Pedicure spa thrones.
 */
function createDiamondQuiltBump(
  anisotropy: number,
  disposables: THREE.Texture[]
): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#c8c8c8';
  ctx.fillRect(0, 0, size, size);

  const step = 32;
  ctx.strokeStyle = '#383838';
  ctx.lineWidth = 3;
  for (let offset = -size; offset < size * 2; offset += step) {
    ctx.beginPath();
    ctx.moveTo(offset, 0);
    ctx.lineTo(offset + size, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(offset, size);
    ctx.lineTo(offset + size, 0);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

/**
 * Soft vertical pleated beige drapery textures for full-height Reception, Lounge & Skin Cabin curtains.
 */
function createCurtainPleatTextures(
  anisotropy: number,
  disposables: THREE.Texture[]
): { curtainPleatColor: THREE.CanvasTexture; curtainPleatBump: THREE.CanvasTexture } {
  const w = 512;
  const h = 256;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [bCanvas, bCtx] = makeCanvas(w, h);

  const pleats = 14;
  const pw = w / pleats;
  for (let i = 0; i < pleats; i++) {
    const x = i * pw;
    const g = cCtx.createLinearGradient(x, 0, x + pw, 0);
    g.addColorStop(0.0, '#afa99b');
    g.addColorStop(0.28, '#dcd7cb');
    g.addColorStop(0.5, '#e7e2d6');
    g.addColorStop(0.75, '#cec8ba');
    g.addColorStop(1.0, '#aba597');
    cCtx.fillStyle = g;
    cCtx.fillRect(x, 0, pw + 0.5, h);

    const bg = bCtx.createLinearGradient(x, 0, x + pw, 0);
    bg.addColorStop(0.0, '#323232');
    bg.addColorStop(0.5, '#f2f2f2');
    bg.addColorStop(1.0, '#323232');
    bCtx.fillStyle = bg;
    bCtx.fillRect(x, 0, pw + 0.5, h);
  }

  const curtainPleatColor = new THREE.CanvasTexture(cCanvas);
  curtainPleatColor.wrapS = THREE.RepeatWrapping;
  curtainPleatColor.wrapT = THREE.ClampToEdgeWrapping;
  curtainPleatColor.repeat.set(2.5, 1);
  curtainPleatColor.anisotropy = anisotropy;
  curtainPleatColor.colorSpace = THREE.SRGBColorSpace;

  const curtainPleatBump = new THREE.CanvasTexture(bCanvas);
  curtainPleatBump.wrapS = THREE.RepeatWrapping;
  curtainPleatBump.wrapT = THREE.ClampToEdgeWrapping;
  curtainPleatBump.repeat.set(2.5, 1);
  curtainPleatBump.anisotropy = anisotropy;

  disposables.push(curtainPleatColor, curtainPleatBump);
  return { curtainPleatColor, curtainPleatBump };
}

/**
 * Hand-painted circular Indian folk art plate textures (elephant, peacock, lotus, mandala).
 */
function createFolkPlateTextures(
  anisotropy: number,
  disposables: THREE.Texture[]
): Record<'elephant' | 'peacock' | 'lotus' | 'mandala', THREE.CanvasTexture> {
  const motifs: Array<'elephant' | 'peacock' | 'lotus' | 'mandala'> = [
    'elephant',
    'peacock',
    'lotus',
    'mandala',
  ];
  const result = {} as Record<'elephant' | 'peacock' | 'lotus' | 'mandala', THREE.CanvasTexture>;

  for (const motif of motifs) {
    const [canvas, ctx] = makeCanvas(256, 256);
    const bgMap = {
      elephant: '#dce4c6',
      peacock: '#2993a4',
      lotus: '#edd158',
      mandala: '#e8d8be',
    };
    ctx.fillStyle = bgMap[motif];
    ctx.fillRect(0, 0, 256, 256);

    // Painted rim border
    ctx.beginPath();
    ctx.arc(128, 128, 118, 0, Math.PI * 2);
    ctx.strokeStyle = motif === 'peacock' ? '#f3d46d' : '#05424a';
    ctx.lineWidth = 8;
    ctx.stroke();

    if (motif === 'elephant') {
      // Ceremonial white elephant with crimson-gold saddle cloth
      ctx.fillStyle = '#faf7f0';
      ctx.beginPath();
      ctx.ellipse(122, 138, 48, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(88, 152, 18, 36);
      ctx.fillRect(136, 152, 18, 36);
      ctx.beginPath();
      ctx.arc(166, 122, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#faf7f0';
      ctx.beginPath();
      ctx.moveTo(182, 124);
      ctx.quadraticCurveTo(202, 146, 184, 168);
      ctx.stroke();
      ctx.fillStyle = '#c43b2c';
      ctx.fillRect(102, 108, 40, 28);
      ctx.strokeStyle = '#eaba38';
      ctx.lineWidth = 4;
      ctx.strokeRect(102, 108, 40, 28);
    } else if (motif === 'peacock') {
      // Teal-gold peacock & stylized branch
      ctx.strokeStyle = '#1b1411';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(45, 186);
      ctx.quadraticCurveTo(130, 148, 210, 120);
      ctx.stroke();
      ctx.fillStyle = '#09383f';
      ctx.beginPath();
      ctx.ellipse(128, 126, 24, 34, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(138, 86, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f3cb55';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(88 + i * 11, 156 + (i % 2) * 14, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (motif === 'lotus') {
      // Pink & coral blooming lotus petals
      const petalColors = ['#d95f76', '#e88a9d', '#05424a'];
      for (let i = -2; i <= 2; i++) {
        ctx.save();
        ctx.translate(128, 150);
        ctx.rotate(i * 0.34);
        ctx.fillStyle = petalColors[Math.abs(i) % 2];
        ctx.beginPath();
        ctx.ellipse(0, -44, 18, 46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#257054';
      ctx.fillRect(123, 154, 10, 44);
    } else {
      for (let r = 95; r >= 25; r -= 22) {
        ctx.beginPath();
        ctx.arc(128, 128, r, 0, Math.PI * 2);
        ctx.strokeStyle = r % 44 === 95 ? '#b34b30' : '#05424a';
        ctx.lineWidth = 5;
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = anisotropy;
    tex.colorSpace = THREE.SRGBColorSpace;
    disposables.push(tex);
    result[motif] = tex;
  }

  return result;
}

/**
 * Framed salon academy diploma certificate texture & smart TV Shree emblem screen texture.
 */
function createLoungeAndTvTextures(
  anisotropy: number,
  disposables: THREE.Texture[]
): { diplomaCertificate: THREE.CanvasTexture; receptionTvEyebrow: THREE.CanvasTexture } {
  const [dCanvas, dCtx] = makeCanvas(384, 256);
  dCtx.fillStyle = '#f8f4eb';
  dCtx.fillRect(0, 0, 384, 256);
  dCtx.strokeStyle = '#c99a2e';
  dCtx.lineWidth = 8;
  dCtx.strokeRect(14, 14, 356, 228);
  dCtx.textAlign = 'center';
  dCtx.fillStyle = '#05424a';
  dCtx.font = '700 22px Georgia, serif';
  dCtx.fillText('DIPLOMA OF EXCELLENCE', 192, 66);
  dCtx.fillStyle = '#4a3326';
  dCtx.font = 'italic 600 18px Georgia, serif';
  dCtx.fillText('Shree Beauty Studio · Surat', 192, 106);
  dCtx.fillStyle = '#706b63';
  dCtx.fillRect(68, 134, 248, 4);
  dCtx.fillRect(92, 154, 200, 4);
  // Gold seal medallion
  dCtx.beginPath();
  dCtx.arc(308, 188, 24, 0, Math.PI * 2);
  dCtx.fillStyle = '#eaba38';
  dCtx.fill();

  const diplomaCertificate = new THREE.CanvasTexture(dCanvas);
  diplomaCertificate.anisotropy = anisotropy;
  diplomaCertificate.colorSpace = THREE.SRGBColorSpace;
  disposables.push(diplomaCertificate);

  // Reception Smart TV displaying illuminated Shree Eye Emblem (frame_10.jpg)
  const [tCanvas, tCtx] = makeCanvas(512, 288);
  const paintTv = (eyeImg: HTMLImageElement | null) => {
    const grad = tCtx.createLinearGradient(0, 0, 512, 288);
    grad.addColorStop(0, '#04272d');
    grad.addColorStop(0.5, '#0c525f');
    grad.addColorStop(1, '#04272d');
    tCtx.fillStyle = grad;
    tCtx.fillRect(0, 0, 512, 288);

    tCtx.beginPath();
    tCtx.arc(256, 144, 108, 0, Math.PI * 2);
    tCtx.fillStyle = 'rgba(250, 248, 243, 0.96)';
    tCtx.fill();

    if (eyeImg && eyeImg.complete && eyeImg.naturalWidth > 0) {
      const w = 164;
      const h = (eyeImg.naturalHeight / eyeImg.naturalWidth) * w;
      tCtx.drawImage(eyeImg, 256 - w / 2, 144 - h / 2, w, h);
    }
  };
  paintTv(null);
  const receptionTvEyebrow = new THREE.CanvasTexture(tCanvas);
  receptionTvEyebrow.anisotropy = anisotropy;
  receptionTvEyebrow.colorSpace = THREE.SRGBColorSpace;
  disposables.push(receptionTvEyebrow);

  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      paintTv(img);
      receptionTvEyebrow.needsUpdate = true;
    };
    img.src = '/only-eye-icon-hd.png';
  }

  return { diplomaCertificate, receptionTvEyebrow };
}

export function createSalonTextureLibrary(maxAnisotropy = 4): SalonTextureSet {
  const anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  const disposables: THREE.Texture[] = [];
  const photoTextures = new Map<string, THREE.Texture>();
  const loader = new THREE.TextureLoader();

  const { floorColor, floorRoughness, floorBump } = createFloorTextures(anisotropy, disposables);
  const { wallColor, wallBump } = createWallTextures(anisotropy, disposables);
  const { flutedTealColor, flutedTealBump } = createFlutedTealTextures(anisotropy, disposables);
  const { woodPanelColor, woodPanelRoughness } = createWoodTextures(anisotropy, disposables);
  const featureMosaicColor = createFeatureMosaicTexture(anisotropy, disposables);
  const { poloShirtColor, poloShirtBump, poloShirtRoughness } = createBlackPoloTextures(
    anisotropy,
    disposables
  );
  const { receptionLogoSign, receptionMedallion } = createBrandingSignTextures(anisotropy, disposables);
  const retailLabels = createRetailLabelTextures(anisotropy, disposables);
  const emeraldMarbleRug = createEmeraldMarbleRugTexture(anisotropy, disposables);
  const diamondQuiltBump = createDiamondQuiltBump(anisotropy, disposables);
  const { curtainPleatColor, curtainPleatBump } = createCurtainPleatTextures(anisotropy, disposables);
  const folkPlateTextures = createFolkPlateTextures(anisotropy, disposables);
  const { diplomaCertificate, receptionTvEyebrow } = createLoungeAndTvTextures(anisotropy, disposables);

  const getPhotoTexture = (path: string): THREE.Texture => {
    const existing = photoTextures.get(path);
    if (existing) return existing;

    const tex = loader.load(
      path,
      (loaded) => {
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.anisotropy = anisotropy;
        loaded.needsUpdate = true;
      },
      undefined,
      () => {
        // Fallback silently keeps neutral canvas placeholder without throwing runtime errors
      }
    );
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    photoTextures.set(path, tex);
    disposables.push(tex);
    return tex;
  };

  const createZoneSignTexture = (title: string, subtitle: string): THREE.CanvasTexture => {
    const [canvas, ctx] = makeCanvas(512, 160);
    ctx.fillStyle = '#053b42';
    ctx.fillRect(0, 0, 512, 160);

    ctx.strokeStyle = '#eaba38';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 496, 144);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f5d47a';
    ctx.font = '700 32px Georgia, serif';
    ctx.fillText(title.toUpperCase(), 256, 72);

    ctx.fillStyle = '#e2ecee';
    ctx.font = '500 20px Arial, sans-serif';
    ctx.fillText(subtitle, 256, 114);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = anisotropy;
    tex.colorSpace = THREE.SRGBColorSpace;
    disposables.push(tex);
    return tex;
  };

  return {
    floorColor,
    floorRoughness,
    floorBump,
    wallColor,
    wallBump,
    flutedTealColor,
    flutedTealBump,
    woodPanelColor,
    woodPanelRoughness,
    featureMosaicColor,
    poloShirtColor,
    poloShirtBump,
    poloShirtRoughness,
    receptionLogoSign,
    receptionMedallion,
    receptionTvEyebrow,
    emeraldMarbleRug,
    diamondQuiltBump,
    curtainPleatColor,
    curtainPleatBump,
    diplomaCertificate,
    folkPlateTextures,
    retailLabels,
    photoTextures,
    getPhotoTexture,
    createZoneSignTexture,
    dispose: () => {
      for (const tex of disposables) {
        tex.dispose();
      }
      disposables.length = 0;
      photoTextures.clear();
    },
  };
}
