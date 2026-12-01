import React, { useState, useRef, useEffect } from 'react';
import {
  Download,
  Upload,
  Play,
  CheckCircle2,
  Copy,
  Eraser,
  BookOpen,
  Terminal,
  Check,
  ExternalLink,
} from 'lucide-react';
import {
  apiRequest,
  downloadProtectedFile,
  type DatasetItem,
  type DeploymentItem,
  type ProjectItem,
  type TrainingRunItem,
} from '../lib/api';

interface InferenceDeployTabProps {
  project: ProjectItem;
  datasets: DatasetItem[];
  runs: TrainingRunItem[];
  deployments?: DeploymentItem[];
  onDeployed: (dep: DeploymentItem) => void;
}

type SubTab = 'dataset' | 'form' | 'download' | 'deploy';
type DocTab = 'curl' | 'payload' | 'response' | 'python' | 'node';

export function InferenceDeployTab({
  project,
  datasets,
  runs,
  deployments = [],
  onDeployed,
}: InferenceDeployTabProps) {
  const [subTab, setSubTab] = useState<SubTab>('deploy');
  const trainedRuns = runs.filter((r) => r.hasWeights);
  const [selectedRunId, setSelectedRunId] = useState<string>(trainedRuns[0]?.id || '');

  // Dataset Inference state
  const [inferDatasetId, setInferDatasetId] = useState<string>(project.datasetId || datasets[0]?.id || '');
  const [batchResults, setBatchResults] = useState<any[] | null>(null);
  const [batchAccuracy, setBatchAccuracy] = useState<number | null>(null);
  const [runningBatch, setRunningBatch] = useState(false);

  // Form Inference state (image upload + interactive draw pad)
  const [formImage, setFormImage] = useState<string>('');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [formPred, setFormPred] = useState<any | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [runningForm, setRunningForm] = useState(false);
  const drawCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  // Deploy state
  const [serviceName, setServiceName] = useState(
    project.name.split(' ')[0].replace(/[^a-zA-Z0-9_-]/g, '') || 'VisionService'
  );
  const [targetType, setTargetType] = useState<'this_instance' | 'remote_instance'>('this_instance');
  const [remoteHost, setRemoteHost] = useState('myaws.amazon.com');
  const [remotePort, setRemotePort] = useState('22');
  const [sshUser, setSshUser] = useState('mylogin');
  const [sshPass, setSshPass] = useState('');
  const [deploying, setDeploying] = useState(false);
  const [latestDeployment, setLatestDeployment] = useState<DeploymentItem | null>(null);
  const [deployError, setDeployError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [docTab, setDocTab] = useState<DocTab>('curl');

  const effectiveRunId = selectedRunId || trainedRuns[0]?.id || '';
  const effectiveRun = trainedRuns.find((r) => r.id === effectiveRunId) || null;

  const existingProjectDeployment =
    latestDeployment ||
    deployments.find((d) => d.projectId === project.id || d.serviceName === serviceName.trim()) ||
    null;

  const cleanServiceName = serviceName.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'VisionService';
  const originUrl = typeof window !== 'undefined' ? window.location.origin : 'https://your-host.example.com';
  const effectiveEndpointUrl =
    existingProjectDeployment?.endpointUrl ||
    `${originUrl}/api/v1/models/${encodeURIComponent(cleanServiceName)}/predict`;

  const inputNode = project.graphJson?.nodes?.find((n) => n.type === 'Input');
  const inC = Number(inputNode?.params?.channels ?? 1);
  const inH = Number(inputNode?.params?.height ?? 28);
  const inW = Number(inputNode?.params?.width ?? 28);
  const inputShapeStr = `(None, ${inC}, ${inH}, ${inW})`;

  function drawDataUrlOnCanvas(dataUrl: string) {
    const canvas = drawCanvasRef.current;
    if (!canvas || !dataUrl) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const scale = Math.min(canvas.width / Math.max(1, img.width), canvas.height / Math.max(1, img.height));
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const offsetX = (canvas.width - drawW) / 2;
      const offsetY = (canvas.height - drawH) / 2;
      ctx.imageSmoothingEnabled = img.width > 40;
      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
    };
    img.src = dataUrl;
  }

  // Initialize / restore canvas preview whenever switching to Form Inference tab
  useEffect(() => {
    if (subTab !== 'form') return;
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (formImage) {
      drawDataUrlOnCanvas(formImage);
    } else {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }, [subTab]);

  function clearDrawPad() {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setUploadedFileName(null);
    setFormPred(null);
    setFormError(null);
    setFormImage(canvas.toDataURL('image/png'));
  }

  function paintStrokeAt(clientX: number, clientY: number) {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
    setUploadedFileName(null);
    setFormImage(canvas.toDataURL('image/png'));
  }

  function handleFormImageUpload(file: File) {
    setFormError(null);
    setFormPred(null);
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = drawCanvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            const scale = Math.min(
              canvas.width / Math.max(1, img.width),
              canvas.height / Math.max(1, img.height)
            );
            const drawW = img.width * scale;
            const drawH = img.height * scale;
            const offsetX = (canvas.width - drawW) / 2;
            const offsetY = (canvas.height - drawH) / 2;
            ctx.imageSmoothingEnabled = img.width > 40;
            ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
          }
        }

        // Normalize uploaded PNG/JPG/WebP into a clean PNG data URL matching original resolution
        const exportCanvas = document.createElement('canvas');
        exportCanvas.width = Math.max(1, img.naturalWidth || img.width);
        exportCanvas.height = Math.max(1, img.naturalHeight || img.height);
        const exportCtx = exportCanvas.getContext('2d');
        if (exportCtx) {
          exportCtx.drawImage(img, 0, 0);
          setFormImage(exportCanvas.toDataURL('image/png'));
        }
        setUploadedFileName(`${file.name} (${exportCanvas.width}×${exportCanvas.height})`);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setFormError(`Could not decode image file "${file.name}". Please upload a valid PNG/JPG/WebP image.`);
    };
    img.src = objectUrl;
  }

  async function handleRunDatasetInference() {
    if (!effectiveRunId || !inferDatasetId) return;
    setRunningBatch(true);
    try {
      const res = await apiRequest<{ predictions: any[]; accuracy: number }>('/api/inference/run', {
        method: 'POST',
        body: JSON.stringify({ trainingRunId: effectiveRunId, datasetId: inferDatasetId, limit: 18 }),
      });
      setBatchResults(res.predictions);
      setBatchAccuracy(res.accuracy);
    } finally {
      setRunningBatch(false);
    }
  }

  async function handleRunFormInference() {
    if (!effectiveRunId || !formImage) return;
    setRunningForm(true);
    setFormError(null);
    try {
      const res = await apiRequest<{ result: any }>('/api/inference/run', {
        method: 'POST',
        body: JSON.stringify({ trainingRunId: effectiveRunId, imageData: formImage }),
      });
      setFormPred(res.result);
    } catch (err: any) {
      setFormError(err?.message || 'Inference failed.');
    } finally {
      setRunningForm(false);
    }
  }

  async function handleDeploy(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveRunId) {
      setDeployError('Train a model run first before deploying.');
      return;
    }
    setDeploying(true);
    setDeployError(null);
    try {
      const res = await apiRequest<{ deployment: DeploymentItem }>('/api/deployments', {
        method: 'POST',
        body: JSON.stringify({
          projectId: project.id,
          trainingRunId: effectiveRunId,
          serviceName,
          targetType,
          remoteHost: targetType === 'remote_instance' ? remoteHost : null,
          remotePort: targetType === 'remote_instance' ? Number(remotePort) : null,
        }),
      });
      setLatestDeployment(res.deployment);
      onDeployed(res.deployment);
    } catch (err: any) {
      setDeployError(err.message);
    } finally {
      setDeploying(false);
    }
  }

  function copySnippet(id: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  const sampleB64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

  const curlSnippet = `# 1. Encode a local PNG image as base64 (Linux/macOS)
IMG_B64=$(base64 -w 0 sample.png 2>/dev/null || base64 sample.png | tr -d '\\n')

# 2. Call the live inference endpoint (replace with your API key from API Keys)
curl -X POST "${effectiveEndpointUrl}" \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: dll_live_YOUR_API_KEY" \\
  -d "{\\"imageData\\":\\"data:image/png;base64,\${IMG_B64}\\"}"

# Quick one-liner with inline base64 PNG:
curl -X POST "${effectiveEndpointUrl}" \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: dll_live_YOUR_API_KEY" \\
  -d '{"imageData":"data:image/png;base64,${sampleB64}"}'`;

  const payloadSnippet = JSON.stringify(
    {
      imageData: `data:image/png;base64,${sampleB64}`,
    },
    null,
    2
  );

  const responseSnippet = JSON.stringify(
    {
      serviceName: existingProjectDeployment?.serviceName || cleanServiceName,
      version: existingProjectDeployment?.version || 1,
      predictedLabel: '2',
      predictedIndex: 2,
      confidence: 0.904,
      probabilities: [
        { label: '2', probability: 0.904 },
        { label: '0', probability: 0.029 },
        { label: '8', probability: 0.021 },
      ],
      boundingBoxes:
        project.taskType === 'object_detection'
          ? [{ label: '2', confidence: 0.904, bbox: [0.22, 0.18, 0.34, 0.34] }]
          : [],
      latencyMs: 3.68,
    },
    null,
    2
  );

  const pythonSnippet = `import base64
import requests

with open("sample.png", "rb") as f:
    b64 = base64.b64encode(f.read()).decode("utf-8")

resp = requests.post(
    "${effectiveEndpointUrl}",
    headers={
        "Content-Type": "application/json",
        "X-API-Key": "dll_live_YOUR_API_KEY",
    },
    json={"imageData": f"data:image/png;base64,{b64}"},
    timeout=15,
)
resp.raise_for_status()
print(resp.json())`;

  const nodeSnippet = `import fs from "node:fs";

const b64 = fs.readFileSync("sample.png").toString("base64");
const res = await fetch("${effectiveEndpointUrl}", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-API-Key": "dll_live_YOUR_API_KEY",
  },
  body: JSON.stringify({
    imageData: \`data:image/png;base64,\${b64}\`,
  }),
});
const data = await res.json();
console.log(data);`;

  const activeSnippetText =
    docTab === 'curl'
      ? curlSnippet
      : docTab === 'payload'
        ? payloadSnippet
        : docTab === 'response'
          ? responseSnippet
          : docTab === 'python'
            ? pythonSnippet
            : nodeSnippet;

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white">
      {/* Sub-navigation bar matching Screenshots 5 & 6 */}
      <div className="h-12 border-b border-slate-200 flex items-center justify-center gap-6 sm:gap-10 px-4 shrink-0 overflow-x-auto">
        {(
          [
            { id: 'dataset', label: 'Dataset Inference' },
            { id: 'form', label: 'Form Inference' },
            { id: 'download', label: 'Download' },
            { id: 'deploy', label: 'Deploy' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`h-full px-2 text-xs sm:text-[13px] border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              subTab === tab.id
                ? 'border-[#139B8F] text-slate-900 font-medium'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-6 bg-[#FAFAFA]">
        {subTab === 'deploy' && (
          <div className="max-w-4xl mx-auto space-y-6 mt-2">
            {/* Deploy Configuration Card */}
            <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded shadow-xs p-7">
              <form onSubmit={handleDeploy} className="space-y-5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Training Run</label>
                  <select
                    value={effectiveRunId}
                    onChange={(e) => setSelectedRunId(e.target.value)}
                    className="w-full pb-1.5 text-sm text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent cursor-pointer"
                  >
                    {trainedRuns.length === 0 ? (
                      <option value="">No trained runs available</option>
                    ) : (
                      trainedRuns.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.runName} ({(r.bestValAccuracy * 100).toFixed(1)}% Acc)
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">service name</label>
                  <input
                    type="text"
                    required
                    value={serviceName}
                    onChange={(e) => setServiceName(e.target.value)}
                    placeholder="MNIST"
                    className="w-full pb-1.5 text-sm text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-6 pt-1">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-800 cursor-pointer">
                    <input
                      type="radio"
                      name="targetType"
                      checked={targetType === 'this_instance'}
                      onChange={() => setTargetType('this_instance')}
                      className="w-4 h-4 accent-[#7C3AED] cursor-pointer"
                    />
                    <span>This Instance</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm text-slate-800 cursor-pointer">
                    <input
                      type="radio"
                      name="targetType"
                      checked={targetType === 'remote_instance'}
                      onChange={() => setTargetType('remote_instance')}
                      className="w-4 h-4 accent-[#7C3AED] cursor-pointer"
                    />
                    <span>Remote Instance</span>
                  </label>
                </div>

                {targetType === 'remote_instance' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        SSH server name/IP
                      </label>
                      <input
                        type="text"
                        value={remoteHost}
                        onChange={(e) => setRemoteHost(e.target.value)}
                        className="w-full pb-1 text-sm text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Port Number</label>
                      <input
                        type="number"
                        value={remotePort}
                        onChange={(e) => setRemotePort(e.target.value)}
                        className="w-full pb-1 text-sm text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Username</label>
                      <input
                        type="text"
                        value={sshUser}
                        onChange={(e) => setSshUser(e.target.value)}
                        className="w-full pb-1 text-sm text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Password</label>
                      <input
                        type="password"
                        value={sshPass}
                        onChange={(e) => setSshPass(e.target.value)}
                        className="w-full pb-1 text-sm text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {deployError && (
                  <div className="text-xs text-red-600 bg-red-50 border border-red-200 px-3 py-2 rounded">
                    {deployError}
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={deploying}
                    className="px-6 py-2 text-xs font-medium bg-[#139B8F] hover:bg-[#0F8278] text-white rounded cursor-pointer disabled:opacity-50"
                  >
                    {deploying ? 'Deploying...' : existingProjectDeployment ? 'Update Deployment' : 'Deploy'}
                  </button>
                </div>

                {existingProjectDeployment && (
                  <div className="pt-2 text-xs text-slate-700 break-all">
                    App is deployed at{' '}
                    <span className="font-mono text-[#139B8F]">{effectiveEndpointUrl}</span>
                  </div>
                )}
              </form>
            </div>

            {/* Comprehensive Deployment Specification, cURL & Payload Guide */}
            <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Terminal className="w-4 h-4 text-[#139B8F]" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Inference Endpoint Specification & Integration Guide
                    </h3>
                    <p className="text-xs text-slate-500">
                      {existingProjectDeployment
                        ? `Live service ${existingProjectDeployment.serviceName} v${existingProjectDeployment.version} (${existingProjectDeployment.activated ? 'Activated' : 'Deactivated'})`
                        : 'Preview endpoint contract — click Deploy above to activate'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copySnippet('endpoint_url', effectiveEndpointUrl)}
                    className="px-3 py-1.5 text-xs border border-slate-300 hover:bg-slate-50 text-slate-700 rounded inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedKey === 'endpoint_url' ? <Check className="w-3.5 h-3.5 text-[#139B8F]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'endpoint_url' ? 'Copied URL' : 'Copy Endpoint'}
                  </button>
                  <a
                    href="/api-docs"
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 text-xs border border-slate-300 hover:bg-slate-50 text-slate-700 rounded inline-flex items-center gap-1.5"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#139B8F]" />
                    Swagger Docs
                    <ExternalLink className="w-3 h-3 text-slate-400" />
                  </a>
                </div>
              </div>

              {/* Endpoint & Contract Summary */}
              <div className="px-6 py-4 bg-slate-50/70 border-b border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                    HTTP Endpoint
                  </div>
                  <div className="font-mono text-slate-800 bg-white border border-slate-200 rounded px-2.5 py-1.5 break-all">
                    <span className="font-semibold text-[#139B8F] mr-2">POST</span>
                    {effectiveEndpointUrl}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                    Authentication & Input Contract
                  </div>
                  <div className="bg-white border border-slate-200 rounded px-2.5 py-1.5 text-slate-700 space-y-0.5 tabular-nums">
                    <div>
                      Header: <code className="font-mono text-slate-900">X-API-Key: dll_live_...</code>{' '}
                      <span className="text-slate-400">or</span>{' '}
                      <code className="font-mono text-slate-900">Authorization: Bearer ...</code>
                    </div>
                    <div>
                      Task: <span className="font-medium">{project.taskType}</span> · Input Tensor:{' '}
                      <code className="font-mono text-slate-900">{inputShapeStr}</code>
                      {effectiveRun ? ` · Run: ${effectiveRun.runName}` : ''}
                    </div>
                  </div>
                </div>
              </div>

              {/* Request Schema Details */}
              <div className="px-6 py-3 border-b border-slate-200 text-xs text-slate-600 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <span className="font-mono font-semibold text-slate-800">imageData</span>{' '}
                  <span className="text-red-500">*</span>{' '}
                  <span className="text-slate-400">(string)</span>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Base64 PNG data URI (<code className="font-mono">data:image/png;base64,...</code>) or raw base64 PNG string.
                  </div>
                </div>
                <div>
                  <span className="font-mono font-semibold text-slate-800">Content-Type</span>{' '}
                  <span className="text-slate-400">(header)</span>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Must be <code className="font-mono">application/json</code> (max payload 25 MB).
                  </div>
                </div>
                <div>
                  <span className="font-mono font-semibold text-slate-800">Response Telemetry</span>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Every call is logged in Analytics & Logs and streamed live via Socket.IO.
                  </div>
                </div>
              </div>

              {/* Code & Payload Tabs */}
              <div className="px-6 pt-3 border-b border-slate-200 flex items-center justify-between gap-4 overflow-x-auto">
                <div className="flex items-center gap-5">
                  {(
                    [
                      { id: 'curl', label: 'cURL Command' },
                      { id: 'payload', label: 'Request Payload' },
                      { id: 'response', label: 'Sample Response' },
                      { id: 'python', label: 'Python' },
                      { id: 'node', label: 'Node.js' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setDocTab(t.id)}
                      className={`pb-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                        docTab === t.id
                          ? 'border-[#139B8F] text-[#139B8F]'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => copySnippet(`doc_${docTab}`, activeSnippetText)}
                  className="mb-2 text-xs text-[#139B8F] hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  {copiedKey === `doc_${docTab}` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === `doc_${docTab}` ? 'Copied' : 'Copy Code'}
                </button>
              </div>

              <pre className="p-5 bg-slate-900 text-slate-100 text-[11px] leading-relaxed font-mono overflow-x-auto">
                {activeSnippetText}
              </pre>
            </div>
          </div>
        )}

        {subTab === 'download' && (
          <div className="max-w-4xl mx-auto space-y-5">
            <div className="bg-white border border-slate-200 rounded shadow-xs p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Export Model Weights & Inference SDK
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Download serialized weights in PyTorch (.pt) or ONNX (.onnx) protobuf format.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={effectiveRunId}
                  onChange={(e) => setSelectedRunId(e.target.value)}
                  className="pb-1 text-xs border-b border-slate-300 text-slate-800 bg-transparent"
                >
                  {trainedRuns.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.runName}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!effectiveRunId}
                  onClick={() =>
                    downloadProtectedFile(
                      `/api/training-runs/${effectiveRunId}/export/pt`,
                      `${effectiveRun?.runName || 'model'}.pt`
                    )
                  }
                  className="px-4 py-2 text-xs font-medium bg-[#139B8F] hover:bg-[#0F8278] text-white rounded inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download .pt
                </button>
                <button
                  type="button"
                  disabled={!effectiveRunId}
                  onClick={() =>
                    downloadProtectedFile(
                      `/api/training-runs/${effectiveRunId}/export/onnx`,
                      `${effectiveRun?.runName || 'model'}.onnx`
                    )
                  }
                  className="px-4 py-2 text-xs font-medium border border-slate-300 hover:bg-slate-50 text-slate-800 rounded inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download .onnx
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {[
                {
                  id: 'onnx_py',
                  title: 'ONNX Runtime SDK (Python)',
                  code: `import onnxruntime as ort
import numpy as np

sess = ort.InferenceSession("${effectiveRun?.runName || 'model'}.onnx")
inp = np.random.randn(1, 1, 28, 28).astype(np.float32)
logits = sess.run(None, {"input_0": inp.reshape(1, -1)})[0]
print("Predicted class:", int(np.argmax(logits)))`,
                },
                {
                  id: 'pt_py',
                  title: 'PyTorch State Dict Loader (.pt)',
                  code: `import zipfile, json, numpy as np

with zipfile.ZipFile("${effectiveRun?.runName || 'model'}.pt", "r") as zf:
    meta = json.loads(zf.read("archive/state_dict.json"))
    print("Classes:", meta["classes"])
    for layer in meta["layers"]:
        w = np.frombuffer(zf.read(layer["weightBlob"]), dtype=np.float32)
        print(layer["name"], w.shape)`,
                },
              ].map((snip) => (
                <div key={snip.id} className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">{snip.title}</span>
                    <button
                      type="button"
                      onClick={() => copySnippet(snip.id, snip.code)}
                      className="text-[11px] text-[#139B8F] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      {copiedKey === snip.id ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="p-4 bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto">
                    {snip.code}
                  </pre>
                </div>
              ))}
            </div>
          </div>
        )}

        {subTab === 'form' && (
          <div className="max-w-4xl mx-auto bg-white border border-slate-200 rounded shadow-xs p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Interactive Vision Test Input
                </h3>
                <button
                  type="button"
                  onClick={clearDrawPad}
                  className="text-xs text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  Clear Pad
                </button>
              </div>

              <canvas
                ref={drawCanvasRef}
                width={140}
                height={140}
                onPointerDown={(e) => {
                  setIsDrawing(true);
                  paintStrokeAt(e.clientX, e.clientY);
                }}
                onPointerUp={() => setIsDrawing(false)}
                onPointerLeave={() => setIsDrawing(false)}
                onPointerMove={(e) => {
                  if (isDrawing) paintStrokeAt(e.clientX, e.clientY);
                }}
                className="w-44 h-44 bg-black rounded border border-slate-300 cursor-crosshair mx-auto block touch-none"
              />

              {uploadedFileName && (
                <div className="text-[11px] text-center font-mono text-slate-500 truncate">
                  Loaded: {uploadedFileName}
                </div>
              )}

              {formError && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded">
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-center gap-3">
                <label className="px-3 py-1.5 text-xs border border-slate-300 rounded hover:bg-slate-50 cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  Upload Image
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/bmp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFormImageUpload(file);
                      e.target.value = '';
                    }}
                  />
                </label>

                <button
                  type="button"
                  disabled={!effectiveRunId || !formImage || runningForm}
                  onClick={handleRunFormInference}
                  className="px-4 py-1.5 text-xs font-medium bg-[#139B8F] hover:bg-[#0F8278] text-white rounded inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5" />
                  {runningForm ? 'Running...' : 'Run Inference'}
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">js-pytorch Prediction</h3>
              {!formPred ? (
                <p className="text-xs text-slate-500">
                  Draw a digit/shape or upload a PNG/JPG image, then click Run Inference.
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="p-3 bg-[#E6F4F1] border border-[#139B8F]/30 rounded flex items-center justify-between">
                    <div>
                      <div className="text-[11px] text-[#0F766E]">Predicted Class</div>
                      <div className="text-xl font-bold text-slate-900">
                        {formPred.predictedLabel}
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="text-xs font-semibold text-[#0F766E]">
                        {(formPred.confidence * 100).toFixed(1)}%
                      </div>
                      <div className="text-[11px] text-slate-500">{formPred.latencyMs} ms</div>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {formPred.probabilities?.slice(0, 6).map((p: any) => (
                      <div key={p.label} className="text-xs">
                        <div className="flex justify-between mb-0.5 tabular-nums">
                          <span>{p.label}</span>
                          <span>{(p.probability * 100).toFixed(1)}%</span>
                        </div>
                        <div className="h-1.5 bg-slate-100 rounded overflow-hidden">
                          <div
                            className="h-full bg-[#139B8F]"
                            style={{ width: `${p.probability * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {subTab === 'dataset' && (
          <div className="max-w-5xl mx-auto space-y-5">
            <div className="bg-white border border-slate-200 rounded shadow-xs p-5 flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-wrap gap-5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Training Run</label>
                  <select
                    value={effectiveRunId}
                    onChange={(e) => setSelectedRunId(e.target.value)}
                    className="pb-1 text-sm border-b border-slate-300 bg-transparent"
                  >
                    {trainedRuns.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.runName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Target Dataset</label>
                  <select
                    value={inferDatasetId}
                    onChange={(e) => setInferDatasetId(e.target.value)}
                    className="pb-1 text-sm border-b border-slate-300 bg-transparent"
                  >
                    {datasets.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.recordCount} records)
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                type="button"
                disabled={!effectiveRunId || !inferDatasetId || runningBatch}
                onClick={handleRunDatasetInference}
                className="px-4 py-2 text-xs font-medium bg-[#139B8F] hover:bg-[#0F8278] text-white rounded cursor-pointer disabled:opacity-50"
              >
                {runningBatch ? 'Evaluating...' : 'Run Batch Inference'}
              </button>
            </div>

            {batchResults && (
              <div className="bg-white border border-slate-200 rounded shadow-xs p-5 space-y-4">
                <div className="text-sm font-semibold text-slate-800 tabular-nums">
                  Batch Accuracy: <span className="text-[#139B8F]">{((batchAccuracy || 0) * 100).toFixed(2)}%</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                  {batchResults.map((item) => (
                    <div key={item.recordId} className="border border-slate-200 rounded p-2 text-center">
                      <img
                        src={item.imageData}
                        alt={item.filename}
                        className="w-16 h-16 bg-slate-900 rounded object-contain mx-auto mb-1.5"
                      />
                      <div className="text-[11px] font-medium text-slate-800 flex items-center justify-center gap-1">
                        {item.predictedLabel === item.trueLabel && (
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        )}
                        {item.predictedLabel}
                      </div>
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        True: {item.trueLabel} · {item.latencyMs}ms
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
