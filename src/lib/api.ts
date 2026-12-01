import { io, type Socket } from 'socket.io-client';
import type { GraphData, HyperParametersConfig } from '../../shared/graphTypes';
import type {
  DatasetPreprocessConfig,
  TrainingMetricPoint,
  CrossValidationReport,
  BoundingBoxAnnotation,
} from '../../server/db/schema';

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  role: string;
}

export interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  lastUsedAt: string | null;
  revoked: boolean;
  createdAt: string;
}

export interface DatasetItem {
  id: string;
  name: string;
  taskType: 'classification' | 'object_detection' | 'segmentation';
  description: string;
  classes: string[];
  imageWidth: number;
  imageHeight: number;
  channels: number;
  preprocessingConfig: DatasetPreprocessConfig;
  recordCount: number;
  createdAt: string;
}

export interface DatasetRecordItem {
  id: string;
  datasetId: string;
  externalId: string | null;
  filename: string;
  imageData: string;
  width: number;
  height: number;
  channels: number;
  label: string;
  labelIndex: number;
  annotations: BoundingBoxAnnotation[];
  split: 'train' | 'val' | 'test';
  storageKey?: string | null;
  createdAt: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  taskType: 'classification' | 'object_detection';
  datasetId: string | null;
  isSample: boolean;
  graphJson: GraphData;
  hyperparams: HyperParametersConfig;
  createdAt: string;
  updatedAt: string;
}

export interface TrainingRunItem {
  id: string;
  projectId: string;
  runName: string;
  strategy: string;
  status: 'queued' | 'running' | 'completed' | 'stopped' | 'failed';
  currentEpoch: number;
  totalEpochs: number;
  bestEpoch: number;
  bestValAccuracy: number;
  bestValLoss: number;
  elapsedSeconds: number;
  hyperparamsSnapshot: HyperParametersConfig;
  metricsHistory: TrainingMetricPoint[];
  cvReport: CrossValidationReport | null;
  hasWeights: boolean;
  ptStorageKey?: string | null;
  onnxStorageKey?: string | null;
  reportStorageKey?: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface StorageConfigSummary {
  configured: boolean;
  bucket: string;
  region: string;
  endpoint: string;
}

export interface StorageObjectItem {
  key: string;
  relativePath: string;
  size: number;
  lastModified: string;
}

export interface DeploymentItem {
  id: string;
  projectId: string;
  trainingRunId: string;
  serviceName: string;
  version: number;
  activated: boolean;
  targetType: 'this_instance' | 'remote_instance';
  remoteHost: string | null;
  remotePort: number | null;
  endpointUrl: string;
  lastDeployedAt: string;
  createdAt: string;
}

export interface ApiLogItem {
  id: string;
  serviceName: string | null;
  logType: 'inference' | 'ingest';
  method: string;
  path: string;
  statusCode: number;
  latencyMs: number;
  requestMeta: Record<string, unknown>;
  responseSummary: Record<string, unknown>;
  createdAt: string;
}

// Keep auth token strictly in memory (never in localStorage/sessionStorage)
let memoryToken: string | null = null;
let socketInstance: Socket | null = null;

export function setAuthToken(token: string | null) {
  memoryToken = token;
  if (!token && socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export function getOrCreateSocket(): Socket | null {
  if (!memoryToken) return null;
  if (!socketInstance) {
    socketInstance = io({
      auth: { token: memoryToken },
      transports: ['websocket', 'polling'],
      reconnection: true,
    });
  }
  return socketInstance;
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (memoryToken) {
    headers.Authorization = `Bearer ${memoryToken}`;
  }
  const res = await fetch(path, { ...options, headers });
  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function downloadProtectedFile(path: string, filename: string) {
  const res = await fetch(path, {
    headers: memoryToken ? { Authorization: `Bearer ${memoryToken}` } : {},
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Download failed (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
