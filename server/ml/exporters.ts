import type { SerializedWeightsData } from '../db/schema.ts';

// Minimal Protobuf binary wire encoder for generating valid ONNX ModelProto (.onnx)
function writeVarint(buf: number[], value: number) {
  let v = value >>> 0;
  while (v >= 0x80) {
    buf.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  buf.push(v);
}

function writeVarint64(buf: number[], value: number) {
  let v = BigInt(value);
  while (v >= 0x80n) {
    buf.push(Number(v & 0x7fn) | 0x80);
    v >>= 7n;
  }
  buf.push(Number(v));
}

function writeTag(buf: number[], fieldNumber: number, wireType: number) {
  writeVarint(buf, (fieldNumber << 3) | wireType);
}

function writeString(buf: number[], fieldNumber: number, str: string) {
  const bytes = Buffer.from(str, 'utf8');
  writeTag(buf, fieldNumber, 2);
  writeVarint(buf, bytes.length);
  for (const b of bytes) buf.push(b);
}

function writeBytes(buf: number[], fieldNumber: number, bytes: Uint8Array) {
  writeTag(buf, fieldNumber, 2);
  writeVarint(buf, bytes.length);
  for (const b of bytes) buf.push(b);
}

function writeInt64(buf: number[], fieldNumber: number, val: number) {
  writeTag(buf, fieldNumber, 0);
  writeVarint64(buf, val);
}

function encodeTensorProto(name: string, dims: number[], flatFloats: number[]): Uint8Array {
  const out: number[] = [];
  for (const d of dims) writeInt64(out, 1, d); // dims
  writeTag(out, 2, 0); // data_type = FLOAT (1)
  writeVarint(out, 1);
  writeString(out, 8, name); // name
  const raw = Buffer.alloc(flatFloats.length * 4);
  for (let i = 0; i < flatFloats.length; i++) {
    raw.writeFloatLE(flatFloats[i] || 0, i * 4);
  }
  writeBytes(out, 9, raw); // raw_data
  return new Uint8Array(out);
}

function encodeValueInfoProto(name: string, dims: number[]): Uint8Array {
  const shapeDimMsgs: Uint8Array[] = dims.map((d) => {
    const dimBuf: number[] = [];
    if (d <= 0) {
      writeString(dimBuf, 2, 'batch');
    } else {
      writeInt64(dimBuf, 1, d);
    }
    return new Uint8Array(dimBuf);
  });
  const shapeBuf: number[] = [];
  for (const dm of shapeDimMsgs) writeBytes(shapeBuf, 1, dm);

  const tensorTypeBuf: number[] = [];
  writeTag(tensorTypeBuf, 1, 0);
  writeVarint(tensorTypeBuf, 1); // FLOAT
  writeBytes(tensorTypeBuf, 2, new Uint8Array(shapeBuf));

  const typeProtoBuf: number[] = [];
  writeBytes(typeProtoBuf, 1, new Uint8Array(tensorTypeBuf));

  const viBuf: number[] = [];
  writeString(viBuf, 1, name);
  writeBytes(viBuf, 2, new Uint8Array(typeProtoBuf));
  return new Uint8Array(viBuf);
}

function encodeNodeProto(opType: string, inputs: string[], outputs: string[], name: string): Uint8Array {
  const out: number[] = [];
  for (const inp of inputs) writeString(out, 1, inp);
  for (const o of outputs) writeString(out, 2, o);
  writeString(out, 3, name);
  writeString(out, 4, opType);
  return new Uint8Array(out);
}

export function exportToOnnxBuffer(weights: SerializedWeightsData, modelName: string): Buffer {
  const graphBuf: number[] = [];
  const nodes: Uint8Array[] = [];
  const initializers: Uint8Array[] = [];

  let prevTensor = 'input_0';
  const linearLayers = weights.layers.filter((l) => l.weight && l.weight.length > 0);

  linearLayers.forEach((layer, idx) => {
    const wName = `${layer.name}_W`;
    const bName = `${layer.name}_B`;
    const mmOut = `gemm_out_${idx}`;
    const actOut = idx === linearLayers.length - 1 ? 'output_0' : `relu_out_${idx}`;

    // Flatten weight matrix [inFeatures, outFeatures] -> transpose to [outFeatures, inFeatures] for ONNX Gemm (transB=1)
    const inF = layer.inFeatures;
    const outF = layer.outFeatures;
    const flatW: number[] = [];
    for (let o = 0; o < outF; o++) {
      for (let i = 0; i < inF; i++) {
        flatW.push(layer.weight?.[i]?.[o] ?? 0);
      }
    }
    const flatB = layer.bias && layer.bias.length === outF ? layer.bias : new Array(outF).fill(0);

    initializers.push(encodeTensorProto(wName, [outF, inF], flatW));
    initializers.push(encodeTensorProto(bName, [outF], flatB));

    // MatMul + Add or Gemm
    nodes.push(encodeNodeProto('Gemm', [prevTensor, wName, bName], [mmOut], `Gemm_${idx}`));
    if (idx < linearLayers.length - 1) {
      nodes.push(encodeNodeProto('Relu', [mmOut], [actOut], `Relu_${idx}`));
    } else {
      nodes.push(encodeNodeProto('Softmax', [mmOut], [actOut], `Softmax_${idx}`));
    }
    prevTensor = actOut;
  });

  if (linearLayers.length === 0) {
    nodes.push(encodeNodeProto('Identity', ['input_0'], ['output_0'], 'Identity_0'));
  }

  for (const n of nodes) writeBytes(graphBuf, 1, n); // node
  writeString(graphBuf, 2, modelName.replace(/[^a-zA-Z0-9_]/g, '_')); // name
  for (const init of initializers) writeBytes(graphBuf, 5, init); // initializer
  writeBytes(graphBuf, 11, encodeValueInfoProto('input_0', [-1, weights.inputDim])); // input
  writeBytes(graphBuf, 12, encodeValueInfoProto('output_0', [-1, Math.max(1, weights.classes.length)])); // output

  // OperatorSetIdProto
  const opsetBuf: number[] = [];
  writeString(opsetBuf, 1, '');
  writeInt64(opsetBuf, 2, 17);

  const modelBuf: number[] = [];
  writeInt64(modelBuf, 1, 8); // ir_version = 8
  writeString(modelBuf, 2, 'DeepLearningLab-js-pytorch'); // producer_name
  writeString(modelBuf, 3, '2.0.0'); // producer_version
  writeString(modelBuf, 4, 'ai.deeplearninglab'); // domain
  writeInt64(modelBuf, 5, 1); // model_version
  writeBytes(modelBuf, 7, new Uint8Array(graphBuf)); // graph
  writeBytes(modelBuf, 8, new Uint8Array(opsetBuf)); // opset_import

  return Buffer.from(modelBuf);
}

// Build a standard ZIP archive containing PyTorch state_dict layout (.pt)
function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createZipArchive(entries: Array<{ name: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const crc = crc32(entry.data);
    const size = entry.data.length;

    const localHeader = Buffer.alloc(30 + nameBuf.length);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(0, 8); // store uncompressed
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(size, 18);
    localHeader.writeUInt32LE(size, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);
    nameBuf.copy(localHeader, 30);

    localParts.push(localHeader, entry.data);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(size, 20);
    central.writeUInt32LE(size, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);
    centralParts.push(central);

    offset += localHeader.length + size;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

export function exportToPtBuffer(weights: SerializedWeightsData, modelName: string): Buffer {
  const entries: Array<{ name: string; data: Buffer }> = [
    { name: 'archive/version', data: Buffer.from('3\n', 'utf8') },
    { name: 'archive/byteorder', data: Buffer.from('little', 'utf8') },
    {
      name: 'archive/state_dict.json',
      data: Buffer.from(
        JSON.stringify(
          {
            format: 'js-pytorch/state_dict',
            modelName,
            inputShape: weights.inputShape,
            classes: weights.classes,
            taskType: weights.taskType,
            layers: weights.layers.map((l, idx) => ({
              name: l.name,
              type: l.type,
              inFeatures: l.inFeatures,
              outFeatures: l.outFeatures,
              weightBlob: `archive/data/${idx * 2}`,
              biasBlob: `archive/data/${idx * 2 + 1}`,
            })),
          },
          null,
          2
        ),
        'utf8'
      ),
    },
  ];

  weights.layers.forEach((l, idx) => {
    const flatW = (l.weight || []).flat();
    const wBuf = Buffer.alloc(flatW.length * 4);
    flatW.forEach((v, i) => wBuf.writeFloatLE(v, i * 4));
    entries.push({ name: `archive/data/${idx * 2}`, data: wBuf });

    const flatB = l.bias || [];
    const bBuf = Buffer.alloc(flatB.length * 4);
    flatB.forEach((v, i) => bBuf.writeFloatLE(v, i * 4));
    entries.push({ name: `archive/data/${idx * 2 + 1}`, data: bBuf });
  });

  return createZipArchive(entries);
}
