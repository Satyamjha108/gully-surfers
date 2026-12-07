import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export interface StreetTextures {
  road: THREE.CanvasTexture;
  barricade: THREE.CanvasTexture;
  signHigh: THREE.CanvasTexture;
  busSideRed: THREE.CanvasTexture;
  busSideGreen: THREE.CanvasTexture;
  busSideBlue: THREE.CanvasTexture;
  shopAwning: THREE.CanvasTexture;
  brickWall: THREE.CanvasTexture;
  coinFace: THREE.CanvasTexture;
}

export function createStreetTextures(): StreetTextures {
  // 1. Indian 3-lane asphalt road with dashed dividers and worn edge lines
  const [roadC, roadCtx] = makeCanvas(512, 512);
  roadCtx.fillStyle = '#252934';
  roadCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 30 + Math.floor(Math.random() * 24);
    roadCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    roadCtx.fillRect(x, y, 3, 3);
  }
  // Yellow outer road edge lines
  roadCtx.fillStyle = '#facc15';
  roadCtx.fillRect(14, 0, 10, 512);
  roadCtx.fillRect(488, 0, 10, 512);
  // White dashed 3-lane dividers (at 1/3 and 2/3)
  roadCtx.fillStyle = '#f8fafc';
  for (let y = 16; y < 512; y += 96) {
    roadCtx.fillRect(170, y, 8, 52);
    roadCtx.fillRect(334, y, 8, 52);
  }
  const road = new THREE.CanvasTexture(roadC);
  road.wrapS = THREE.RepeatWrapping;
  road.wrapT = THREE.RepeatWrapping;
  road.colorSpace = THREE.SRGBColorSpace;
  road.anisotropy = 4;

  // 2. Police Barricade ("STOP - POLICE")
  const [barC, barCtx] = makeCanvas(256, 128);
  barCtx.fillStyle = '#facc15';
  barCtx.fillRect(0, 0, 256, 128);
  barCtx.fillStyle = '#111827';
  for (let x = -128; x < 384; x += 32) {
    barCtx.beginPath();
    barCtx.moveTo(x, 0);
    barCtx.lineTo(x + 16, 0);
    barCtx.lineTo(x - 16, 42);
    barCtx.lineTo(x - 32, 42);
    barCtx.closePath();
    barCtx.fill();
  }
  barCtx.fillStyle = '#1d4ed8';
  barCtx.fillRect(0, 44, 256, 84);
  barCtx.fillStyle = '#ffffff';
  barCtx.font = 'bold 28px system-ui, sans-serif';
  barCtx.textAlign = 'center';
  barCtx.fillText('STOP · POLICE', 128, 92);
  const barricade = new THREE.CanvasTexture(barC);
  barricade.colorSpace = THREE.SRGBColorSpace;

  // 3. Overhead Sign ("NO ENTRY / CHAI & METRO")
  const [signC, signCtx] = makeCanvas(512, 128);
  signCtx.fillStyle = '#0f766e';
  signCtx.fillRect(0, 0, 512, 128);
  signCtx.strokeStyle = '#facc15';
  signCtx.lineWidth = 8;
  signCtx.strokeRect(8, 8, 496, 112);
  signCtx.fillStyle = '#ffffff';
  signCtx.font = 'bold 40px system-ui, sans-serif';
  signCtx.textAlign = 'center';
  signCtx.fillText('CHAI BAZAAR · DUCK!', 256, 78);
  const signHigh = new THREE.CanvasTexture(signC);
  signHigh.colorSpace = THREE.SRGBColorSpace;

  // 4. Bus Side Textures (Red BEST, Green DTC, Blue Metro)
  const makeBusTex = (body: string, stripe: string, label: string) => {
    const [bc, ctx] = makeCanvas(512, 256);
    ctx.fillStyle = body;
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = stripe;
    ctx.fillRect(0, 146, 512, 26);
    // Windows row
    ctx.fillStyle = '#1e293b';
    for (let x = 24; x < 480; x += 68) {
      ctx.fillRect(x, 32, 54, 78);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
      ctx.fillRect(x + 4, 36, 20, 68);
      ctx.fillStyle = '#1e293b';
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, 256, 214);
    const t = new THREE.CanvasTexture(bc);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const busSideRed = makeBusTex('#dc2626', '#fef08a', 'MUMBAI · BEST EXPRESS');
  const busSideGreen = makeBusTex('#15803d', '#facc15', 'DELHI · DTC CHOWK');
  const busSideBlue = makeBusTex('#1d4ed8', '#38bdf8', 'METRO · RAPID LINE');

  // 5. Bazaar Shop Awning stripes
  const [awnC, awnCtx] = makeCanvas(256, 128);
  for (let i = 0; i < 8; i++) {
    awnCtx.fillStyle = i % 2 === 0 ? '#f97316' : '#fef3c7';
    awnCtx.fillRect(i * 32, 0, 32, 128);
  }
  const shopAwning = new THREE.CanvasTexture(awnC);
  shopAwning.colorSpace = THREE.SRGBColorSpace;

  // 6. Brick/Sandstone Wall
  const [brkC, brkCtx] = makeCanvas(256, 256);
  brkCtx.fillStyle = '#b45309';
  brkCtx.fillRect(0, 0, 256, 256);
  brkCtx.strokeStyle = 'rgba(254, 243, 199, 0.25)';
  brkCtx.lineWidth = 2;
  for (let y = 0; y < 256; y += 32) {
    brkCtx.beginPath();
    brkCtx.moveTo(0, y);
    brkCtx.lineTo(256, y);
    brkCtx.stroke();
    const offset = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = offset; x < 256; x += 64) {
      brkCtx.beginPath();
      brkCtx.moveTo(x, y);
      brkCtx.lineTo(x, y + 32);
      brkCtx.stroke();
    }
  }
  const brickWall = new THREE.CanvasTexture(brkC);
  brickWall.wrapS = THREE.RepeatWrapping;
  brickWall.wrapT = THREE.RepeatWrapping;
  brickWall.colorSpace = THREE.SRGBColorSpace;

  // 7. Rupee Coin Face
  const [coinC, coinCtx] = makeCanvas(128, 128);
  coinCtx.fillStyle = '#fbbf24';
  coinCtx.beginPath();
  coinCtx.arc(64, 64, 60, 0, Math.PI * 2);
  coinCtx.fill();
  coinCtx.strokeStyle = '#f59e0b';
  coinCtx.lineWidth = 8;
  coinCtx.stroke();
  coinCtx.fillStyle = '#78350f';
  coinCtx.font = 'bold 68px system-ui, sans-serif';
  coinCtx.textAlign = 'center';
  coinCtx.textBaseline = 'middle';
  coinCtx.fillText('₹', 64, 68);
  const coinFace = new THREE.CanvasTexture(coinC);
  coinFace.colorSpace = THREE.SRGBColorSpace;

  return {
    road,
    barricade,
    signHigh,
    busSideRed,
    busSideGreen,
    busSideBlue,
    shopAwning,
    brickWall,
    coinFace,
  };
}
