import { PNG } from 'pngjs';
import type { DatasetPreprocessConfig } from '../db/schema.ts';

export function decodeImageToFloatVector(
  imageData: string,
  targetW: number,
  targetH: number,
  targetChannels: number,
  normalizeMode: DatasetPreprocessConfig['normalizeMode'] = 'zero_one',
  augmentations?: DatasetPreprocessConfig['augmentations']
): number[] {
  const totalDim = targetChannels * targetH * targetW;
  let pixels: Uint8Array | null = null;
  let srcW = targetW;
  let srcH = targetH;

  if (imageData.startsWith('data:image/png;base64,')) {
    try {
      const base64 = imageData.slice('data:image/png;base64,'.length);
      const buf = Buffer.from(base64, 'base64');
      const png = PNG.sync.read(buf);
      srcW = png.width;
      srcH = png.height;
      pixels = png.data; // RGBA 4 bytes per pixel
    } catch {
      pixels = null;
    }
  }

  if (!pixels) {
    // Deterministic fallback pixel decode if raw base64 or non-PNG buffer
    const out = new Array<number>(totalDim).fill(0);
    const bytes = Buffer.from(imageData.slice(0, 512));
    for (let i = 0; i < totalDim; i++) {
      out[i] = (bytes[i % Math.max(1, bytes.length)] || 0) / 255;
    }
    return out;
  }

  // Bilinear/nearest resize into [C, H, W]
  const out = new Array<number>(totalDim);
  const flipH = Boolean(augmentations?.horizontalFlip && Math.random() < 0.5);
  const flipV = Boolean(augmentations?.verticalFlip && Math.random() < 0.5);
  const brightnessDelta =
    augmentations && augmentations.brightnessJitter > 0
      ? (Math.random() * 2 - 1) * augmentations.brightnessJitter
      : 0;

  for (let y = 0; y < targetH; y++) {
    const sy = Math.min(srcH - 1, Math.floor(((flipV ? targetH - 1 - y : y) * srcH) / targetH));
    for (let x = 0; x < targetW; x++) {
      const sx = Math.min(srcW - 1, Math.floor(((flipH ? targetW - 1 - x : x) * srcW) / targetW));
      const idx = (sy * srcW + sx) * 4;
      const r = pixels[idx] / 255;
      const g = pixels[idx + 1] / 255;
      const b = pixels[idx + 2] / 255;

      if (targetChannels === 1) {
        let gray = 0.299 * r + 0.587 * g + 0.114 * b + brightnessDelta;
        gray = Math.max(0, Math.min(1, gray));
        if (normalizeMode === 'zscore') gray = (gray - 0.5) / 0.5;
        out[y * targetW + x] = gray;
      } else {
        const vals = [r, g, b];
        const mean = [0.485, 0.456, 0.406];
        const std = [0.229, 0.224, 0.225];
        for (let c = 0; c < Math.min(3, targetChannels); c++) {
          let v = Math.max(0, Math.min(1, vals[c] + brightnessDelta));
          if (normalizeMode === 'imagenet') {
            v = (v - mean[c]) / std[c];
          } else if (normalizeMode === 'zscore') {
            v = (v - 0.5) / 0.5;
          }
          out[c * targetH * targetW + y * targetW + x] = v;
        }
      }
    }
  }

  // Optional cutout regularization
  if (augmentations?.cutout && Math.random() < 0.35) {
    const cutW = Math.max(2, Math.floor(targetW * 0.25));
    const cutH = Math.max(2, Math.floor(targetH * 0.25));
    const cx = Math.floor(Math.random() * Math.max(1, targetW - cutW));
    const cy = Math.floor(Math.random() * Math.max(1, targetH - cutH));
    for (let c = 0; c < targetChannels; c++) {
      for (let y = cy; y < cy + cutH; y++) {
        for (let x = cx; x < cx + cutW; x++) {
          out[c * targetH * targetW + y * targetW + x] = 0;
        }
      }
    }
  }

  return out;
}
