import React, { useState, useEffect } from 'react';
import {
  Copy,
  ChevronDown,
  Plus,
  ExternalLink,
  Trash2,
  KeyRound,
  BookOpen,
  Play,
  Database,
  Server,
  FileCode2,
  Activity,
  X,
  Upload,
  Download,
  RefreshCw,
  HardDrive,
  ArrowLeft,
  FolderUp,
  Image as ImageIcon,
  ChevronRight,
  Search,
  FileSpreadsheet,
  AlertTriangle,
  Check,
  Pencil,
} from 'lucide-react';
import {
  apiRequest,
  downloadProtectedFile,
  type ApiKeyItem,
  type ApiLogItem,
  type DatasetItem,
  type DatasetRecordItem,
  type DeploymentItem,
  type ProjectItem,
  type TrainingRunItem,
  type StorageConfigSummary,
  type StorageObjectItem,
} from '../lib/api';
import { AUTOML_PRESETS } from '../../shared/graphTypes';

/* ============================================================================
   1. PROJECTS VIEW (Matching Screenshot 9)
   ============================================================================ */
export function ProjectsView({
  projects,
  onOpenProject,
  onProjectCreated,
  onProjectDeleted,
}: {
  projects: ProjectItem[];
  onOpenProject: (p: ProjectItem) => void;
  onProjectCreated: (p: ProjectItem) => void;
  onProjectDeleted: (id: string) => void;
}) {
  const [tab, setTab] = useState<'my' | 'sample'>('sample');
  const [showNewModal, setShowNewModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTaskType, setNewTaskType] = useState<'classification' | 'object_detection'>('classification');
  const [newPreset, setNewPreset] = useState('mnist_cnn');
  const [creating, setCreating] = useState(false);

  const myProjects = projects.filter((p) => !p.isSample);
  const sampleProjects = projects.filter((p) => p.isSample);
  const displayed = tab === 'my' ? myProjects : sampleProjects;

  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const res = await apiRequest<{ project: ProjectItem }>('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          name: newName.trim(),
          taskType: newTaskType,
          presetKey: newPreset,
        }),
      });
      onProjectCreated(res.project);
      setShowNewModal(false);
      setNewName('');
      onOpenProject(res.project);
    } finally {
      setCreating(false);
    }
  }

  async function handleClone(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    const res = await apiRequest<{ project: ProjectItem }>(`/api/projects/${id}/clone`, {
      method: 'POST',
    });
    onProjectCreated(res.project);
    setTab('my');
  }

  async function handleDelete(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    await apiRequest(`/api/projects/${id}`, { method: 'DELETE' });
    onProjectDeleted(id);
  }

  return (
    <div className="flex-1 flex flex-col bg-white overflow-hidden">
      {/* Top Sub-tabs matching Screenshot 9 */}
      <div className="h-12 border-b border-slate-200 grid grid-cols-2 shrink-0">
        <button
          type="button"
          onClick={() => setTab('my')}
          className={`text-xs font-medium uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
            tab === 'my'
              ? 'border-[#139B8F] text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          MY PROJECTS ({myProjects.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('sample')}
          className={`text-xs font-medium uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
            tab === 'sample'
              ? 'border-[#139B8F] text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          SAMPLE PROJECTS ({sampleProjects.length})
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6 sm:p-10">
        <div className="max-w-xl mx-auto space-y-4">
          <div className="flex justify-end mb-2">
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="px-3.5 py-2 text-xs font-medium bg-[#139B8F] hover:bg-[#0F8278] text-white rounded inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Vision Project
            </button>
          </div>

          {displayed.length === 0 ? (
            <div className="text-center py-12 border border-dashed border-slate-200 rounded">
              <p className="text-sm text-slate-600">No custom projects created yet.</p>
              <p className="text-xs text-slate-400 mt-1">
                Create a new project or clone one of the Sample Projects.
              </p>
            </div>
          ) : (
            displayed.map((p) => (
              <div
                key={p.id}
                onClick={() => onOpenProject(p)}
                className="bg-[#9CD6D0] hover:bg-[#89CBC4] transition-colors rounded-xs shadow-xs px-5 py-3.5 flex items-center justify-between cursor-pointer"
              >
                <div className="min-w-0 pr-4">
                  <div className="text-sm font-medium text-slate-800 truncate">{p.name}</div>
                  <div className="text-[11px] text-slate-700/80 mt-0.5">
                    {p.taskType === 'object_detection' ? 'Object Detection' : 'Image Classification'}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0 text-slate-700">
                  <button
                    type="button"
                    title="Clone Project"
                    onClick={(e) => handleClone(e, p.id)}
                    className="p-1 hover:text-slate-950 cursor-pointer"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  {!p.isSample && (
                    <button
                      type="button"
                      title="Delete Project"
                      onClick={(e) => handleDelete(e, p.id)}
                      className="p-1 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                  <ChevronDown className="w-4 h-4 -rotate-90" />
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateProject}
            className="bg-white border border-slate-200 rounded shadow-lg w-full max-w-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Create Computer Vision Project</h3>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Project Name</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Defect Vision Classifier"
                className="w-full pb-1.5 text-sm border-b border-slate-300 focus:border-[#139B8F] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">CV Task</label>
              <select
                value={newTaskType}
                onChange={(e) => setNewTaskType(e.target.value as any)}
                className="w-full pb-1.5 text-sm border-b border-slate-300 bg-transparent"
              >
                <option value="classification">Image Classification</option>
                <option value="object_detection">Object Detection</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Initial Architecture</label>
              <select
                value={newPreset}
                onChange={(e) => setNewPreset(e.target.value)}
                className="w-full pb-1.5 text-sm border-b border-slate-300 bg-transparent"
              >
                {Object.entries(AUTOML_PRESETS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-1.5 text-xs font-medium bg-[#139B8F] text-white rounded cursor-pointer"
              >
                {creating ? 'Creating...' : 'Create Project'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   2. DEPLOYMENTS VIEW (Matching Screenshot 7)
   ============================================================================ */
export function DeploymentsView({
  deployments,
  onToggleDeployment,
  onDeleteDeployments,
}: {
  deployments: DeploymentItem[];
  onToggleDeployment: (id: string) => void;
  onDeleteDeployments: (ids: string[]) => void;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [testingDep, setTestingDep] = useState<DeploymentItem | null>(null);
  const [testImage, setTestImage] = useState('');
  const [testResult, setTestResult] = useState<any>(null);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(deployments.length / pageSize));
  const paged = deployments.slice((page - 1) * pageSize, page * pageSize);

  function toggleRow(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function runEndpointTest() {
    if (!testingDep || !testImage) return;
    const res = await apiRequest(`/api/v1/models/${testingDep.serviceName}/predict`, {
      method: 'POST',
      body: JSON.stringify({ imageData: testImage }),
    });
    setTestResult(res);
  }

  return (
    <div className="flex-1 overflow-y-auto bg-white p-6 sm:p-10">
      <div className="max-w-4xl mx-auto bg-white border border-slate-200 rounded shadow-xs p-5">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-slate-400">
                <th className="py-2.5 px-3 w-10">
                  <input
                    type="checkbox"
                    checked={paged.length > 0 && paged.every((d) => selectedIds.includes(d.id))}
                    onChange={(e) => {
                      if (e.target.checked) setSelectedIds(paged.map((d) => d.id));
                      else setSelectedIds([]);
                    }}
                    className="accent-[#139B8F]"
                  />
                </th>
                <th className="py-2.5 px-3 font-medium">Name</th>
                <th className="py-2.5 px-3 font-medium">Version</th>
                <th className="py-2.5 px-3 font-medium">Activated</th>
                <th className="py-2.5 px-3 font-medium">Last_deployed</th>
                <th className="py-2.5 px-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No active model deployments yet. Deploy a trained run from Inference/Deploy.
                  </td>
                </tr>
              ) : (
                paged.map((dep, idx) => (
                  <tr
                    key={dep.id}
                    className={idx % 2 === 1 ? 'bg-[#F1F1F1]' : 'bg-white'}
                  >
                    <td className="py-3 px-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(dep.id)}
                        onChange={() => toggleRow(dep.id)}
                        className="accent-[#139B8F]"
                      />
                    </td>
                    <td className="py-3 px-3 text-slate-800 font-medium">{dep.serviceName}</td>
                    <td className="py-3 px-3 text-slate-700">{dep.version}</td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => onToggleDeployment(dep.id)}
                        className="text-slate-700 hover:text-[#139B8F] underline cursor-pointer"
                      >
                        {String(dep.activated)}
                      </button>
                    </td>
                    <td className="py-3 px-3 text-slate-700">
                      {new Date(dep.lastDeployedAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => {
                          setTestingDep(dep);
                          setTestResult(null);
                        }}
                        title="Test Deployed Endpoint"
                        className="p-1 text-slate-700 hover:text-[#139B8F] cursor-pointer"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination & Delete footer matching Screenshot 7 */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-3">
            <div className="text-[11px] text-slate-400 tabular-nums">
              {selectedIds.length} selected / {deployments.length} total
            </div>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => {
                onDeleteDeployments(selectedIds);
                setSelectedIds([]);
              }}
              className="px-4 py-1.5 text-xs font-medium bg-slate-200 hover:bg-red-600 hover:text-white text-slate-600 rounded transition-colors cursor-pointer disabled:opacity-50"
            >
              Delete
            </button>
          </div>

          <div className="flex items-center gap-1 text-xs tabular-nums">
            <button
              type="button"
              onClick={() => setPage(1)}
              className="px-2 py-1 border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
            >
              |&lt;
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-2 py-1 border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
            >
              &lt;
            </button>
            <span className="px-2.5 py-1 border border-slate-300 bg-slate-100 rounded font-medium">
              {page}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-2 py-1 border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
            >
              &gt;
            </button>
            <button
              type="button"
              onClick={() => setPage(totalPages)}
              className="px-2 py-1 border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
            >
              &gt;|
            </button>
          </div>
        </div>
      </div>

      {testingDep && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded shadow-xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Test Live Endpoint: {testingDep.serviceName} (v{testingDep.version})
              </h3>
              <button
                type="button"
                onClick={() => setTestingDep(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-[11px] font-mono bg-slate-50 p-2 rounded border border-slate-200 break-all">
              POST {testingDep.endpointUrl}
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Upload Test Image (PNG)</label>
              <input
                type="file"
                accept="image/png"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => setTestImage(String(reader.result || ''));
                  reader.readAsDataURL(file);
                }}
                className="text-xs"
              />
            </div>
            <button
              type="button"
              disabled={!testImage}
              onClick={runEndpointTest}
              className="px-4 py-2 text-xs font-medium bg-[#139B8F] text-white rounded inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              Invoke Predict API
            </button>
            {testResult && (
              <pre className="p-3 bg-slate-900 text-slate-100 text-[11px] font-mono rounded overflow-auto max-h-48">
                {JSON.stringify(testResult, null, 2)}
              </pre>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   3. DATASETS VIEW + DATASET DETAIL & BULK RUSTFS MULTI-IMAGE UPLOAD
   ============================================================================ */
interface StagedUploadItem {
  id: string;
  filename: string;
  label: string;
  split: 'auto' | 'train' | 'val' | 'test';
  imageData: string;
  sizeBytes: number;
}

const SPLIT_FOLDER_ALIASES: Record<string, 'train' | 'val' | 'test'> = {
  train: 'train',
  training: 'train',
  val: 'val',
  valid: 'val',
  validation: 'val',
  test: 'test',
  testing: 'test',
  eval: 'test',
};

const GENERIC_FOLDER_ALIASES = new Set([
  'images',
  'image',
  'img',
  'imgs',
  'data',
  'dataset',
  'datasets',
  'raw',
  'samples',
  'sample',
  'files',
  'all',
  'mnist',
  'cifar',
  'cifar10',
]);

const GENERIC_FILENAME_PREFIXES = new Set([
  'img',
  'image',
  'class',
  'sample',
  'frame',
  'photo',
  'pic',
  'file',
  'data',
  'test',
  'train',
  'val',
  'mnist',
  'digit',
]);

function inferLabelAndSplitFromFile(
  file: File,
  fallback: string,
  mode: 'uniform' | 'auto',
  targetSplit: 'auto' | 'train' | 'val' | 'test'
): {
  label: string;
  split: 'auto' | 'train' | 'val' | 'test';
  inferredFrom: 'uniform' | 'folder' | 'filename' | 'fallback';
} {
  const rel = ((file as any).webkitRelativePath as string | undefined) || '';
  const parts = rel.split('/').filter(Boolean);

  // Detect split from folder segments when targetSplit is auto
  let resolvedSplit: 'auto' | 'train' | 'val' | 'test' = targetSplit;
  if (targetSplit === 'auto' && parts.length >= 2) {
    for (const seg of parts.slice(0, -1)) {
      const mapped = SPLIT_FOLDER_ALIASES[seg.trim().toLowerCase()];
      if (mapped) {
        resolvedSplit = mapped;
        break;
      }
    }
  }

  if (mode === 'uniform') {
    return {
      label: fallback.trim() || 'unlabeled',
      split: resolvedSplit,
      inferredFrom: 'uniform',
    };
  }

  // 1. Check subfolder structure (skipping split/generic folders and avoiding root-only folder if it's a container)
  if (parts.length >= 3) {
    // Subfolders inside the selected root folder (index 1 .. length-2)
    for (let idx = parts.length - 2; idx >= 1; idx--) {
      const seg = parts[idx].trim();
      const lower = seg.toLowerCase();
      if (!SPLIT_FOLDER_ALIASES[lower] && !GENERIC_FOLDER_ALIASES.has(lower)) {
        return { label: seg, split: resolvedSplit, inferredFrom: 'folder' };
      }
    }
  }

  // 2. Parse filename prefix (e.g. cat_001.png -> cat, 7_12.png -> 7), skipping generic prefixes like class_9985.png
  const stem = file.name.replace(/\.[^.]+$/, '');
  const prefixMatch = stem.match(/^([a-zA-Z0-9-]+?)[_-]\d+/);
  if (prefixMatch && prefixMatch[1]) {
    const candidate = prefixMatch[1].trim();
    if (!GENERIC_FILENAME_PREFIXES.has(candidate.toLowerCase())) {
      return { label: candidate, split: resolvedSplit, inferredFrom: 'filename' };
    }
  }

  // 3. If parts.length === 2 (e.g. dragged folder cats/img1.png), only use folder if not split/generic
  if (parts.length === 2) {
    const folder = parts[0].trim();
    const lower = folder.toLowerCase();
    if (!SPLIT_FOLDER_ALIASES[lower] && !GENERIC_FOLDER_ALIASES.has(lower)) {
      return { label: folder, split: resolvedSplit, inferredFrom: 'folder' };
    }
  }

  return {
    label: fallback.trim() || 'unlabeled',
    split: resolvedSplit,
    inferredFrom: 'fallback',
  };
}

function parseLabelManifestText(
  text: string,
  fileName: string
): Array<{ filename: string; label: string; split?: 'train' | 'val' | 'test' }> {
  const trimmed = text.trim();
  if (!trimmed) return [];

  if (fileName.toLowerCase().endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return parsed
        .map((item: any) => ({
          filename: String(item?.filename ?? item?.file ?? item?.image ?? item?.name ?? '').trim(),
          label: String(item?.label ?? item?.class ?? item?.category ?? '').trim(),
          split: ['train', 'val', 'test'].includes(item?.split) ? item.split : undefined,
        }))
        .filter((x) => x.filename && x.label);
    }
    if (parsed && typeof parsed === 'object') {
      return Object.entries(parsed)
        .map(([k, v]) => ({ filename: k.trim(), label: String(v ?? '').trim() }))
        .filter((x) => x.filename && x.label);
    }
    return [];
  }

  // CSV / TSV parsing
  const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return [];
  const delim = lines[0].includes('\t') ? '\t' : ',';
  const firstCols = lines[0].split(delim).map((c) => c.trim().replace(/^["']|["']$/g, '').toLowerCase());

  let fileCol = 0;
  let labelCol = 1;
  let splitCol = -1;
  let startIdx = 0;

  const hasHeader =
    firstCols.some((c) => ['filename', 'file', 'image', 'name', 'path', 'id'].includes(c)) ||
    firstCols.some((c) => ['label', 'class', 'category', 'digit', 'target'].includes(c));

  if (hasHeader) {
    startIdx = 1;
    const foundFile = firstCols.findIndex((c) =>
      ['filename', 'file', 'image', 'name', 'path', 'id'].includes(c)
    );
    const foundLabel = firstCols.findIndex((c) =>
      ['label', 'class', 'category', 'digit', 'target'].includes(c)
    );
    const foundSplit = firstCols.findIndex((c) => ['split', 'subset'].includes(c));
    if (foundFile >= 0) fileCol = foundFile;
    if (foundLabel >= 0) labelCol = foundLabel;
    if (foundSplit >= 0) splitCol = foundSplit;
  }

  const out: Array<{ filename: string; label: string; split?: 'train' | 'val' | 'test' }> = [];
  for (let i = startIdx; i < lines.length; i++) {
    const cols = lines[i].split(delim).map((c) => c.trim().replace(/^["']|["']$/g, ''));
    const f = cols[fileCol] || '';
    const l = cols[labelCol] || '';
    const s = splitCol >= 0 ? cols[splitCol]?.toLowerCase() : '';
    if (f && l) {
      out.push({
        filename: f.split('/').pop() || f,
        label: l,
        split: s === 'train' || s === 'val' || s === 'test' ? s : undefined,
      });
    }
  }
  return out;
}

async function convertImageFileToPngDataUrl(
  file: File,
  targetW: number,
  targetH: number
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Cannot decode image: ${file.name}`));
      el.src = objectUrl;
    });
    const w = Math.max(8, Math.min(512, targetW || img.naturalWidth || 64));
    const h = Math.max(8, Math.min(512, targetH || img.naturalHeight || 64));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function DatasetsView({
  datasets,
  onDatasetCreated,
  onDatasetUpdated,
  onNavigateApiKeys,
}: {
  datasets: DatasetItem[];
  onDatasetCreated: (ds: DatasetItem) => void;
  onDatasetUpdated?: (ds: DatasetItem) => void;
  onNavigateApiKeys: () => void;
}) {
  const [name, setName] = useState('');
  const [taskType, setTaskType] = useState<'classification' | 'object_detection'>('classification');
  const [width, setWidth] = useState(28);
  const [height, setHeight] = useState(28);
  const [channels, setChannels] = useState(1);

  const [selectedDatasetId, setSelectedDatasetId] = useState<string | null>(null);
  const selectedDataset = datasets.find((d) => d.id === selectedDatasetId) || null;

  const [records, setRecords] = useState<DatasetRecordItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [splitFilter, setSplitFilter] = useState<'all' | 'train' | 'val' | 'test'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Bulk Upload state
  const [labelMode, setLabelMode] = useState<'auto' | 'uniform'>('auto');
  const [defaultLabel, setDefaultLabel] = useState('unlabeled');
  const [targetSplit, setTargetSplit] = useState<'auto' | 'train' | 'val' | 'test'>('auto');
  const [stagedItems, setStagedItems] = useState<Array<StagedUploadItem & { inferredFrom?: string }>>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [preparingFiles, setPreparingFiles] = useState(false);
  const [uploadingBulk, setUploadingBulk] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Record relabel / clear controls
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [editingLabelValue, setEditingLabelValue] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);
  const [applyingManifest, setApplyingManifest] = useState(false);

  async function fetchDatasetDetail(datasetId: string) {
    setLoadingRecords(true);
    try {
      const res = await apiRequest<{ dataset: DatasetItem; records: DatasetRecordItem[]; totalCount: number }>(
        `/api/datasets/${datasetId}/records?limit=120`
      );
      setRecords(res.records || []);
      setTotalCount(res.totalCount || 0);
      if (onDatasetUpdated && res.dataset) {
        onDatasetUpdated({
          ...res.dataset,
          recordCount: res.totalCount || 0,
        });
      }
    } catch (err: any) {
      setUploadError(err?.message || 'Failed to load dataset records.');
    } finally {
      setLoadingRecords(false);
    }
  }

  useEffect(() => {
    if (!selectedDatasetId) {
      setRecords([]);
      setTotalCount(0);
      setStagedItems([]);
      setUploadMessage(null);
      setUploadError(null);
      setConfirmClearAll(false);
      setEditingRecordId(null);
      return;
    }
    fetchDatasetDetail(selectedDatasetId);
  }, [selectedDatasetId]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const res = await apiRequest<{ dataset: DatasetItem }>('/api/datasets', {
      method: 'POST',
      body: JSON.stringify({
        name: name.trim(),
        taskType,
        imageWidth: width,
        imageHeight: height,
        channels,
      }),
    });
    onDatasetCreated(res.dataset);
    setName('');
    setSelectedDatasetId(res.dataset.id);
  }

  async function applyManifestMappings(
    mappings: Array<{ filename: string; label: string; split?: 'train' | 'val' | 'test' }>
  ) {
    if (!selectedDataset || mappings.length === 0) return;

    const mapByExact = new Map<string, { label: string; split?: 'train' | 'val' | 'test' }>();
    const mapByStem = new Map<string, { label: string; split?: 'train' | 'val' | 'test' }>();
    for (const m of mappings) {
      const cleanName = m.filename.split('/').pop()?.toLowerCase() || '';
      const stem = cleanName.replace(/\.[^.]+$/, '');
      if (cleanName) mapByExact.set(cleanName, { label: m.label, split: m.split });
      if (stem) mapByStem.set(stem, { label: m.label, split: m.split });
    }

    if (stagedItems.length > 0) {
      let matched = 0;
      setStagedItems((prev) =>
        prev.map((item) => {
          const lower = item.filename.toLowerCase();
          const stem = lower.replace(/\.[^.]+$/, '');
          const hit = mapByExact.get(lower) || mapByStem.get(stem);
          if (!hit) return item;
          matched++;
          return {
            ...item,
            label: hit.label,
            split: hit.split ?? item.split,
            inferredFrom: 'manifest',
          };
        })
      );
      setUploadMessage(`Applied manifest labels to ${matched} of ${stagedItems.length} staged images.`);
      return;
    }

    // Otherwise apply directly to already-uploaded records in PostgreSQL
    setApplyingManifest(true);
    setUploadError(null);
    try {
      let totalUpdated = 0;
      let latestClasses = selectedDataset.classes;
      let latestTotal = totalCount;
      for (let i = 0; i < mappings.length; i += 2000) {
        const chunk = mappings.slice(i, i + 2000);
        const res = await apiRequest<{ updatedCount: number; classes: string[]; totalCount: number }>(
          `/api/datasets/${selectedDataset.id}/records/apply-labels`,
          {
            method: 'POST',
            body: JSON.stringify({ mappings: chunk }),
          }
        );
        totalUpdated += res.updatedCount;
        latestClasses = res.classes;
        latestTotal = res.totalCount;
      }
      if (onDatasetUpdated) {
        onDatasetUpdated({
          ...selectedDataset,
          classes: latestClasses,
          recordCount: latestTotal,
        });
      }
      setUploadMessage(`Updated labels for ${totalUpdated} existing records across ${latestClasses.length} classes.`);
      await fetchDatasetDetail(selectedDataset.id);
    } catch (err: any) {
      setUploadError(err?.message || 'Failed to apply label manifest.');
    } finally {
      setApplyingManifest(false);
    }
  }

  async function handleManifestFileChange(file: File | null | undefined) {
    if (!file) return;
    setUploadError(null);
    try {
      const text = await file.text();
      const mappings = parseLabelManifestText(text, file.name);
      if (mappings.length === 0) {
        setUploadError('No valid filename/label pairs found in CSV/JSON manifest.');
        return;
      }
      await applyManifestMappings(mappings);
    } catch (err: any) {
      setUploadError(err?.message || 'Could not parse CSV/JSON label manifest.');
    }
  }

  async function handleStageFiles(fileList: FileList | File[] | null) {
    if (!fileList || !selectedDataset) return;
    const allFiles = Array.from(fileList);
    const manifestFiles = allFiles.filter((f) => /\.(csv|tsv|json)$/i.test(f.name));
    const files = allFiles.filter(
      (f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|bmp|gif)$/i.test(f.name)
    );
    if (files.length === 0 && manifestFiles.length > 0) {
      await handleManifestFileChange(manifestFiles[0]);
      return;
    }
    if (files.length === 0) {
      setUploadError('No valid image files found (supported: PNG, JPG, JPEG, WebP).');
      return;
    }
    setPreparingFiles(true);
    setUploadError(null);
    setUploadMessage(null);
    try {
      const manifestMap = new Map<string, { label: string; split?: 'train' | 'val' | 'test' }>();
      for (const mf of manifestFiles) {
        const text = await mf.text();
        for (const m of parseLabelManifestText(text, mf.name)) {
          const clean = m.filename.split('/').pop()?.toLowerCase() || '';
          const stem = clean.replace(/\.[^.]+$/, '');
          if (clean) manifestMap.set(clean, { label: m.label, split: m.split });
          if (stem) manifestMap.set(stem, { label: m.label, split: m.split });
        }
      }

      const nextItems: Array<StagedUploadItem & { inferredFrom?: string }> = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const pngDataUrl = await convertImageFileToPngDataUrl(
          f,
          selectedDataset.imageWidth,
          selectedDataset.imageHeight
        );
        const pngName = f.name.replace(/\.[^.]+$/, '') + '.png';
        const stemLower = f.name.replace(/\.[^.]+$/, '').toLowerCase();
        const manifestHit =
          manifestMap.get(f.name.toLowerCase()) ||
          manifestMap.get(pngName.toLowerCase()) ||
          manifestMap.get(stemLower);

        const inferred = inferLabelAndSplitFromFile(f, defaultLabel, labelMode, targetSplit);
        nextItems.push({
          id: `${Date.now()}_${i}_${f.name}`,
          filename: pngName,
          label: manifestHit?.label || inferred.label,
          split: manifestHit?.split || inferred.split,
          inferredFrom: manifestHit ? 'manifest' : inferred.inferredFrom,
          imageData: pngDataUrl,
          sizeBytes: Math.round((pngDataUrl.length * 3) / 4),
        });
      }
      setStagedItems((prev) => [...prev, ...nextItems]);
    } catch (err: any) {
      setUploadError(err?.message || 'Could not process selected images.');
    } finally {
      setPreparingFiles(false);
    }
  }

  async function handleBulkUploadToRustFs() {
    if (!selectedDataset || stagedItems.length === 0) return;
    setUploadingBulk(true);
    setUploadError(null);
    setUploadMessage(null);
    const total = stagedItems.length;
    setUploadProgress({ done: 0, total });

    try {
      const chunkSize = 50;
      let done = 0;
      let rustfsTotal = 0;
      let latestClasses = selectedDataset.classes;
      let latestCount = totalCount;

      for (let idx = 0; idx < stagedItems.length; idx += chunkSize) {
        const chunk = stagedItems.slice(idx, idx + chunkSize);
        const res = await apiRequest<{
          uploadedCount: number;
          rustfsUploadedCount: number;
          totalCount: number;
          classes: string[];
          records: DatasetRecordItem[];
        }>(`/api/datasets/${selectedDataset.id}/records/bulk-upload`, {
          method: 'POST',
          body: JSON.stringify({
            records: chunk.map((item) => ({
              filename: item.filename,
              imageData: item.imageData,
              label: item.label,
              split: item.split === 'auto' ? undefined : item.split,
              width: selectedDataset.imageWidth,
              height: selectedDataset.imageHeight,
              channels: selectedDataset.channels,
            })),
          }),
        });
        done += res.uploadedCount;
        rustfsTotal += res.rustfsUploadedCount;
        latestClasses = res.classes;
        latestCount = res.totalCount;
        setUploadProgress({ done, total });
      }

      if (onDatasetUpdated) {
        onDatasetUpdated({
          ...selectedDataset,
          classes: latestClasses,
          recordCount: latestCount,
        });
      }
      setStagedItems([]);
      setUploadMessage(
        `Successfully uploaded ${done} images (${rustfsTotal} stored in RustFS bucket).`
      );
      await fetchDatasetDetail(selectedDataset.id);
    } catch (err: any) {
      setUploadError(err?.message || 'Bulk upload to RustFS failed.');
    } finally {
      setUploadingBulk(false);
      setUploadProgress(null);
    }
  }

  async function handleSaveRecordLabel(recordId: string) {
    if (!selectedDataset || !editingLabelValue.trim()) return;
    setUploadError(null);
    try {
      const res = await apiRequest<{ record: DatasetRecordItem; classes: string[]; totalCount: number }>(
        `/api/datasets/${selectedDataset.id}/records/${recordId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ label: editingLabelValue.trim() }),
        }
      );
      setRecords((prev) => prev.map((r) => (r.id === recordId ? res.record : r)));
      setEditingRecordId(null);
      if (onDatasetUpdated) {
        onDatasetUpdated({
          ...selectedDataset,
          classes: res.classes,
          recordCount: res.totalCount,
        });
      }
    } catch (err: any) {
      setUploadError(err?.message || 'Failed to update record label.');
    }
  }

  async function handleDeleteRecord(recordId: string) {
    if (!selectedDataset) return;
    setUploadError(null);
    try {
      const res = await apiRequest<{ totalCount: number; classes: string[] }>(
        `/api/datasets/${selectedDataset.id}/records/${recordId}`,
        { method: 'DELETE' }
      );
      setRecords((prev) => prev.filter((r) => r.id !== recordId));
      setTotalCount(res.totalCount);
      if (onDatasetUpdated) {
        onDatasetUpdated({
          ...selectedDataset,
          classes: res.classes || selectedDataset.classes,
          recordCount: res.totalCount,
        });
      }
    } catch (err: any) {
      setUploadError(err?.message || 'Failed to delete record.');
    }
  }

  async function handleClearAllRecords() {
    if (!selectedDataset) return;
    setClearingAll(true);
    setUploadError(null);
    try {
      const res = await apiRequest<{ rustfsDeleted: number }>(
        `/api/datasets/${selectedDataset.id}/records`,
        { method: 'DELETE' }
      );
      setRecords([]);
      setTotalCount(0);
      setConfirmClearAll(false);
      if (onDatasetUpdated) {
        onDatasetUpdated({ ...selectedDataset, classes: [], recordCount: 0 });
      }
      setUploadMessage(`Cleared all records (${res.rustfsDeleted} objects removed from RustFS).`);
    } catch (err: any) {
      setUploadError(err?.message || 'Failed to clear dataset records.');
    } finally {
      setClearingAll(false);
    }
  }

  if (selectedDataset) {
    const filteredRecords = records.filter((r) => {
      if (splitFilter !== 'all' && r.split !== splitFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return r.filename.toLowerCase().includes(q) || r.label.toLowerCase().includes(q);
      }
      return true;
    });

    const stagedClassCounts = new Map<string, number>();
    let stagedFallbackCount = 0;
    for (const item of stagedItems) {
      stagedClassCounts.set(item.label, (stagedClassCounts.get(item.label) || 0) + 1);
      if (item.inferredFrom === 'fallback') stagedFallbackCount++;
    }
    const stagedClassSummary = Array.from(stagedClassCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12);

    return (
      <div className="flex-1 overflow-y-auto bg-[#FAFAFA] p-6 space-y-6">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Dataset Detail Header */}
          <div className="bg-white border border-slate-200 rounded shadow-xs p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setSelectedDatasetId(null)}
                className="text-xs font-medium text-[#139B8F] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Datasets
              </button>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Database className="w-5 h-5 text-[#139B8F]" />
                <h2 className="text-base font-semibold text-slate-900">{selectedDataset.name}</h2>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                <span>{selectedDataset.taskType}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">
                  {selectedDataset.channels}×{selectedDataset.imageHeight}×{selectedDataset.imageWidth}
                </span>
                <span aria-hidden="true">·</span>
                <span>{totalCount} records</span>
                <span aria-hidden="true">·</span>
                <span>
                  {selectedDataset.classes.length} classes
                  {selectedDataset.classes.length > 0
                    ? ` (${selectedDataset.classes.slice(0, 10).join(', ')}${selectedDataset.classes.length > 10 ? ', ...' : ''})`
                    : ''}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-slate-600">
                  RustFS: datasets/{selectedDataset.id}/
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onNavigateApiKeys}
              className="px-3.5 py-2 text-xs font-medium border border-slate-300 hover:bg-slate-50 text-slate-700 rounded inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              External Ingest API
            </button>
          </div>

          {/* Bulk Upload Multiple Images Directly to RustFS */}
          <div className="bg-white border border-slate-200 rounded shadow-xs p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Bulk Upload Images to RustFS
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select or drop multiple images (PNG, JPG, WebP) or a class-grouped folder (e.g.{' '}
                  <span className="font-mono text-slate-700">test/0/img.png</span>). Images are normalized to{' '}
                  <span className="font-mono text-slate-700">
                    {selectedDataset.imageWidth}×{selectedDataset.imageHeight}
                  </span>{' '}
                  PNG and uploaded directly to RustFS.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="px-3.5 py-1.5 text-xs font-medium bg-[#139B8F] hover:bg-[#0F8278] text-white rounded inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Select Multiple Images
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      handleStageFiles(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
                <label className="px-3.5 py-1.5 text-xs font-medium border border-slate-300 hover:bg-slate-50 text-slate-700 rounded inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
                  <FolderUp className="w-3.5 h-3.5" />
                  Select Folder
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    {...({ webkitdirectory: '', directory: '' } as any)}
                    className="hidden"
                    onChange={(e) => {
                      handleStageFiles(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
                <label
                  title="Apply filename,label mappings from a CSV or JSON file to staged or existing records"
                  className="px-3.5 py-1.5 text-xs font-medium border border-slate-300 hover:bg-slate-50 text-slate-700 rounded inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  {applyingManifest ? 'Applying Labels...' : 'Import Labels (CSV/JSON)'}
                  <input
                    type="file"
                    accept=".csv,.tsv,.json,text/csv,application/json"
                    className="hidden"
                    disabled={applyingManifest}
                    onChange={(e) => {
                      handleManifestFileChange(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>

            {/* Label & Split Configuration */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Labeling Mode</label>
                <select
                  value={labelMode}
                  onChange={(e) => setLabelMode(e.target.value as 'auto' | 'uniform')}
                  className="w-full pb-1.5 text-xs text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent"
                >
                  <option value="auto">Auto-detect from folder / filename prefix</option>
                  <option value="uniform">Apply default label below to all files</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Default / Fallback Class Label
                </label>
                <input
                  type="text"
                  value={defaultLabel}
                  onChange={(e) => setDefaultLabel(e.target.value)}
                  placeholder="e.g. cat, defect, 3"
                  className="w-full pb-1.5 text-xs text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Target Split</label>
                <select
                  value={targetSplit}
                  onChange={(e) => setTargetSplit(e.target.value as any)}
                  className="w-full pb-1.5 text-xs text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent"
                >
                  <option value="auto">Auto Split (Folder or 80% Train / 10% Val / 10% Test)</option>
                  <option value="train">Train Only</option>
                  <option value="val">Validation Only</option>
                  <option value="test">Test Only</option>
                </select>
              </div>
            </div>

            {/* Drag & Drop Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleStageFiles(e.dataTransfer.files);
              }}
              className={`border-2 border-dashed rounded p-6 text-center transition-colors ${
                isDragging
                  ? 'border-[#139B8F] bg-[#E6F4F1]/60'
                  : 'border-slate-300 bg-slate-50/50 hover:border-slate-400'
              }`}
            >
              <ImageIcon className="w-7 h-7 text-slate-400 mx-auto mb-2" />
              <p className="text-xs font-medium text-slate-700">
                {preparingFiles
                  ? 'Decoding & normalizing selected images...'
                  : 'Drag and drop multiple dataset images (plus optional labels.csv) here, or use the buttons above'}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Tip: Split folders like <span className="font-mono">test/</span> or generic names like{' '}
                <span className="font-mono">class_0.png</span> do not contain class labels—use per-class subfolders
                (<span className="font-mono">0/</span>, <span className="font-mono">1/</span>) or import a CSV/JSON label file.
              </p>
            </div>

            {uploadError && (
              <div className="p-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded">
                {uploadError}
              </div>
            )}

            {uploadMessage && (
              <div className="p-2.5 text-xs text-[#0F766E] bg-[#E6F4F1] border border-[#139B8F]/30 rounded">
                {uploadMessage}
              </div>
            )}

            {/* Staged Queue */}
            {stagedItems.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-slate-700 tabular-nums">
                      {stagedItems.length} images staged for RustFS upload (
                      {(stagedItems.reduce((a, b) => a + b.sizeBytes, 0) / 1024).toFixed(1)} KB)
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      Detected classes ({stagedClassCounts.size}):{' '}
                      {stagedClassSummary.map(([cls, count]) => `${cls} (${count})`).join(', ')}
                      {stagedClassCounts.size > 12 ? ', ...' : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={uploadingBulk}
                      onClick={() => setStagedItems([])}
                      className="px-3 py-1.5 text-xs border border-slate-300 hover:bg-slate-50 text-slate-600 rounded cursor-pointer disabled:opacity-50"
                    >
                      Clear Queue
                    </button>
                    <button
                      type="button"
                      disabled={uploadingBulk}
                      onClick={handleBulkUploadToRustFs}
                      className="px-4 py-1.5 text-xs font-medium bg-[#139B8F] hover:bg-[#0F8278] text-white rounded inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <HardDrive className="w-3.5 h-3.5" />
                      {uploadingBulk
                        ? `Uploading (${uploadProgress?.done ?? 0}/${uploadProgress?.total ?? stagedItems.length})...`
                        : `Upload ${stagedItems.length} Images to RustFS`}
                    </button>
                  </div>
                </div>

                {labelMode === 'auto' && stagedFallbackCount === stagedItems.length && stagedItems.length > 1 && (
                  <div className="p-2.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>
                      No per-class subfolders or class filename prefixes were detected (e.g.{' '}
                      <span className="font-mono">{stagedItems[0].filename}</span> inside a split/root folder), so all{' '}
                      {stagedItems.length} images defaulted to <span className="font-mono font-semibold">{stagedItems[0].label}</span>.
                      Click <strong>Import Labels (CSV/JSON)</strong> or organize into class subfolders before uploading.
                    </span>
                  </div>
                )}

                {uploadProgress && (
                  <div className="w-full h-1.5 bg-slate-100 rounded overflow-hidden">
                    <div
                      className="h-full bg-[#139B8F] transition-all"
                      style={{
                        width: `${Math.round((uploadProgress.done / Math.max(1, uploadProgress.total)) * 100)}%`,
                      }}
                    />
                  </div>
                )}

                {stagedItems.length > 60 && (
                  <div className="text-[11px] text-slate-400 tabular-nums">
                    Showing preview for first 60 of {stagedItems.length} staged images.
                  </div>
                )}

                <div className="max-h-60 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 p-1">
                  {stagedItems.slice(0, 60).map((item) => (
                    <div
                      key={item.id}
                      className="border border-slate-200 rounded p-2 bg-white space-y-1.5 relative"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setStagedItems((prev) => prev.filter((x) => x.id !== item.id))
                        }
                        title="Remove from queue"
                        className="absolute top-1 right-1 w-5 h-5 rounded bg-white/90 border border-slate-200 text-slate-500 hover:text-red-600 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                      <img
                        src={item.imageData}
                        alt={item.filename}
                        className="w-full h-16 bg-slate-900 rounded object-contain"
                      />
                      <div className="text-[10px] font-mono text-slate-500 truncate" title={item.filename}>
                        {item.filename}
                      </div>
                      <input
                        type="text"
                        value={item.label}
                        onChange={(e) => {
                          const val = e.target.value;
                          setStagedItems((prev) =>
                            prev.map((x) => (x.id === item.id ? { ...x, label: val, inferredFrom: 'manual' } : x))
                          );
                        }}
                        className="w-full text-[11px] font-medium text-slate-800 border-b border-slate-200 focus:border-[#139B8F] focus:outline-none pb-0.5"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Dataset Records & RustFS Object Mapping */}
          <div className="bg-white border border-slate-200 rounded shadow-xs p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 text-xs">
                {(['all', 'train', 'val', 'test'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setSplitFilter(tab)}
                    className={`px-3 py-1 rounded border cursor-pointer transition-colors ${
                      splitFilter === tab
                        ? 'bg-[#139B8F] text-white border-[#139B8F]'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {tab === 'all' ? `All (${records.length}${totalCount > records.length ? ` / ${totalCount}` : ''})` : tab.toUpperCase()}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-60">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter filename or label..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded focus:border-[#139B8F] focus:outline-none"
                  />
                </div>

                {totalCount > 0 && !confirmClearAll && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(true)}
                    className="px-3 py-1.5 text-xs border border-slate-300 hover:border-red-300 hover:text-red-600 text-slate-600 rounded inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear All
                  </button>
                )}

                {confirmClearAll && (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={clearingAll}
                      onClick={handleClearAllRecords}
                      className="px-3 py-1.5 text-xs font-medium bg-red-600 hover:bg-red-700 text-white rounded cursor-pointer disabled:opacity-50"
                    >
                      {clearingAll ? 'Clearing...' : `Confirm Clear (${totalCount})`}
                    </button>
                    <button
                      type="button"
                      disabled={clearingAll}
                      onClick={() => setConfirmClearAll(false)}
                      className="px-2.5 py-1.5 text-xs border border-slate-300 text-slate-600 rounded hover:bg-slate-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                    <th className="py-2.5 px-3 font-medium">Preview</th>
                    <th className="py-2.5 px-3 font-medium">Filename</th>
                    <th className="py-2.5 px-3 font-medium">Class Label</th>
                    <th className="py-2.5 px-3 font-medium">Split</th>
                    <th className="py-2.5 px-3 font-medium">RustFS Object Key</th>
                    <th className="py-2.5 px-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {loadingRecords ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        Loading dataset records...
                      </td>
                    </tr>
                  ) : filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        No records in this view. Drag and drop images above to bulk upload directly into RustFS.
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3">
                          <img
                            src={rec.imageData}
                            alt={rec.filename}
                            className="w-9 h-9 bg-slate-900 rounded object-contain border border-slate-200"
                          />
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-800">{rec.filename}</td>
                        <td className="py-2 px-3 font-medium text-slate-800">
                          {editingRecordId === rec.id ? (
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="text"
                                value={editingLabelValue}
                                onChange={(e) => setEditingLabelValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveRecordLabel(rec.id);
                                  if (e.key === 'Escape') setEditingRecordId(null);
                                }}
                                autoFocus
                                className="w-24 px-1.5 py-0.5 text-xs border border-[#139B8F] rounded focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveRecordLabel(rec.id)}
                                title="Save label"
                                className="p-1 text-[#139B8F] hover:text-[#0F766E] cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingRecordId(null)}
                                title="Cancel"
                                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingRecordId(rec.id);
                                setEditingLabelValue(rec.label);
                              }}
                              title="Click to edit label"
                              className="inline-flex items-center gap-1.5 hover:text-[#139B8F] cursor-pointer group"
                            >
                              <span>{rec.label}</span>
                              <Pencil className="w-3 h-3 text-slate-300 group-hover:text-[#139B8F]" />
                            </button>
                          )}
                        </td>
                        <td className="py-2 px-3 uppercase text-slate-500">{rec.split}</td>
                        <td className="py-2 px-3 font-mono text-[11px] text-slate-500 max-w-xs truncate">
                          {rec.storageKey || 'PostgreSQL inline'}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            {rec.storageKey && (
                              <button
                                type="button"
                                onClick={() =>
                                  downloadProtectedFile(
                                    `/api/storage/download?key=${encodeURIComponent(rec.storageKey!)}`,
                                    rec.filename
                                  )
                                }
                                title="Download from RustFS"
                                className="p-1 text-slate-600 hover:text-[#139B8F] cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteRecord(rec.id)}
                              title="Delete record & RustFS object"
                              className="p-1 text-slate-500 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto bg-[#FAFAFA] p-6 space-y-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="bg-white border border-slate-200 rounded shadow-xs p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Vision Datasets & External Ingest Stream
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select a dataset to bulk upload multiple images directly to RustFS, or stream batches via{' '}
              <code className="font-mono text-slate-700">/api/v1/ingest/records</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateApiKeys}
            className="px-4 py-2 text-xs font-medium bg-[#139B8F] hover:bg-[#0F8278] text-white rounded inline-flex items-center gap-1.5 cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            API Keys & Simulator Command
          </button>
        </div>

        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded shadow-xs p-5 grid grid-cols-1 sm:grid-cols-6 gap-4 items-end"
        >
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-slate-400 mb-1">Dataset Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. factory-camera-stream"
              className="w-full pb-1 text-sm border-b border-slate-300 focus:border-[#139B8F] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Task Type</label>
            <select
              value={taskType}
              onChange={(e) => setTaskType(e.target.value as any)}
              className="w-full pb-1 text-sm border-b border-slate-300 bg-transparent"
            >
              <option value="classification">Classification</option>
              <option value="object_detection">Object Detection</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Width × Height</label>
            <div className="flex items-center gap-1">
              <input
                type="number"
                value={width}
                onChange={(e) => setWidth(Number(e.target.value))}
                className="w-14 pb-1 text-sm border-b border-slate-300 tabular-nums"
              />
              <span className="text-xs text-slate-400">×</span>
              <input
                type="number"
                value={height}
                onChange={(e) => setHeight(Number(e.target.value))}
                className="w-14 pb-1 text-sm border-b border-slate-300 tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Channels</label>
            <select
              value={channels}
              onChange={(e) => setChannels(Number(e.target.value))}
              className="w-full pb-1 text-sm border-b border-slate-300 bg-transparent"
            >
              <option value={1}>1 (Gray)</option>
              <option value={3}>3 (RGB)</option>
            </select>
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-900 text-white rounded cursor-pointer"
          >
            Create Dataset
          </button>
        </form>

        <div className="bg-white border border-slate-200 rounded shadow-xs overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-3 px-4 font-medium">Dataset Name</th>
                <th className="py-3 px-4 font-medium">Task</th>
                <th className="py-3 px-4 font-medium">Dimensions</th>
                <th className="py-3 px-4 font-medium">Classes</th>
                <th className="py-3 px-4 font-medium text-right">Records</th>
                <th className="py-3 px-4 font-medium text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {datasets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No datasets yet. Create one above to open its detail view and bulk upload images to RustFS.
                  </td>
                </tr>
              ) : (
                datasets.map((ds) => (
                  <tr
                    key={ds.id}
                    onClick={() => setSelectedDatasetId(ds.id)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-medium text-slate-800">
                      <div className="flex items-center gap-2">
                        <Database className="w-4 h-4 text-[#139B8F] shrink-0" />
                        <span>{ds.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{ds.taskType}</td>
                    <td className="py-3 px-4 font-mono text-slate-600">
                      {ds.channels}×{ds.imageHeight}×{ds.imageWidth}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {ds.classes.length > 0 ? ds.classes.join(', ') : 'Auto-discovered on upload'}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-slate-900">
                      {ds.recordCount}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span className="inline-flex items-center gap-1 text-[#139B8F] font-medium">
                        Detail & Upload
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   4. API KEYS & EXTERNAL INGEST SIMULATOR VIEW
   ============================================================================ */
export function ApiKeysView() {
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [name, setName] = useState('External Vision Simulator');
  const [newRawKey, setNewRawKey] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ keys: ApiKeyItem[] }>('/api/keys').then((r) => setKeys(r.keys)).catch(() => {});
  }, []);

  async function handleCreateKey(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiRequest<{ key: ApiKeyItem; rawKey: string }>('/api/keys', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
    setKeys((prev) => [res.key, ...prev]);
    setNewRawKey(res.rawKey);
  }

  async function handleRevoke(id: string) {
    await apiRequest(`/api/keys/${id}`, { method: 'DELETE' });
    setKeys((prev) => prev.map((k) => (k.id === id ? { ...k, revoked: true } : k)));
  }

  const originUrl = typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:3000';

  return (
    <div className="flex-1 overflow-y-auto bg-[#FAFAFA] p-6 space-y-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white border border-slate-200 rounded shadow-xs p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              External Ingest & Inference API Keys
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Separate API-Key authentication for external data pipelines and deployed model inference endpoints.
            </p>
          </div>
          <a
            href="/api-docs"
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2 text-xs font-medium border border-slate-300 hover:bg-slate-50 text-slate-700 rounded inline-flex items-center gap-1.5"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Swagger Docs (/api-docs)
          </a>
        </div>

        <form
          onSubmit={handleCreateKey}
          className="bg-white border border-slate-200 rounded shadow-xs p-5 flex flex-wrap gap-4 items-end"
        >
          <div className="flex-1 min-w-[220px]">
            <label className="block text-[11px] text-slate-400 mb-1">Key Label</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full pb-1 text-sm border-b border-slate-300 focus:border-[#139B8F] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium bg-[#139B8F] hover:bg-[#0F8278] text-white rounded cursor-pointer"
          >
            Generate API Key
          </button>
        </form>

        {newRawKey && (
          <div className="bg-[#E6F4F1] border border-[#139B8F]/40 rounded p-4 space-y-2.5">
            <div className="text-xs font-semibold text-[#0F766E]">
              API Key Created (copy now — stored hashed in PostgreSQL):
            </div>
            <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 px-3 py-2 rounded font-mono text-xs">
              <span className="break-all">{newRawKey}</span>
              <button
                type="button"
                onClick={() => navigator.clipboard.writeText(newRawKey)}
                className="text-[#139B8F] hover:underline shrink-0 cursor-pointer"
              >
                Copy
              </button>
            </div>
            <div className="text-xs text-slate-700 pt-1">
              Run external ingest simulator CLI to push MNIST / CIFAR / Object Detection records via HTTP:
            </div>
            <pre className="p-3 bg-slate-900 text-slate-100 text-[11px] font-mono rounded overflow-x-auto">
{`DLL_API_KEY="${newRawKey}" DLL_BASE_URL="${originUrl}" npm run simulate:ingest -- --dataset mnist --count 60`}
            </pre>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded shadow-xs overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-3 px-4 font-medium">Name</th>
                <th className="py-3 px-4 font-medium">Prefix</th>
                <th className="py-3 px-4 font-medium">Scopes</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {keys.map((k) => (
                <tr key={k.id}>
                  <td className="py-3 px-4 font-medium text-slate-800">{k.name}</td>
                  <td className="py-3 px-4 font-mono text-slate-600">{k.keyPrefix}...</td>
                  <td className="py-3 px-4 text-slate-500">{k.scopes.join(', ')}</td>
                  <td className="py-3 px-4">
                    <span className={k.revoked ? 'text-red-600' : 'text-emerald-600 font-medium'}>
                      {k.revoked ? 'Revoked' : 'Active'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    {!k.revoked && (
                      <button
                        type="button"
                        onClick={() => handleRevoke(k.id)}
                        className="text-red-600 hover:underline cursor-pointer"
                      >
                        Revoke
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   5. API LOGS & INFERENCE ANALYTICS VIEW
   ============================================================================ */
export function AnalyticsLogsView({ liveLogs }: { liveLogs: ApiLogItem[] }) {
  const total = liveLogs.length;
  const infCount = liveLogs.filter((l) => l.logType === 'inference').length;
  const ingCount = liveLogs.filter((l) => l.logType === 'ingest').length;
  const avgLat =
    total > 0 ? (liveLogs.reduce((a, b) => a + b.latencyMs, 0) / total).toFixed(2) : '0.00';

  return (
    <div className="flex-1 overflow-y-auto bg-[#FAFAFA] p-6 space-y-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total API Events', val: String(total) },
            { label: 'Inference Requests', val: String(infCount) },
            { label: 'External Ingest Batches', val: String(ingCount) },
            { label: 'Avg Processing Latency', val: `${avgLat} ms` },
          ].map((stat) => (
            <div key={stat.label} className="bg-white border border-slate-200 rounded p-4 shadow-xs">
              <div className="text-[11px] text-slate-400">{stat.label}</div>
              <div className="text-xl font-semibold text-slate-900 tabular-nums mt-1">{stat.val}</div>
            </div>
          ))}
        </div>

        <div className="bg-white border border-slate-200 rounded shadow-xs overflow-x-auto">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#139B8F]" />
            <h3 className="text-sm font-semibold text-slate-900">
              Live Inference & Ingest Audit Stream
            </h3>
          </div>
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 px-4 font-medium">Timestamp</th>
                <th className="py-2.5 px-4 font-medium">Type</th>
                <th className="py-2.5 px-4 font-medium">Endpoint</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Latency</th>
                <th className="py-2.5 px-4 font-medium">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {liveLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No API events recorded yet. Events stream live via Socket.IO.
                  </td>
                </tr>
              ) : (
                liveLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 text-slate-500">
                      {new Date(log.createdAt).toLocaleTimeString()}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-700">{log.logType}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-700">
                      {log.method} {log.path}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-emerald-700">{log.statusCode}</td>
                    <td className="py-2.5 px-4 text-right font-mono">{log.latencyMs} ms</td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 truncate max-w-xs">
                      {JSON.stringify(log.responseSummary)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   6. ENVIRONMENTS & FILE BROWSER VIEWS
   ============================================================================ */
export function EnvironmentsView() {
  const [env, setEnv] = useState<any>(null);

  useEffect(() => {
    apiRequest('/api/environment/status').then(setEnv).catch(() => {});
  }, []);

  return (
    <div className="flex-1 overflow-y-auto bg-[#FAFAFA] p-6">
      <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded shadow-xs p-6 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <Server className="w-5 h-5 text-[#139B8F]" />
          <h2 className="text-base font-semibold text-slate-900">
            Compute Runtime & js-pytorch Environment
          </h2>
        </div>
        {env ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            {Object.entries(env).map(([k, v]) => (
              <div key={k} className="border border-slate-100 bg-slate-50/70 rounded p-3">
                <div className="text-slate-400 text-[11px]">{k}</div>
                <div className="font-mono text-slate-800 mt-1 break-all">{String(v)}</div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-xs text-slate-400">Querying runtime node...</div>
        )}
      </div>
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function FileBrowserView({
  projects,
  datasets,
}: {
  projects: ProjectItem[];
  datasets: DatasetItem[];
}) {
  const [runs, setRuns] = useState<TrainingRunItem[]>([]);
  const [storageInfo, setStorageInfo] = useState<StorageConfigSummary | null>(null);
  const [objects, setObjects] = useState<StorageObjectItem[]>([]);
  const [loadingStorage, setLoadingStorage] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [folderFilter, setFolderFilter] = useState<'all' | 'models' | 'datasets' | 'files'>('all');
  const [uploadFolder, setUploadFolder] = useState<'files' | 'datasets' | 'models'>('files');
  const [uploading, setUploading] = useState(false);

  async function refreshObjects() {
    setLoadingStorage(true);
    setStorageError(null);
    try {
      const res = await apiRequest<{
        storage: StorageConfigSummary;
        objects: StorageObjectItem[];
      }>('/api/storage/objects');
      setStorageInfo(res.storage);
      setObjects(res.objects || []);
    } catch (err: any) {
      setStorageError(err?.message || 'Could not query RustFS objects.');
    } finally {
      setLoadingStorage(false);
    }
  }

  useEffect(() => {
    refreshObjects();
    Promise.all(
      projects.slice(0, 6).map((p) =>
        apiRequest<{ runs: TrainingRunItem[] }>(`/api/projects/${p.id}/training-runs`)
          .then((r) => r.runs)
          .catch(() => [])
      )
    ).then((all) => setRuns(all.flat()));
  }, [projects]);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setStorageError(null);
    try {
      const dataUri = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read selected file.'));
        reader.readAsDataURL(file);
      });
      await apiRequest('/api/storage/upload', {
        method: 'POST',
        body: JSON.stringify({
          filename: file.name,
          contentBase64: dataUri,
          contentType: file.type || 'application/octet-stream',
          folder: uploadFolder,
        }),
      });
      await refreshObjects();
    } catch (err: any) {
      setStorageError(err?.message || 'Upload to RustFS failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleDeleteObject(key: string) {
    setStorageError(null);
    try {
      await apiRequest('/api/storage/object', {
        method: 'DELETE',
        body: JSON.stringify({ key }),
      });
      setObjects((prev) => prev.filter((o) => o.key !== key));
    } catch (err: any) {
      setStorageError(err?.message || 'Failed to delete object.');
    }
  }

  const filteredObjects = objects.filter((o) => {
    if (folderFilter === 'all') return true;
    return o.relativePath.startsWith(`${folderFilter}/`);
  });

  const totalSize = objects.reduce((acc, o) => acc + (o.size || 0), 0);

  return (
    <div className="flex-1 overflow-y-auto bg-[#FAFAFA] p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* RustFS Bucket Overview & Upload Toolbar */}
        <div className="bg-white border border-slate-200 rounded shadow-xs p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-start gap-3">
              <HardDrive className="w-5 h-5 text-[#139B8F] mt-0.5 shrink-0" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  RustFS Object Storage Browser
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 font-mono">
                  {storageInfo
                    ? `s3://${storageInfo.bucket} (${storageInfo.endpoint} · ${storageInfo.region})`
                    : 'Connecting to RustFS object storage...'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={uploadFolder}
                onChange={(e) => setUploadFolder(e.target.value as any)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white text-slate-700"
                title="Target folder in RustFS"
              >
                <option value="files">/files</option>
                <option value="datasets">/datasets</option>
                <option value="models">/models</option>
              </select>
              <label className="px-3.5 py-1.5 text-xs font-medium bg-[#139B8F] hover:bg-[#0F8278] text-white rounded inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploading ? 'Uploading...' : 'Upload to RustFS'}
                <input
                  type="file"
                  className="hidden"
                  disabled={uploading}
                  onChange={handleFileUpload}
                />
              </label>
              <button
                type="button"
                onClick={refreshObjects}
                disabled={loadingStorage}
                className="px-3 py-1.5 text-xs border border-slate-300 hover:bg-slate-50 text-slate-700 rounded inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingStorage ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 text-xs">
              {(['all', 'models', 'datasets', 'files'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFolderFilter(tab)}
                  className={`px-3 py-1 rounded border cursor-pointer transition-colors ${
                    folderFilter === tab
                      ? 'bg-[#139B8F] text-white border-[#139B8F]'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {tab === 'all' ? 'All Objects' : `/${tab}`}
                </button>
              ))}
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              {objects.length} objects · {formatBytes(totalSize)} stored
            </div>
          </div>

          {storageError && (
            <div className="p-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded">
              {storageError}
            </div>
          )}

          <div className="overflow-x-auto border border-slate-200 rounded">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="py-2.5 px-3 font-medium">Object Key</th>
                  <th className="py-2.5 px-3 font-medium">Folder</th>
                  <th className="py-2.5 px-3 font-medium text-right">Size</th>
                  <th className="py-2.5 px-3 font-medium">Last Modified</th>
                  <th className="py-2.5 px-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {filteredObjects.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      {loadingStorage
                        ? 'Loading objects from RustFS...'
                        : 'No stored objects in this folder yet. Ingest datasets, run training, or upload files.'}
                    </td>
                  </tr>
                ) : (
                  filteredObjects.map((obj) => {
                    const folder = obj.relativePath.split('/')[0] || 'files';
                    const filename = obj.relativePath.split('/').pop() || 'artifact.bin';
                    return (
                      <tr key={obj.key} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono text-slate-800 break-all">
                          {obj.relativePath}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500">/{folder}</td>
                        <td className="py-2.5 px-3 text-right text-slate-700">
                          {formatBytes(obj.size)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500">
                          {obj.lastModified ? new Date(obj.lastModified).toLocaleString() : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                downloadProtectedFile(
                                  `/api/storage/download?key=${encodeURIComponent(obj.key)}`,
                                  filename
                                )
                              }
                              title="Download from RustFS"
                              className="p-1 text-slate-600 hover:text-[#139B8F] cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteObject(obj.key)}
                              title="Delete from RustFS"
                              className="p-1 text-slate-500 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Trained Model Checkpoints & Dataset Summary */}
        <div className="bg-white border border-slate-200 rounded shadow-xs p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <FileCode2 className="w-5 h-5 text-[#139B8F]" />
            <h2 className="text-sm font-semibold text-slate-900">
              Trained Model Checkpoints (.pt / .onnx) & Dataset Catalog
            </h2>
          </div>

          <div className="space-y-2 text-xs">
            {runs
              .filter((r) => r.hasWeights)
              .map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5 px-3 border border-slate-200 rounded"
                >
                  <div>
                    <span className="font-mono font-medium text-slate-800">{r.runName}</span>
                    <span className="text-slate-400 ml-2 tabular-nums">
                      Val Acc: {(r.bestValAccuracy * 100).toFixed(1)}%
                    </span>
                    {r.ptStorageKey && (
                      <span className="ml-2 text-[11px] font-mono text-[#139B8F]">
                        [RustFS Synced]
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        downloadProtectedFile(`/api/training-runs/${r.id}/export/pt`, `${r.runName}.pt`)
                      }
                      className="px-2.5 py-1 border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                    >
                      {r.runName}.pt
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadProtectedFile(
                          `/api/training-runs/${r.id}/export/onnx`,
                          `${r.runName}.onnx`
                        )
                      }
                      className="px-2.5 py-1 border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                    >
                      {r.runName}.onnx
                    </button>
                  </div>
                </div>
              ))}

            {datasets.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between py-2.5 px-3 border border-slate-200 rounded bg-slate-50/50"
              >
                <span className="font-mono text-slate-700">/datasets/{d.name}</span>
                <span className="text-slate-500 tabular-nums">{d.recordCount} PNG records</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
