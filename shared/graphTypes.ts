export type LayerCategory =
  | 'Input/Output Layers'
  | 'Core Layers'
  | 'Convolutional Layers'
  | 'Pooling Layers'
  | 'Pre-Trained Models'
  | 'Recurrent Layers'
  | 'Normalization Layers'
  | 'Object Detection Heads';

export type LayerType =
  | 'Input'
  | 'Output'
  | 'Dense'
  | 'Flatten'
  | 'Dropout'
  | 'Reshape'
  | 'Activation'
  | 'Conv2D'
  | 'DepthwiseConv2D'
  | 'ConvTranspose2D'
  | 'ZeroPadding2D'
  | 'MaxPooling2D'
  | 'AvgPooling2D'
  | 'GlobalMaxPooling2D'
  | 'GlobalAvgPooling2D'
  | 'ResNet18'
  | 'MobileNetV2'
  | 'WideResNet'
  | 'VGG16'
  | 'YOLOv8Backbone'
  | 'LSTM'
  | 'GRU'
  | 'BatchNorm2D'
  | 'LayerNorm'
  | 'AnchorBoxHead'
  | 'NonMaxSuppression';

export interface LayerParamField {
  key: string;
  label: string;
  type: 'number' | 'text' | 'select' | 'boolean';
  required?: boolean;
  advanced?: boolean;
  options?: string[];
  min?: number;
  max?: number;
  step?: number;
}

export interface LayerDefinition {
  type: LayerType;
  displayName: string;
  prefix: string;
  category: LayerCategory;
  advancedOnly?: boolean;
  description: string;
  torchEquivalent: string;
  defaultParams: Record<string, string | number | boolean>;
  fields: LayerParamField[];
}

export interface GraphNode {
  id: string;
  type: LayerType;
  name: string;
  x: number;
  y: number;
  params: Record<string, string | number | boolean>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface HyperParametersConfig {
  strategy:
    | 'standard'
    | 'transfer_freeze_backbone'
    | 'cosine_annealing'
    | 'k_fold_cv'
    | 'early_stopping';
  optimizer: 'adam' | 'adamw' | 'sgd' | 'rmsprop';
  learningRate: number;
  weightDecay: number;
  lossFunction: 'cross_entropy' | 'bce_with_logits' | 'focal_loss' | 'detection_ciou' | 'mse';
  batchSize: number;
  epochs: number;
  kFolds: number;
  earlyStoppingPatience: number;
  validationMetric: 'accuracy' | 'f1' | 'map50' | 'loss';
  gradientClipNorm: number;
}

export const DEFAULT_HYPERPARAMS: HyperParametersConfig = {
  strategy: 'standard',
  optimizer: 'adam',
  learningRate: 0.003,
  weightDecay: 0.0001,
  lossFunction: 'cross_entropy',
  batchSize: 16,
  epochs: 15,
  kFolds: 5,
  earlyStoppingPatience: 4,
  validationMetric: 'accuracy',
  gradientClipNorm: 1.0,
};

export const LAYER_CATEGORIES: LayerCategory[] = [
  'Input/Output Layers',
  'Core Layers',
  'Convolutional Layers',
  'Pooling Layers',
  'Pre-Trained Models',
  'Recurrent Layers',
  'Normalization Layers',
  'Object Detection Heads',
];

export const LAYER_CATALOG: LayerDefinition[] = [
  {
    type: 'Input',
    displayName: 'Input',
    prefix: 'Input',
    category: 'Input/Output Layers',
    description: 'Entry tensor port defining image channels, height, and width for the neural network.',
    torchEquivalent: 'torch.Tensor([B, C, H, W])',
    defaultParams: { channels: 1, height: 28, width: 28, portName: 'InputPort0' },
    fields: [
      { key: 'channels', label: 'Channels *', type: 'number', required: true, min: 1, max: 64 },
      { key: 'height', label: 'Image Height *', type: 'number', required: true, min: 4, max: 1024 },
      { key: 'width', label: 'Image Width *', type: 'number', required: true, min: 4, max: 1024 },
      { key: 'portName', label: 'Port Name', type: 'text', advanced: true },
    ],
  },
  {
    type: 'Output',
    displayName: 'Output',
    prefix: 'Output',
    category: 'Input/Output Layers',
    description: 'Terminal prediction tensor port producing logits, probabilities, or bounding box coordinates.',
    torchEquivalent: 'torch.nn.Linear(in, classes) + Softmax',
    defaultParams: { outputDim: 10, activation: 'softmax', portName: 'OutputPort0' },
    fields: [
      { key: 'outputDim', label: 'Output Dimensions *', type: 'number', required: true, min: 1, max: 4096 },
      { key: 'activation', label: 'Activation', type: 'select', options: ['softmax', 'sigmoid', 'linear'] },
      { key: 'portName', label: 'Port Name', type: 'text', advanced: true },
    ],
  },
  {
    type: 'Dense',
    displayName: 'Dense',
    prefix: 'Dense',
    category: 'Core Layers',
    description: 'Just your regular densely-connected nn layer implementing y = Wx + b.',
    torchEquivalent: 'torch.nn.Linear(in_features, out_features)',
    defaultParams: { units: 64, activation: 'relu', useBias: true, weightInit: 'xavier_uniform' },
    fields: [
      { key: 'units', label: 'Output Dimensions *', type: 'number', required: true, min: 1, max: 4096 },
      { key: 'activation', label: 'Activation', type: 'select', options: ['relu', 'sigmoid', 'tanh', 'softmax', 'none'] },
      { key: 'useBias', label: 'Use Bias', type: 'boolean', advanced: true },
      { key: 'weightInit', label: 'Weight Initialization', type: 'select', options: ['xavier_uniform', 'kaiming_normal', 'zeros'], advanced: true },
    ],
  },
  {
    type: 'Flatten',
    displayName: 'Flatten',
    prefix: 'flatten',
    category: 'Core Layers',
    description: 'Flattens spatial tensor [B, C, H, W] into a 2D feature vector [B, C*H*W].',
    torchEquivalent: 'torch.reshape(x, [B, -1])',
    defaultParams: { startDim: 1 },
    fields: [
      { key: 'startDim', label: 'Start Dimension', type: 'number', min: 1, max: 3, advanced: true },
    ],
  },
  {
    type: 'Dropout',
    displayName: 'Dropout',
    prefix: 'dropout',
    category: 'Core Layers',
    description: 'Randomly zeroes elements of the input tensor with probability p during training.',
    torchEquivalent: 'torch.nn.Dropout(p)',
    defaultParams: { rate: 0.25 },
    fields: [
      { key: 'rate', label: 'Dropout Rate *', type: 'number', required: true, min: 0, max: 0.95, step: 0.05 },
    ],
  },
  {
    type: 'Activation',
    displayName: 'Activation',
    prefix: 'activation',
    category: 'Core Layers',
    advancedOnly: true,
    description: 'Applies an element-wise non-linear activation function.',
    torchEquivalent: 'torch.nn.ReLU()',
    defaultParams: { activation: 'relu' },
    fields: [
      { key: 'activation', label: 'Activation *', type: 'select', required: true, options: ['relu', 'leaky_relu', 'sigmoid', 'tanh', 'softmax'] },
    ],
  },
  {
    type: 'Reshape',
    displayName: 'Reshape',
    prefix: 'reshape',
    category: 'Core Layers',
    advancedOnly: true,
    description: 'Reshapes tensor dimensions while preserving total element count.',
    torchEquivalent: 'torch.reshape(x, targetShape)',
    defaultParams: { channels: 64, height: 7, width: 7 },
    fields: [
      { key: 'channels', label: 'Channels *', type: 'number', required: true, min: 1, max: 2048 },
      { key: 'height', label: 'Height *', type: 'number', required: true, min: 1, max: 512 },
      { key: 'width', label: 'Width *', type: 'number', required: true, min: 1, max: 512 },
    ],
  },
  {
    type: 'Conv2D',
    displayName: 'Convolution2D',
    prefix: 'convolution2d',
    category: 'Convolutional Layers',
    description: 'Convolution operator for filtering windows of two-dimensional inputs.',
    torchEquivalent: 'Conv2d(in_channels, filters, kernel_size, stride, padding)',
    defaultParams: {
      filterRows: 3,
      filterCols: 3,
      filters: 32,
      stride: 1,
      borderMode: 'same',
      dimOrdering: 'th',
      activation: 'relu',
      useBias: true,
    },
    fields: [
      { key: 'filterRows', label: 'Filter Rows *', type: 'number', required: true, min: 1, max: 11 },
      { key: 'dimOrdering', label: 'Dimension Ordering', type: 'select', options: ['th', 'tf'] },
      { key: 'borderMode', label: 'Border Mode', type: 'select', options: ['same', 'valid'] },
      { key: 'filters', label: 'Number of Filters *', type: 'number', required: true, min: 1, max: 1024 },
      { key: 'filterCols', label: 'Filter Columns *', type: 'number', required: true, min: 1, max: 11 },
      { key: 'activation', label: 'Activation', type: 'select', options: ['relu', 'leaky_relu', 'sigmoid', 'tanh', 'none'] },
      { key: 'stride', label: 'Stride', type: 'number', min: 1, max: 4, advanced: true },
      { key: 'useBias', label: 'Use Bias', type: 'boolean', advanced: true },
    ],
  },
  {
    type: 'DepthwiseConv2D',
    displayName: 'DepthwiseConv2D',
    prefix: 'depthwise_conv2d',
    category: 'Convolutional Layers',
    advancedOnly: true,
    description: 'Spatial depthwise separable convolution per input channel.',
    torchEquivalent: 'DepthwiseConv2d(channels, kernel_size, stride)',
    defaultParams: { filterRows: 3, filterCols: 3, stride: 1, borderMode: 'same', activation: 'relu' },
    fields: [
      { key: 'filterRows', label: 'Filter Rows *', type: 'number', required: true, min: 1, max: 7 },
      { key: 'filterCols', label: 'Filter Columns *', type: 'number', required: true, min: 1, max: 7 },
      { key: 'borderMode', label: 'Border Mode', type: 'select', options: ['same', 'valid'] },
      { key: 'stride', label: 'Stride', type: 'number', min: 1, max: 4 },
      { key: 'activation', label: 'Activation', type: 'select', options: ['relu', 'none'] },
    ],
  },
  {
    type: 'ConvTranspose2D',
    displayName: 'ConvTranspose2D',
    prefix: 'conv_transpose2d',
    category: 'Convolutional Layers',
    advancedOnly: true,
    description: 'Transposed 2D convolution (deconvolution) for spatial upsampling.',
    torchEquivalent: 'ConvTranspose2d(in_channels, filters, kernel_size, stride)',
    defaultParams: { filterRows: 2, filterCols: 2, filters: 32, stride: 2, activation: 'relu' },
    fields: [
      { key: 'filters', label: 'Number of Filters *', type: 'number', required: true, min: 1, max: 512 },
      { key: 'filterRows', label: 'Filter Rows *', type: 'number', required: true, min: 1, max: 7 },
      { key: 'filterCols', label: 'Filter Columns *', type: 'number', required: true, min: 1, max: 7 },
      { key: 'stride', label: 'Stride', type: 'number', min: 1, max: 4 },
      { key: 'activation', label: 'Activation', type: 'select', options: ['relu', 'sigmoid', 'none'] },
    ],
  },
  {
    type: 'ZeroPadding2D',
    displayName: 'ZeroPadding2D',
    prefix: 'zeropadding2d',
    category: 'Convolutional Layers',
    advancedOnly: true,
    description: 'Zero-padding layer for 2D image inputs.',
    torchEquivalent: 'ZeroPad2d(padding)',
    defaultParams: { padding: 1 },
    fields: [
      { key: 'padding', label: 'Symmetric Padding *', type: 'number', required: true, min: 1, max: 16 },
    ],
  },
  {
    type: 'MaxPooling2D',
    displayName: 'MaxPooling2D',
    prefix: 'maxpooling2d',
    category: 'Pooling Layers',
    description: 'Max pooling operation for spatial data downsampling.',
    torchEquivalent: 'MaxPool2d(kernel_size, stride)',
    defaultParams: { poolRows: 2, poolCols: 2, stride: 2, borderMode: 'valid' },
    fields: [
      { key: 'poolRows', label: 'Pool Rows *', type: 'number', required: true, min: 1, max: 8 },
      { key: 'poolCols', label: 'Pool Columns *', type: 'number', required: true, min: 1, max: 8 },
      { key: 'stride', label: 'Stride', type: 'number', min: 1, max: 8 },
      { key: 'borderMode', label: 'Border Mode', type: 'select', options: ['valid', 'same'], advanced: true },
    ],
  },
  {
    type: 'AvgPooling2D',
    displayName: 'AvgPooling2D',
    prefix: 'avgpooling2d',
    category: 'Pooling Layers',
    description: 'Average pooling operation for spatial data.',
    torchEquivalent: 'AvgPool2d(kernel_size, stride)',
    defaultParams: { poolRows: 2, poolCols: 2, stride: 2, borderMode: 'valid' },
    fields: [
      { key: 'poolRows', label: 'Pool Rows *', type: 'number', required: true, min: 1, max: 8 },
      { key: 'poolCols', label: 'Pool Columns *', type: 'number', required: true, min: 1, max: 8 },
      { key: 'stride', label: 'Stride', type: 'number', min: 1, max: 8 },
    ],
  },
  {
    type: 'GlobalMaxPooling2D',
    displayName: 'GlobalMaxPooling2D',
    prefix: 'GlobalMaxPooling2D',
    category: 'Pooling Layers',
    description: 'Global max pooling across spatial height and width dimensions.',
    torchEquivalent: 'AdaptiveMaxPool2d((1, 1))',
    defaultParams: { keepdims: false },
    fields: [
      { key: 'keepdims', label: 'Keep Spatial Dims', type: 'boolean', advanced: true },
    ],
  },
  {
    type: 'GlobalAvgPooling2D',
    displayName: 'GlobalAvgPooling2D',
    prefix: 'GlobalAvgPooling2D',
    category: 'Pooling Layers',
    description: 'Global average pooling across spatial height and width dimensions.',
    torchEquivalent: 'AdaptiveAvgPool2d((1, 1))',
    defaultParams: { keepdims: false },
    fields: [
      { key: 'keepdims', label: 'Keep Spatial Dims', type: 'boolean', advanced: true },
    ],
  },
  {
    type: 'WideResNet',
    displayName: 'WideResNet',
    prefix: 'WideResNet',
    category: 'Pre-Trained Models',
    description: 'Pre-trained Wide Residual Network backbone for visual representation extraction.',
    torchEquivalent: 'Backbone.WideResNet(pretrained=true)',
    defaultParams: { weights: 'imagenet', outputChannels: 64, trainable: true },
    fields: [
      { key: 'weights', label: 'Pretrained Weights', type: 'select', options: ['imagenet', 'random'] },
      { key: 'outputChannels', label: 'Feature Channels', type: 'number', min: 16, max: 512 },
      { key: 'trainable', label: 'Trainable Backbone', type: 'boolean', advanced: true },
    ],
  },
  {
    type: 'ResNet18',
    displayName: 'ResNet18',
    prefix: 'ResNet18',
    category: 'Pre-Trained Models',
    description: 'Residual 18-layer vision backbone with skip connections.',
    torchEquivalent: 'Backbone.ResNet18(pretrained=true)',
    defaultParams: { weights: 'imagenet', outputChannels: 128, trainable: true },
    fields: [
      { key: 'weights', label: 'Pretrained Weights', type: 'select', options: ['imagenet', 'random'] },
      { key: 'outputChannels', label: 'Feature Channels', type: 'number', min: 32, max: 512 },
      { key: 'trainable', label: 'Trainable Backbone', type: 'boolean', advanced: true },
    ],
  },
  {
    type: 'MobileNetV2',
    displayName: 'MobileNetV2',
    prefix: 'MobileNetV2',
    category: 'Pre-Trained Models',
    description: 'Lightweight inverted residual depthwise separable vision backbone.',
    torchEquivalent: 'Backbone.MobileNetV2(pretrained=true)',
    defaultParams: { weights: 'imagenet', outputChannels: 64, trainable: false },
    fields: [
      { key: 'weights', label: 'Pretrained Weights', type: 'select', options: ['imagenet', 'random'] },
      { key: 'outputChannels', label: 'Feature Channels', type: 'number', min: 16, max: 512 },
      { key: 'trainable', label: 'Trainable Backbone', type: 'boolean', advanced: true },
    ],
  },
  {
    type: 'VGG16',
    displayName: 'VGG16',
    prefix: 'VGG16',
    category: 'Pre-Trained Models',
    advancedOnly: true,
    description: 'Deep 3x3 convolutional VGG feature extractor.',
    torchEquivalent: 'Backbone.VGG16(pretrained=true)',
    defaultParams: { weights: 'imagenet', outputChannels: 128, trainable: false },
    fields: [
      { key: 'weights', label: 'Pretrained Weights', type: 'select', options: ['imagenet', 'random'] },
      { key: 'outputChannels', label: 'Feature Channels', type: 'number', min: 32, max: 512 },
      { key: 'trainable', label: 'Trainable Backbone', type: 'boolean', advanced: true },
    ],
  },
  {
    type: 'YOLOv8Backbone',
    displayName: 'YOLOv8-CSPDarknet',
    prefix: 'YOLOv8',
    category: 'Pre-Trained Models',
    description: 'CSPDarknet multi-scale backbone tailored for real-time object detection.',
    torchEquivalent: 'Backbone.YOLOv8CSPDarknet()',
    defaultParams: { weights: 'coco', outputChannels: 128, trainable: true },
    fields: [
      { key: 'weights', label: 'Pretrained Weights', type: 'select', options: ['coco', 'random'] },
      { key: 'outputChannels', label: 'Feature Channels', type: 'number', min: 32, max: 512 },
      { key: 'trainable', label: 'Trainable Backbone', type: 'boolean', advanced: true },
    ],
  },
  {
    type: 'LSTM',
    displayName: 'LSTM',
    prefix: 'lstm',
    category: 'Recurrent Layers',
    description: 'Long Short-Term Memory recurrent layer for sequence feature modeling.',
    torchEquivalent: 'LSTM(input_size, hidden_size)',
    defaultParams: { units: 64, returnSequences: false },
    fields: [
      { key: 'units', label: 'Hidden Units *', type: 'number', required: true, min: 1, max: 1024 },
      { key: 'returnSequences', label: 'Return Sequences', type: 'boolean', advanced: true },
    ],
  },
  {
    type: 'GRU',
    displayName: 'GRU',
    prefix: 'gru',
    category: 'Recurrent Layers',
    description: 'Gated Recurrent Unit layer.',
    torchEquivalent: 'GRU(input_size, hidden_size)',
    defaultParams: { units: 64, returnSequences: false },
    fields: [
      { key: 'units', label: 'Hidden Units *', type: 'number', required: true, min: 1, max: 1024 },
      { key: 'returnSequences', label: 'Return Sequences', type: 'boolean', advanced: true },
    ],
  },
  {
    type: 'BatchNorm2D',
    displayName: 'BatchNormalization',
    prefix: 'batchnorm2d',
    category: 'Normalization Layers',
    description: 'Normalizes activations of the previous layer across each mini-batch.',
    torchEquivalent: 'BatchNorm2d(num_features, eps, momentum)',
    defaultParams: { eps: 0.00001, momentum: 0.1 },
    fields: [
      { key: 'eps', label: 'Epsilon', type: 'number', min: 0.000001, max: 0.1, step: 0.00001 },
      { key: 'momentum', label: 'Momentum', type: 'number', min: 0.01, max: 0.99, step: 0.05 },
    ],
  },
  {
    type: 'LayerNorm',
    displayName: 'LayerNorm',
    prefix: 'layernorm',
    category: 'Normalization Layers',
    description: 'Layer Normalization module across feature channels.',
    torchEquivalent: 'torch.nn.LayerNorm(normalized_shape)',
    defaultParams: { eps: 0.00001 },
    fields: [
      { key: 'eps', label: 'Epsilon', type: 'number', min: 0.000001, max: 0.1, step: 0.00001 },
    ],
  },
  {
    type: 'AnchorBoxHead',
    displayName: 'Detection Head',
    prefix: 'detection_head',
    category: 'Object Detection Heads',
    description: 'Multi-box classification + bounding box regression head [cx, cy, w, h, obj, cls...].',
    torchEquivalent: 'DetectionHead(in_features, num_classes, num_anchors)',
    defaultParams: { numClasses: 4, numAnchors: 3, iouThreshold: 0.45 },
    fields: [
      { key: 'numClasses', label: 'Num Classes *', type: 'number', required: true, min: 1, max: 200 },
      { key: 'numAnchors', label: 'Num Anchors', type: 'number', min: 1, max: 9 },
      { key: 'iouThreshold', label: 'NMS IoU Threshold', type: 'number', min: 0.1, max: 0.95, step: 0.05 },
    ],
  },
  {
    type: 'NonMaxSuppression',
    displayName: 'NMS Filter',
    prefix: 'nms',
    category: 'Object Detection Heads',
    advancedOnly: true,
    description: 'Suppresses overlapping candidate bounding boxes above IoU threshold.',
    torchEquivalent: 'ops.nms(boxes, scores, iou_threshold)',
    defaultParams: { iouThreshold: 0.5, scoreThreshold: 0.25 },
    fields: [
      { key: 'iouThreshold', label: 'IoU Threshold *', type: 'number', required: true, min: 0.1, max: 0.95, step: 0.05 },
      { key: 'scoreThreshold', label: 'Score Threshold', type: 'number', min: 0.05, max: 0.95, step: 0.05 },
    ],
  },
];

export function getLayerDefinition(type: LayerType): LayerDefinition {
  const found = LAYER_CATALOG.find((l) => l.type === type);
  if (!found) {
    throw new Error(`Unknown layer type: ${type}`);
  }
  return found;
}

export interface NodeShapeResult {
  nodeId: string;
  inputShape: number[] | null;
  outputShape: number[] | null;
  shapeLabel: string;
  error: string | null;
}

export interface GraphValidationResult {
  valid: boolean;
  errors: string[];
  orderedNodeIds: string[];
  nodeShapes: Record<string, NodeShapeResult>;
}

function formatTensorShape(shape: number[] | null): string {
  if (!shape || shape.length === 0) return '(None, ?)';
  return `(None, ${shape.join(', ')})`;
}

export function inferGraphShapes(
  graph: GraphData,
  expectedOutputDim?: number
): GraphValidationResult {
  const nodeMap = new Map<string, GraphNode>();
  for (const n of graph.nodes) nodeMap.set(n.id, n);

  const incoming = new Map<string, string[]>();
  const outgoing = new Map<string, string[]>();
  for (const n of graph.nodes) {
    incoming.set(n.id, []);
    outgoing.set(n.id, []);
  }
  for (const e of graph.edges) {
    if (nodeMap.has(e.source) && nodeMap.has(e.target)) {
      incoming.get(e.target)!.push(e.source);
      outgoing.get(e.source)!.push(e.target);
    }
  }

  // Kahn topological sort
  const inDegree = new Map<string, number>();
  for (const n of graph.nodes) {
    inDegree.set(n.id, incoming.get(n.id)!.length);
  }
  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }
  const ordered: string[] = [];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    ordered.push(curr);
    for (const next of outgoing.get(curr) || []) {
      const nd = (inDegree.get(next) || 0) - 1;
      inDegree.set(next, nd);
      if (nd === 0) queue.push(next);
    }
  }

  const errors: string[] = [];
  if (ordered.length !== graph.nodes.length) {
    errors.push('Cycle detected in neural network graph.');
  }

  const inputNodes = graph.nodes.filter((n) => n.type === 'Input');
  const outputNodes = graph.nodes.filter((n) => n.type === 'Output');
  if (inputNodes.length === 0) errors.push('Graph requires at least one Input layer.');
  if (outputNodes.length === 0) errors.push('Graph requires at least one Output layer.');

  const nodeShapes: Record<string, NodeShapeResult> = {};

  for (const id of ordered) {
    const node = nodeMap.get(id)!;
    const parents = incoming.get(id) || [];
    let inShape: number[] | null = null;
    let outShape: number[] | null = null;
    let nodeError: string | null = null;

    if (node.type === 'Input') {
      const c = Math.max(1, Number(node.params.channels ?? 1));
      const h = Math.max(4, Number(node.params.height ?? 28));
      const w = Math.max(4, Number(node.params.width ?? 28));
      outShape = [c, h, w];
    } else if (parents.length === 0) {
      nodeError = 'Layer has no incoming connection.';
    } else {
      const parentShape = nodeShapes[parents[0]]?.outputShape ?? null;
      inShape = parentShape;
      if (!parentShape) {
        nodeError = 'Upstream tensor shape is unresolved.';
      } else {
        switch (node.type) {
          case 'Conv2D': {
            if (parentShape.length !== 3) {
              nodeError = 'Conv2D requires a 3D spatial input [C, H, W].';
            } else {
              const [, h, w] = parentShape;
              const filters = Math.max(1, Number(node.params.filters ?? 32));
              const kr = Math.max(1, Number(node.params.filterRows ?? 3));
              const kc = Math.max(1, Number(node.params.filterCols ?? 3));
              const stride = Math.max(1, Number(node.params.stride ?? 1));
              const mode = String(node.params.borderMode ?? 'same');
              const oh = mode === 'same' ? Math.ceil(h / stride) : Math.floor((h - kr) / stride) + 1;
              const ow = mode === 'same' ? Math.ceil(w / stride) : Math.floor((w - kc) / stride) + 1;
              if (oh < 1 || ow < 1) {
                nodeError = 'Kernel size exceeds spatial dimensions.';
              } else {
                outShape = [filters, oh, ow];
              }
            }
            break;
          }
          case 'DepthwiseConv2D': {
            if (parentShape.length !== 3) {
              nodeError = 'DepthwiseConv2D requires [C, H, W] input.';
            } else {
              const [c, h, w] = parentShape;
              const kr = Math.max(1, Number(node.params.filterRows ?? 3));
              const kc = Math.max(1, Number(node.params.filterCols ?? 3));
              const stride = Math.max(1, Number(node.params.stride ?? 1));
              const mode = String(node.params.borderMode ?? 'same');
              const oh = mode === 'same' ? Math.ceil(h / stride) : Math.floor((h - kr) / stride) + 1;
              const ow = mode === 'same' ? Math.ceil(w / stride) : Math.floor((w - kc) / stride) + 1;
              outShape = oh >= 1 && ow >= 1 ? [c, oh, ow] : null;
              if (!outShape) nodeError = 'Output spatial size < 1.';
            }
            break;
          }
          case 'ConvTranspose2D': {
            if (parentShape.length !== 3) {
              nodeError = 'ConvTranspose2D requires [C, H, W] input.';
            } else {
              const [, h, w] = parentShape;
              const filters = Math.max(1, Number(node.params.filters ?? 32));
              const stride = Math.max(1, Number(node.params.stride ?? 2));
              outShape = [filters, h * stride, w * stride];
            }
            break;
          }
          case 'ZeroPadding2D': {
            if (parentShape.length !== 3) {
              nodeError = 'ZeroPadding2D requires [C, H, W] input.';
            } else {
              const pad = Math.max(1, Number(node.params.padding ?? 1));
              outShape = [parentShape[0], parentShape[1] + 2 * pad, parentShape[2] + 2 * pad];
            }
            break;
          }
          case 'MaxPooling2D':
          case 'AvgPooling2D': {
            if (parentShape.length !== 3) {
              nodeError = `${node.type} requires a 3D spatial input [C, H, W].`;
            } else {
              const [c, h, w] = parentShape;
              const pr = Math.max(1, Number(node.params.poolRows ?? 2));
              const pc = Math.max(1, Number(node.params.poolCols ?? 2));
              const stride = Math.max(1, Number(node.params.stride ?? pr));
              const mode = String(node.params.borderMode ?? 'valid');
              const oh = mode === 'same' ? Math.ceil(h / stride) : Math.floor((h - pr) / stride) + 1;
              const ow = mode === 'same' ? Math.ceil(w / stride) : Math.floor((w - pc) / stride) + 1;
              if (oh < 1 || ow < 1) {
                nodeError = 'Pooling window exceeds spatial dimensions.';
              } else {
                outShape = [c, oh, ow];
              }
            }
            break;
          }
          case 'GlobalMaxPooling2D':
          case 'GlobalAvgPooling2D': {
            if (parentShape.length !== 3) {
              nodeError = `${node.type} requires [C, H, W] input.`;
            } else {
              outShape = [parentShape[0]];
            }
            break;
          }
          case 'WideResNet':
          case 'ResNet18':
          case 'MobileNetV2':
          case 'VGG16':
          case 'YOLOv8Backbone': {
            if (parentShape.length !== 3) {
              nodeError = `${node.type} requires [C, H, W] image input.`;
            } else {
              const outC = Math.max(16, Number(node.params.outputChannels ?? 64));
              const oh = Math.max(1, Math.floor(parentShape[1] / 8));
              const ow = Math.max(1, Math.floor(parentShape[2] / 8));
              outShape = [outC, oh, ow];
            }
            break;
          }
          case 'BatchNorm2D':
          case 'LayerNorm':
          case 'Dropout':
          case 'Activation': {
            outShape = [...parentShape];
            break;
          }
          case 'Flatten': {
            const total = parentShape.reduce((acc, v) => acc * v, 1);
            outShape = [total];
            break;
          }
          case 'Reshape': {
            const c = Math.max(1, Number(node.params.channels ?? 1));
            const h = Math.max(1, Number(node.params.height ?? 1));
            const w = Math.max(1, Number(node.params.width ?? 1));
            const totalIn = parentShape.reduce((a, b) => a * b, 1);
            if (c * h * w !== totalIn) {
              nodeError = `Cannot reshape ${totalIn} elements into (${c}, ${h}, ${w}).`;
            } else {
              outShape = [c, h, w];
            }
            break;
          }
          case 'Dense':
          case 'LSTM':
          case 'GRU': {
            if (parentShape.length > 1) {
              nodeError = `${node.type} expects 1D vector input. Insert Flatten or GlobalPooling before it.`;
            } else {
              outShape = [Math.max(1, Number(node.params.units ?? 64))];
            }
            break;
          }
          case 'AnchorBoxHead': {
            const nc = Math.max(1, Number(node.params.numClasses ?? 4));
            const na = Math.max(1, Number(node.params.numAnchors ?? 3));
            outShape = [na * (5 + nc)];
            break;
          }
          case 'NonMaxSuppression': {
            outShape = [...parentShape];
            break;
          }
          case 'Output': {
            const targetDim = Math.max(1, Number(node.params.outputDim ?? 10));
            if (parentShape.length > 1) {
              nodeError = 'Output expects 1D feature vector. Add Flatten or GlobalPooling before Output.';
            } else if (expectedOutputDim !== undefined && targetDim !== expectedOutputDim) {
              nodeError = `Output Dimensions (${targetDim}) mismatch dataset classes (${expectedOutputDim}).`;
              outShape = [targetDim];
            } else {
              outShape = [targetDim];
            }
            break;
          }
        }
      }
    }

    if (nodeError) {
      errors.push(`${node.name}: ${nodeError}`);
    }

    nodeShapes[id] = {
      nodeId: id,
      inputShape: inShape,
      outputShape: outShape,
      shapeLabel: formatTensorShape(outShape),
      error: nodeError,
    };
  }

  // Handle nodes skipped due to cycles
  for (const n of graph.nodes) {
    if (!nodeShapes[n.id]) {
      nodeShapes[n.id] = {
        nodeId: n.id,
        inputShape: null,
        outputShape: null,
        shapeLabel: '(None, ?)',
        error: 'Node is part of a cycle.',
      };
    }
  }

  return {
    valid: errors.length === 0 && graph.nodes.length >= 2,
    errors,
    orderedNodeIds: ordered,
    nodeShapes,
  };
}

export function generateJsTorchCode(graph: GraphData, validation: GraphValidationResult): string {
  const lines: string[] = [
    "import { torch } from 'js-pytorch';",
    '',
    'export class VisualVisionModel extends torch.nn.Module {',
    '  constructor() {',
    '    super();',
  ];

  for (const id of validation.orderedNodeIds) {
    const node = graph.nodes.find((n) => n.id === id);
    const shape = validation.nodeShapes[id];
    if (!node || !shape) continue;

    const safeName = node.name.replace(/[^a-zA-Z0-9_]/g, '_');
    const inDim = shape.inputShape ? shape.inputShape.reduce((a, b) => a * b, 1) : 784;
    const outDim = shape.outputShape ? shape.outputShape.reduce((a, b) => a * b, 1) : 10;

    if (node.type === 'Dense' || node.type === 'Output') {
      const units = node.type === 'Output' ? Number(node.params.outputDim ?? 10) : Number(node.params.units ?? 64);
      lines.push(`    this.${safeName} = new torch.nn.Linear(${inDim}, ${units});`);
    } else if (node.type === 'Dropout') {
      lines.push(`    this.${safeName} = new torch.nn.Dropout(${Number(node.params.rate ?? 0.25)});`);
    } else if (node.type === 'LayerNorm') {
      lines.push(`    this.${safeName} = new torch.nn.LayerNorm([${outDim}]);`);
    } else if (node.type === 'Conv2D') {
      const inC = shape.inputShape ? shape.inputShape[0] : 1;
      lines.push(
        `    // ${safeName}: Conv2D(in=${inC}, out=${node.params.filters}, kernel=[${node.params.filterRows},${node.params.filterCols}], mode="${node.params.borderMode}") -> ${shape.shapeLabel}`
      );
    } else if (node.type !== 'Input') {
      lines.push(`    // ${safeName}: ${node.type} -> ${shape.shapeLabel}`);
    }
  }

  lines.push('    this.relu = new torch.nn.ReLU();');
  lines.push('  }');
  lines.push('');
  lines.push('  forward(x: any) {');
  lines.push('    let out = x;');

  for (const id of validation.orderedNodeIds) {
    const node = graph.nodes.find((n) => n.id === id);
    if (!node || node.type === 'Input') continue;
    const safeName = node.name.replace(/[^a-zA-Z0-9_]/g, '_');
    if (node.type === 'Dense' || node.type === 'Output') {
      lines.push(`    out = this.${safeName}.forward(out);`);
      if (node.params.activation === 'relu') {
        lines.push('    out = this.relu.forward(out);');
      }
    } else if (node.type === 'Dropout' || node.type === 'LayerNorm') {
      lines.push(`    out = this.${safeName}.forward(out);`);
    } else if (node.type === 'Flatten') {
      lines.push('    out = torch.reshape(out, [out.shape[0], -1]);');
    }
  }

  lines.push('    return out;');
  lines.push('  }');
  lines.push('}');
  return lines.join('\n');
}

export const AUTOML_PRESETS: Record<string, { label: string; taskType: 'classification' | 'object_detection'; graph: GraphData }> = {
  mnist_cnn: {
    label: 'CNN Classifier (MNIST 28x28)',
    taskType: 'classification',
    graph: {
      nodes: [
        { id: 'n_in', type: 'Input', name: 'Input_0', x: 110, y: 60, params: { channels: 1, height: 28, width: 28 } },
        { id: 'n_c1', type: 'Conv2D', name: 'convolution2d_1', x: 110, y: 175, params: { filterRows: 3, filterCols: 3, filters: 16, stride: 1, borderMode: 'same', dimOrdering: 'th', activation: 'relu', useBias: true } },
        { id: 'n_p1', type: 'MaxPooling2D', name: 'maxpooling2d_1', x: 110, y: 290, params: { poolRows: 2, poolCols: 2, stride: 2, borderMode: 'valid' } },
        { id: 'n_c2', type: 'Conv2D', name: 'convolution2d_2', x: 420, y: 60, params: { filterRows: 3, filterCols: 3, filters: 32, stride: 1, borderMode: 'same', dimOrdering: 'th', activation: 'relu', useBias: true } },
        { id: 'n_p2', type: 'MaxPooling2D', name: 'maxpooling2d_2', x: 420, y: 175, params: { poolRows: 2, poolCols: 2, stride: 2, borderMode: 'valid' } },
        { id: 'n_flat', type: 'Flatten', name: 'flatten_1', x: 420, y: 290, params: { startDim: 1 } },
        { id: 'n_d1', type: 'Dense', name: 'Dense_1', x: 420, y: 405, params: { units: 64, activation: 'relu', useBias: true, weightInit: 'xavier_uniform' } },
        { id: 'n_drop', type: 'Dropout', name: 'dropout_1', x: 730, y: 175, params: { rate: 0.2 } },
        { id: 'n_out', type: 'Output', name: 'Output_1', x: 730, y: 290, params: { outputDim: 10, activation: 'softmax' } },
      ],
      edges: [
        { id: 'e1', source: 'n_in', target: 'n_c1' },
        { id: 'e2', source: 'n_c1', target: 'n_p1' },
        { id: 'e3', source: 'n_p1', target: 'n_c2' },
        { id: 'e4', source: 'n_c2', target: 'n_p2' },
        { id: 'e5', source: 'n_p2', target: 'n_flat' },
        { id: 'e6', source: 'n_flat', target: 'n_d1' },
        { id: 'e7', source: 'n_d1', target: 'n_drop' },
        { id: 'e8', source: 'n_drop', target: 'n_out' },
      ],
    },
  },
  wideresnet_cifar: {
    label: 'WideResNet Transfer (RGB 32x32)',
    taskType: 'classification',
    graph: {
      nodes: [
        { id: 'n_in', type: 'Input', name: 'Input_1', x: 90, y: 210, params: { channels: 3, height: 32, width: 32 } },
        { id: 'n_wr', type: 'WideResNet', name: 'WideResNet_1', x: 380, y: 70, params: { weights: 'imagenet', outputChannels: 64, trainable: true } },
        { id: 'n_gmp', type: 'GlobalMaxPooling2D', name: 'GlobalMaxPooling2D_1', x: 380, y: 185, params: { keepdims: false } },
        { id: 'n_d1', type: 'Dense', name: 'Dense_1', x: 380, y: 300, params: { units: 32, activation: 'relu', useBias: true } },
        { id: 'n_d2', type: 'Dense', name: 'Dense_2', x: 380, y: 415, params: { units: 16, activation: 'relu', useBias: true } },
        { id: 'n_out', type: 'Output', name: 'Output_1', x: 690, y: 210, params: { outputDim: 4, activation: 'softmax' } },
      ],
      edges: [
        { id: 'e1', source: 'n_in', target: 'n_wr' },
        { id: 'e2', source: 'n_wr', target: 'n_gmp' },
        { id: 'e3', source: 'n_gmp', target: 'n_d1' },
        { id: 'e4', source: 'n_d1', target: 'n_d2' },
        { id: 'e5', source: 'n_d2', target: 'n_out' },
      ],
    },
  },
  yolo_detector: {
    label: 'YOLOv8-Tiny Object Detection (64x64)',
    taskType: 'object_detection',
    graph: {
      nodes: [
        { id: 'n_in', type: 'Input', name: 'Input_0', x: 90, y: 180, params: { channels: 3, height: 64, width: 64 } },
        { id: 'n_bb', type: 'YOLOv8Backbone', name: 'YOLOv8_1', x: 370, y: 75, params: { weights: 'coco', outputChannels: 64, trainable: true } },
        { id: 'n_bn', type: 'BatchNorm2D', name: 'batchnorm2d_1', x: 370, y: 190, params: { eps: 0.00001, momentum: 0.1 } },
        { id: 'n_gap', type: 'GlobalAvgPooling2D', name: 'GlobalAvgPooling2D_1', x: 370, y: 305, params: { keepdims: false } },
        { id: 'n_det', type: 'AnchorBoxHead', name: 'detection_head_1', x: 660, y: 130, params: { numClasses: 3, numAnchors: 3, iouThreshold: 0.45 } },
        { id: 'n_out', type: 'Output', name: 'Output_0', x: 660, y: 270, params: { outputDim: 3, activation: 'sigmoid' } },
      ],
      edges: [
        { id: 'e1', source: 'n_in', target: 'n_bb' },
        { id: 'e2', source: 'n_bb', target: 'n_bn' },
        { id: 'e3', source: 'n_bn', target: 'n_gap' },
        { id: 'e4', source: 'n_gap', target: 'n_det' },
        { id: 'e5', source: 'n_det', target: 'n_out' },
      ],
    },
  },
};
