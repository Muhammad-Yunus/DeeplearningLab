/**
 * External System Data Ingest Simulator for Deep Learning Lab
 *
 * Usage:
 *   DLL_API_KEY="dll_live_..." npx tsx scripts/ingest_simulator.ts --dataset mnist --count 60
 *   DLL_API_KEY="dll_live_..." npx tsx scripts/ingest_simulator.ts --dataset cifar --count 40
 *   DLL_API_KEY="dll_live_..." npx tsx scripts/ingest_simulator.ts --dataset detection --count 30
 */
import { PNG } from 'pngjs';

type DatasetPreset = 'mnist' | 'cifar' | 'detection';

function parseArgs() {
  const args = process.argv.slice(2);
  let dataset: DatasetPreset = 'mnist';
  let count = 50;
  let baseUrl = process.env.DLL_BASE_URL || 'http://127.0.0.1:3000';
  let apiKey = process.env.DLL_API_KEY || '';

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--dataset' && args[i + 1]) dataset = args[++i] as DatasetPreset;
    else if (args[i] === '--count' && args[i + 1]) count = Math.max(4, Number(args[++i]) || 50);
    else if (args[i] === '--url' && args[i + 1]) baseUrl = args[++i];
    else if (args[i] === '--key' && args[i + 1]) apiKey = args[++i];
  }
  return { dataset, count, baseUrl: baseUrl.replace(/\/$/, ''), apiKey };
}

// 7-segment style crisp bitmap digits 0-9 for synthetic MNIST PNG generation
const DIGIT_SEGMENTS: Record<number, number[]> = {
  0: [1, 1, 1, 0, 1, 1, 1],
  1: [0, 0, 1, 0, 0, 1, 0],
  2: [1, 0, 1, 1, 1, 0, 1],
  3: [1, 0, 1, 1, 0, 1, 1],
  4: [0, 1, 1, 1, 0, 1, 0],
  5: [1, 1, 0, 1, 0, 1, 1],
  6: [1, 1, 0, 1, 1, 1, 1],
  7: [1, 0, 1, 0, 0, 1, 0],
  8: [1, 1, 1, 1, 1, 1, 1],
  9: [1, 1, 1, 1, 0, 1, 1],
};

function drawRect(png: PNG, x0: number, y0: number, x1: number, y1: number, r: number, g: number, b: number) {
  for (let y = Math.max(0, Math.floor(y0)); y < Math.min(png.height, Math.ceil(y1)); y++) {
    for (let x = Math.max(0, Math.floor(x0)); x < Math.min(png.width, Math.ceil(x1)); x++) {
      const idx = (y * png.width + x) * 4;
      png.data[idx] = r;
      png.data[idx + 1] = g;
      png.data[idx + 2] = b;
      png.data[idx + 3] = 255;
    }
  }
}

function generateMnistDigitPng(digit: number): string {
  const png = new PNG({ width: 28, height: 28 });
  png.data.fill(0);
  for (let i = 3; i < png.data.length; i += 4) png.data[i] = 255;

  const segs = DIGIT_SEGMENTS[digit % 10];
  const jx = (Math.random() - 0.5) * 3;
  const jy = (Math.random() - 0.5) * 3;

  const xL = 7 + jx;
  const xR = 18 + jx;
  const yT = 4 + jy;
  const yM = 13 + jy;
  const yB = 22 + jy;
  const t = 2.6;

  const drawSeg = (on: number, x0: number, y0: number, x1: number, y1: number) => {
    if (!on) return;
    const shade = 215 + Math.floor(Math.random() * 40);
    drawRect(png, x0, y0, x1, y1, shade, shade, shade);
  };

  drawSeg(segs[0], xL, yT, xR + t, yT + t); // top
  drawSeg(segs[1], xL, yT, xL + t, yM + t); // top-left
  drawSeg(segs[2], xR, yT, xR + t, yM + t); // top-right
  drawSeg(segs[3], xL, yM, xR + t, yM + t); // middle
  drawSeg(segs[4], xL, yM, xL + t, yB + t); // bottom-left
  drawSeg(segs[5], xR, yM, xR + t, yB + t); // bottom-right
  drawSeg(segs[6], xL, yB, xR + t, yB + t); // bottom

  return `data:image/png;base64,${PNG.sync.write(png).toString('base64')}`;
}

function generateCifarObjectPng(className: string): string {
  const png = new PNG({ width: 32, height: 32 });
  // Background sky/road gradient
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const idx = (y * 32 + x) * 4;
      const isBottom = y > 19;
      png.data[idx] = isBottom ? 70 : 130;
      png.data[idx + 1] = isBottom ? 95 : 175;
      png.data[idx + 2] = isBottom ? 75 : 225;
      png.data[idx + 3] = 255;
    }
  }
  const jx = (Math.random() - 0.5) * 4;
  const jy = (Math.random() - 0.5) * 3;
  if (className === 'airplane') {
    drawRect(png, 6 + jx, 12 + jy, 26 + jx, 16 + jy, 240, 240, 245);
    drawRect(png, 13 + jx, 6 + jy, 18 + jx, 22 + jy, 210, 215, 225);
  } else if (className === 'automobile') {
    drawRect(png, 6 + jx, 16 + jy, 26 + jx, 24 + jy, 210, 45, 45);
    drawRect(png, 10 + jx, 11 + jy, 22 + jx, 17 + jy, 180, 220, 245);
    drawRect(png, 8 + jx, 23 + jy, 12 + jx, 27 + jy, 25, 25, 25);
    drawRect(png, 20 + jx, 23 + jy, 24 + jx, 27 + jy, 25, 25, 25);
  } else if (className === 'ship') {
    drawRect(png, 4, 20, 32, 32, 30, 95, 175);
    drawRect(png, 7 + jx, 17 + jy, 25 + jx, 23 + jy, 235, 235, 235);
    drawRect(png, 14 + jx, 9 + jy, 17 + jx, 18 + jy, 220, 90, 40);
  } else {
    // truck
    drawRect(png, 4 + jx, 12 + jy, 20 + jx, 23 + jy, 235, 165, 35);
    drawRect(png, 20 + jx, 15 + jy, 27 + jx, 23 + jy, 45, 115, 205);
    drawRect(png, 7 + jx, 23 + jy, 11 + jx, 27 + jy, 20, 20, 20);
    drawRect(png, 21 + jx, 23 + jy, 25 + jx, 27 + jy, 20, 20, 20);
  }
  return `data:image/png;base64,${PNG.sync.write(png).toString('base64')}`;
}

function generateDetectionScenePng(label: string) {
  const w = 64;
  const h = 64;
  const png = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      png.data[idx] = y > 40 ? 64 : 185;
      png.data[idx + 1] = y > 40 ? 68 : 205;
      png.data[idx + 2] = y > 40 ? 74 : 225;
      png.data[idx + 3] = 255;
    }
  }
  const bx = Math.floor(8 + Math.random() * 24);
  const by = Math.floor(14 + Math.random() * 18);
  const bw = 22;
  const bh = 20;

  if (label === 'car') {
    drawRect(png, bx, by + 6, bx + bw, by + bh, 220, 50, 50);
    drawRect(png, bx + 4, by, bx + bw - 4, by + 8, 170, 215, 240);
  } else if (label === 'person') {
    drawRect(png, bx + 7, by, bx + 15, by + 7, 235, 190, 155);
    drawRect(png, bx + 5, by + 7, bx + 17, by + bh, 35, 115, 210);
  } else {
    drawRect(png, bx + 3, by, bx + bw - 3, by + bh - 4, 245, 195, 25);
    drawRect(png, bx + 10, by + bh - 4, bx + 12, by + bh + 6, 120, 120, 120);
  }

  return {
    imageData: `data:image/png;base64,${PNG.sync.write(png).toString('base64')}`,
    bbox: [
      Number((bx / w).toFixed(3)),
      Number((by / h).toFixed(3)),
      Number((bw / w).toFixed(3)),
      Number((bh / h).toFixed(3)),
    ] as [number, number, number, number],
  };
}

async function main() {
  const { dataset, count, baseUrl, apiKey } = parseArgs();
  if (!apiKey) {
    console.error('Error: Provide DLL_API_KEY env var or --key dll_live_... flag.');
    process.exit(1);
  }

  const presetConfig =
    dataset === 'cifar'
      ? {
          name: 'cifar-external-stream',
          taskType: 'classification',
          classes: ['airplane', 'automobile', 'ship', 'truck'],
          imageWidth: 32,
          imageHeight: 32,
          channels: 3,
        }
      : dataset === 'detection'
        ? {
            name: 'road-objects-detection-feed',
            taskType: 'object_detection',
            classes: ['car', 'person', 'traffic_sign'],
            imageWidth: 64,
            imageHeight: 64,
            channels: 3,
          }
        : {
            name: 'mnist-external-feed',
            taskType: 'classification',
            classes: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
            imageWidth: 28,
            imageHeight: 28,
            channels: 1,
          };

  console.log(`[Ingest Simulator] Creating/resolving dataset "${presetConfig.name}" at ${baseUrl}...`);
  const dsRes = await fetch(`${baseUrl}/api/v1/ingest/datasets`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': apiKey,
    },
    body: JSON.stringify(presetConfig),
  });

  if (!dsRes.ok) {
    console.error('Failed to create dataset:', dsRes.status, await dsRes.text());
    process.exit(1);
  }

  const dsJson = (await dsRes.json()) as { dataset: { id: string; name: string } };
  const datasetId = dsJson.dataset.id;
  console.log(`[Ingest Simulator] Dataset ID: ${datasetId}`);

  const records = [];
  for (let i = 0; i < count; i++) {
    const classIdx = i % presetConfig.classes.length;
    const label = presetConfig.classes[classIdx];
    const split = i % 10 === 0 ? 'test' : i % 5 === 0 ? 'val' : 'train';

    if (dataset === 'mnist') {
      records.push({
        externalId: `sim_mnist_${Date.now()}_${i}`,
        filename: `images/${label}/digit_${label}_${i}.png`,
        imageData: generateMnistDigitPng(Number(label)),
        width: 28,
        height: 28,
        channels: 1,
        label,
        labelIndex: classIdx,
        split,
        annotations: [],
      });
    } else if (dataset === 'cifar') {
      records.push({
        externalId: `sim_cifar_${Date.now()}_${i}`,
        filename: `cifar/${label}/obj_${i}.png`,
        imageData: generateCifarObjectPng(label),
        width: 32,
        height: 32,
        channels: 3,
        label,
        labelIndex: classIdx,
        split,
        annotations: [],
      });
    } else {
      const scene = generateDetectionScenePng(label);
      records.push({
        externalId: `sim_det_${Date.now()}_${i}`,
        filename: `scenes/${label}_frame_${i}.png`,
        imageData: scene.imageData,
        width: 64,
        height: 64,
        channels: 3,
        label,
        labelIndex: classIdx,
        split,
        annotations: [
          {
            id: `ann_${i}`,
            label,
            bbox: scene.bbox,
          },
        ],
      });
    }
  }

  const chunkSize = 25;
  for (let s = 0; s < records.length; s += chunkSize) {
    const batch = records.slice(s, s + chunkSize);
    const recRes = await fetch(`${baseUrl}/api/v1/ingest/records`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey,
      },
      body: JSON.stringify({ datasetId, records: batch }),
    });
    if (!recRes.ok) {
      console.error('Ingest batch failed:', recRes.status, await recRes.text());
      process.exit(1);
    }
    const result = await recRes.json();
    console.log(`[Ingest Simulator] Batch ${Math.floor(s / chunkSize) + 1}: ingested ${batch.length} records (total in DB: ${result.totalCount})`);
  }

  console.log('[Ingest Simulator] Done! Connected browsers updated in real time via Socket.IO.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
