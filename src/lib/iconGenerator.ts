import { IconDensityAsset } from '../types';

const ANDROID_DENSITIES = [
  { folder: 'mipmap-mdpi', size: 48 },
  { folder: 'mipmap-hdpi', size: 72 },
  { folder: 'mipmap-xhdpi', size: 96 },
  { folder: 'mipmap-xxhdpi', size: 144 },
  { folder: 'mipmap-xxxhdpi', size: 192 },
];

function getInitials(appName: string): string {
  const words = appName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'AP';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load icon image'));
    img.src = dataUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Canvas PNG export failed'));
    }, 'image/png');
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawIconSurface(
  ctx: CanvasRenderingContext2D,
  size: number,
  shape: 'square' | 'round',
  background: string,
  appName: string,
  img: HTMLImageElement | null
) {
  ctx.clearRect(0, 0, size, size);
  ctx.save();

  if (shape === 'round') {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.46, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
  } else {
    drawRoundedRect(ctx, size * 0.04, size * 0.04, size * 0.92, size * 0.92, size * 0.2);
    ctx.clip();
  }

  ctx.fillStyle = background || '#15803d';
  ctx.fillRect(0, 0, size, size);

  if (img) {
    // Center-crop cover fit
    const scale = Math.max(size / img.width, size / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const dx = (size - drawW) / 2;
    const dy = (size - drawH) / 2;
    ctx.drawImage(img, dx, dy, drawW, drawH);
  } else {
    // Crisp monogram launcher icon
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, 'rgba(255,255,255,0.16)');
    grad.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const initials = getInitials(appName);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(size * 0.4)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials, size / 2, size / 2 + size * 0.02);
  }

  ctx.restore();
}

export async function generateAndroidIcons(
  appName: string,
  background: string,
  customIconDataUrl: string | null
): Promise<IconDensityAsset[]> {
  let loadedImg: HTMLImageElement | null = null;
  if (customIconDataUrl) {
    try {
      loadedImg = await loadImage(customIconDataUrl);
    } catch {
      loadedImg = null;
    }
  }

  const assets: IconDensityAsset[] = [];

  for (const density of ANDROID_DENSITIES) {
    const sqCanvas = document.createElement('canvas');
    sqCanvas.width = density.size;
    sqCanvas.height = density.size;
    const sqCtx = sqCanvas.getContext('2d');
    if (!sqCtx) continue;
    drawIconSurface(sqCtx, density.size, 'square', background, appName, loadedImg);

    const rdCanvas = document.createElement('canvas');
    rdCanvas.width = density.size;
    rdCanvas.height = density.size;
    const rdCtx = rdCanvas.getContext('2d');
    if (!rdCtx) continue;
    drawIconSurface(rdCtx, density.size, 'round', background, appName, loadedImg);

    const squareBlob = await canvasToBlob(sqCanvas);
    const roundBlob = await canvasToBlob(rdCanvas);

    assets.push({
      folder: density.folder,
      size: density.size,
      squareBlob,
      roundBlob,
      previewUrl: sqCanvas.toDataURL('image/png'),
    });
  }

  return assets;
}

export async function generateSingleIconDataUrl(
  appName: string,
  background: string,
  customIconDataUrl: string | null,
  size = 192
): Promise<string> {
  let loadedImg: HTMLImageElement | null = null;
  if (customIconDataUrl) {
    try {
      loadedImg = await loadImage(customIconDataUrl);
    } catch {
      loadedImg = null;
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  drawIconSurface(ctx, size, 'square', background, appName, loadedImg);
  return canvas.toDataURL('image/png');
}
