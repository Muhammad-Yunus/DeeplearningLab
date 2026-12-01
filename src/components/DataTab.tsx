import React, { useState, useEffect, useRef } from 'react';
import { Pencil, Check, X, SlidersHorizontal, Image as ImageIcon, Database } from 'lucide-react';
import {
  apiRequest,
  type DatasetItem,
  type DatasetRecordItem,
  type ProjectItem,
} from '../lib/api';
import type { BoundingBoxAnnotation } from '../../server/db/schema';

interface DataTabProps {
  project: ProjectItem;
  datasets: DatasetItem[];
  onProjectUpdated: (updated: ProjectItem) => void;
  onDatasetUpdated: (updated: DatasetItem) => void;
  onNavigateApiKeys: () => void;
}

export function DataTab({
  project,
  datasets,
  onProjectUpdated,
  onDatasetUpdated,
  onNavigateApiKeys,
}: DataTabProps) {
  const activeDataset = datasets.find((d) => d.id === project.datasetId) || null;
  const [records, setRecords] = useState<DatasetRecordItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loadingRecords, setLoadingRecords] = useState(false);

  const [selectedColumn, setSelectedColumn] = useState<'label' | 'image' | null>(null);
  const [savingPreprocess, setSavingPreprocess] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Split & preprocessing local draft synced from activeDataset
  const [splitPreset, setSplitPreset] = useState('80-10-10');
  const [trainPct, setTrainPct] = useState(80);
  const [valPct, setValPct] = useState(10);
  const [testPct, setTestPct] = useState(10);
  const [shuffle, setShuffle] = useState(true);
  const [loadMode, setLoadMode] = useState<'batch' | 'memory'>('batch');
  const [resizeW, setResizeW] = useState(28);
  const [resizeH, setResizeH] = useState(28);
  const [channels, setChannels] = useState(1);
  const [normalizeMode, setNormalizeMode] = useState<'zero_one' | 'imagenet' | 'zscore'>('zero_one');
  const [hFlip, setHFlip] = useState(false);
  const [vFlip, setVFlip] = useState(false);
  const [brightnessJitter, setBrightnessJitter] = useState(0);
  const [cutout, setCutout] = useState(false);

  // Annotation modal state
  const [annotatingRecord, setAnnotatingRecord] = useState<DatasetRecordItem | null>(null);
  const [draftLabel, setDraftLabel] = useState('');
  const [draftSplit, setDraftSplit] = useState<'train' | 'val' | 'test'>('train');
  const [draftBoxes, setDraftBoxes] = useState<BoundingBoxAnnotation[]>([]);
  const [drawingStart, setDrawingStart] = useState<{ x: number; y: number } | null>(null);
  const [drawingCurr, setDrawingCurr] = useState<{ x: number; y: number } | null>(null);
  const canvasBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!activeDataset) {
      setRecords([]);
      setTotalCount(0);
      return;
    }
    const cfg = activeDataset.preprocessingConfig;
    setTrainPct(cfg.splitRatio.train);
    setValPct(cfg.splitRatio.val);
    setTestPct(cfg.splitRatio.test);
    setSplitPreset(`${cfg.splitRatio.train}-${cfg.splitRatio.val}-${cfg.splitRatio.test}`);
    setShuffle(cfg.shuffle);
    setLoadMode(cfg.loadMode);
    setResizeW(cfg.resizeW);
    setResizeH(cfg.resizeH);
    setChannels(cfg.channels);
    setNormalizeMode(cfg.normalizeMode);
    setHFlip(cfg.augmentations.horizontalFlip);
    setVFlip(cfg.augmentations.verticalFlip);
    setBrightnessJitter(cfg.augmentations.brightnessJitter);
    setCutout(cfg.augmentations.cutout);

    let cancelled = false;
    setLoadingRecords(true);
    apiRequest<{ records: DatasetRecordItem[]; totalCount: number }>(
      `/api/datasets/${activeDataset.id}/records?limit=60`
    )
      .then((res) => {
        if (!cancelled) {
          setRecords(res.records);
          setTotalCount(res.totalCount);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingRecords(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeDataset?.id, activeDataset?.recordCount]);

  async function handleSelectDataset(datasetId: string) {
    const updated = await apiRequest<{ project: ProjectItem }>(`/api/projects/${project.id}`, {
      method: 'PUT',
      body: JSON.stringify({ datasetId: datasetId || null }),
    });
    onProjectUpdated(updated.project);
  }

  function handlePresetChange(val: string) {
    setSplitPreset(val);
    if (val === '90-5-5') {
      setTrainPct(90);
      setValPct(5);
      setTestPct(5);
    } else if (val === '80-10-10') {
      setTrainPct(80);
      setValPct(10);
      setTestPct(10);
    } else if (val === '70-15-15') {
      setTrainPct(70);
      setValPct(15);
      setTestPct(15);
    }
  }

  async function handleSavePreprocessing(applySplit = true) {
    if (!activeDataset) return;
    setSavingPreprocess(true);
    setStatusMessage(null);
    try {
      const res = await apiRequest<{ dataset: DatasetItem }>(
        `/api/datasets/${activeDataset.id}/preprocessing`,
        {
          method: 'PUT',
          body: JSON.stringify({
            applySplit,
            preprocessingConfig: {
              resizeW: Number(resizeW),
              resizeH: Number(resizeH),
              channels: Number(channels),
              normalizeMode,
              splitRatio: {
                train: Number(trainPct),
                val: Number(valPct),
                test: Number(testPct),
              },
              shuffle,
              loadMode,
              augmentations: {
                horizontalFlip: hFlip,
                verticalFlip: vFlip,
                rotationDeg: 0,
                brightnessJitter: Number(brightnessJitter),
                cutout,
              },
            },
          }),
        }
      );
      onDatasetUpdated({ ...res.dataset, recordCount: totalCount });
      // Refresh records to see updated splits
      const recRes = await apiRequest<{ records: DatasetRecordItem[]; totalCount: number }>(
        `/api/datasets/${activeDataset.id}/records?limit=60`
      );
      setRecords(recRes.records);
      setTotalCount(recRes.totalCount);
      setStatusMessage('Preprocessing & dataset splits persisted to PostgreSQL.');
    } catch (err: any) {
      setStatusMessage(err.message);
    } finally {
      setSavingPreprocess(false);
    }
  }

  function openAnnotator(rec: DatasetRecordItem) {
    setAnnotatingRecord(rec);
    setDraftLabel(rec.label);
    setDraftSplit(rec.split);
    setDraftBoxes(rec.annotations || []);
  }

  async function saveAnnotation() {
    if (!annotatingRecord) return;
    const res = await apiRequest<{ record: DatasetRecordItem }>(
      `/api/records/${annotatingRecord.id}/annotations`,
      {
        method: 'PUT',
        body: JSON.stringify({
          label: draftLabel,
          split: draftSplit,
          annotations: draftBoxes,
        }),
      }
    );
    setRecords((prev) => prev.map((r) => (r.id === res.record.id ? res.record : r)));
    setAnnotatingRecord(null);
  }

  function getRelativeCoords(e: React.MouseEvent) {
    const rect = canvasBoxRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  }

  const trainCount = Math.round((totalCount * trainPct) / 100);
  const valCount = Math.round((totalCount * valPct) / 100);
  const testCount = Math.max(0, totalCount - trainCount - valCount);

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden bg-[#FAFAFA]">
      {/* Main Center Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
        {/* Top Dataset & Split Card matching Screenshot 8 */}
        <div className="bg-white border border-slate-200 rounded shadow-xs p-5 max-w-5xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-end">
            <div className="md:col-span-4">
              <label className="block text-[11px] font-medium text-slate-400 mb-1">Dataset</label>
              <select
                value={project.datasetId || ''}
                onChange={(e) => handleSelectDataset(e.target.value)}
                className="w-full pb-1.5 text-sm text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent cursor-pointer"
              >
                <option value="">-- Select an Ingested Dataset --</option>
                {datasets.map((ds) => (
                  <option key={ds.id} value={ds.id}>
                    {ds.name} ({ds.recordCount} records · {ds.taskType})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Train / Validation / Test Split
              </label>
              <select
                value={splitPreset}
                onChange={(e) => handlePresetChange(e.target.value)}
                disabled={!activeDataset}
                className="w-full pb-1.5 text-sm text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent cursor-pointer"
              >
                <option value="90-5-5">90% - 5% - 5%</option>
                <option value="80-10-10">80% - 10% - 10%</option>
                <option value="70-15-15">70% - 15% - 15%</option>
                <option value="custom">Custom Split</option>
              </select>
            </div>

            <div className="md:col-span-5 grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Training ({trainPct}%)
                </label>
                <input
                  type="number"
                  min={10}
                  max={95}
                  value={trainPct}
                  onChange={(e) => {
                    setSplitPreset('custom');
                    setTrainPct(Number(e.target.value));
                  }}
                  className="w-full pb-1 text-sm tabular-nums text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent"
                />
                <span className="text-[11px] text-slate-400 tabular-nums">{trainCount} rows</span>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Validation ({valPct}%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={valPct}
                  onChange={(e) => {
                    setSplitPreset('custom');
                    setValPct(Number(e.target.value));
                  }}
                  className="w-full pb-1 text-sm tabular-nums text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent"
                />
                <span className="text-[11px] text-slate-400 tabular-nums">{valCount} rows</span>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Test ({testPct}%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={testPct}
                  onChange={(e) => {
                    setSplitPreset('custom');
                    setTestPct(Number(e.target.value));
                  }}
                  className="w-full pb-1 text-sm tabular-nums text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent"
                />
                <span className="text-[11px] text-slate-400 tabular-nums">{testCount} rows</span>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm font-semibold text-slate-700 tabular-nums">
              Total Records: <span className="text-slate-900">{totalCount}</span>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <div className="w-48">
                <label className="block text-[11px] font-medium text-slate-400 mb-0.5">
                  Load Dataset in Memory
                </label>
                <select
                  value={loadMode}
                  onChange={(e) => setLoadMode(e.target.value as 'batch' | 'memory')}
                  className="w-full pb-1 text-xs text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent"
                >
                  <option value="batch">One batch at a time</option>
                  <option value="memory">Full dataset in memory</option>
                </select>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={shuffle}
                  onChange={(e) => setShuffle(e.target.checked)}
                  className="w-4 h-4 accent-[#7C3AED] rounded cursor-pointer"
                />
                <span>Shuffle Data</span>
              </label>

              {activeDataset && (
                <button
                  type="button"
                  disabled={savingPreprocess}
                  onClick={() => handleSavePreprocessing(true)}
                  className="px-4 py-1.5 text-xs font-medium bg-[#139B8F] hover:bg-[#0F8278] text-white rounded transition-colors cursor-pointer disabled:opacity-50"
                >
                  {savingPreprocess ? 'Applying...' : 'Apply Split & Preprocess'}
                </button>
              )}
            </div>
          </div>

          {statusMessage && (
            <div className="mt-3 text-xs text-[#0F766E] bg-[#E6F4F1] px-3 py-1.5 rounded">
              {statusMessage}
            </div>
          )}
        </div>

        {/* Empty state when no dataset or zero ingested records */}
        {(!activeDataset || totalCount === 0) && (
          <div className="bg-white border border-slate-200 rounded shadow-xs p-8 max-w-5xl mx-auto text-center">
            <Database className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-800">
              {!activeDataset
                ? 'No Dataset Selected for This Project'
                : `Dataset "${activeDataset.name}" Has 0 Ingested Records`}
            </h3>
            <p className="text-xs text-slate-500 max-w-lg mx-auto mt-1.5 leading-relaxed">
              Datasets are populated strictly through the authenticated External Data Ingest API (
              <code className="font-mono text-slate-700">POST /api/v1/ingest/records</code>). Create an
              API key and stream images from your external pipeline or run the CLI simulator script.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={onNavigateApiKeys}
                className="px-4 py-2 text-xs font-medium bg-[#139B8F] hover:bg-[#0F8278] text-white rounded cursor-pointer"
              >
                Manage Ingest API Keys & Simulator
              </button>
              <a
                href="/api-docs"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50 rounded"
              >
                Open Swagger Ingest Docs
              </a>
            </div>
          </div>
        )}

        {/* Columns & Records Table Card matching Screenshot 8 */}
        {activeDataset && totalCount > 0 && (
          <div className="bg-white border border-slate-200 rounded shadow-xs p-5 max-w-5xl mx-auto overflow-x-auto">
            <div className="min-w-[600px]">
              {/* Header configuration rows */}
              <div className="grid grid-cols-12 gap-4 items-center py-2 border-b border-slate-100">
                <div className="col-span-3 text-right text-xs font-semibold text-slate-600 pr-2">
                  Columns:
                </div>
                <div className="col-span-3 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setSelectedColumn('label')}
                    className={`px-4 py-1.5 text-xs font-medium rounded border shadow-xs transition-colors cursor-pointer ${
                      selectedColumn === 'label'
                        ? 'border-[#139B8F] bg-[#E6F4F1] text-[#0F766E]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Class Label
                  </button>
                </div>
                <div className="col-span-4 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setSelectedColumn('image')}
                    className={`px-4 py-1.5 text-xs font-medium rounded border shadow-xs transition-colors cursor-pointer ${
                      selectedColumn === 'image'
                        ? 'border-[#139B8F] bg-[#E6F4F1] text-[#0F766E]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Image ({resizeW}×{resizeH}×{channels})
                  </button>
                </div>
                <div className="col-span-2 text-center text-xs font-semibold text-slate-500">
                  Split / Annotate
                </div>
              </div>

              <div className="grid grid-cols-12 gap-4 items-center py-2 border-b border-slate-100">
                <div className="col-span-3 text-right text-xs font-semibold text-slate-600 pr-2">
                  Data Type:
                </div>
                <div className="col-span-3 flex justify-center">
                  <span className="text-xs text-slate-700 border-b border-slate-300 pb-0.5 px-2">
                    Categorical - {Math.max(1, activeDataset.classes.length)}
                  </span>
                </div>
                <div className="col-span-4 flex justify-center">
                  <span className="text-xs text-slate-700 border-b border-slate-300 pb-0.5 px-2">
                    Image ({channels === 1 ? 'Grayscale' : 'RGB'})
                  </span>
                </div>
                <div className="col-span-2 text-center text-[11px] text-slate-400">
                  {activeDataset.taskType}
                </div>
              </div>

              <div className="grid grid-cols-12 gap-4 items-center py-2 border-b border-slate-200">
                <div className="col-span-3 text-right text-xs font-semibold text-slate-600 pr-2">
                  Input or Output:
                </div>
                <div className="col-span-3 flex justify-center">
                  <span className="px-2.5 py-1 text-xs border border-slate-300 rounded bg-slate-50 text-slate-700">
                    OutputPort0
                  </span>
                </div>
                <div className="col-span-4 flex justify-center">
                  <span className="px-2.5 py-1 text-xs border border-slate-300 rounded bg-slate-50 text-slate-700">
                    InputPort0
                  </span>
                </div>
                <div className="col-span-2" />
              </div>

              {/* Sample Data Rows */}
              {loadingRecords ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Loading records from PostgreSQL...
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {records.slice(0, 25).map((rec) => (
                    <div
                      key={rec.id}
                      className="grid grid-cols-12 gap-4 items-center py-2 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="col-span-3 flex justify-end pr-2">
                        <div className="relative w-10 h-10 bg-slate-900 rounded border border-slate-200 overflow-hidden shrink-0">
                          {rec.imageData ? (
                            <img
                              src={rec.imageData}
                              alt={rec.filename}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <ImageIcon className="w-5 h-5 text-slate-500 m-auto" />
                          )}
                          {rec.annotations?.map((b) => (
                            <div
                              key={b.id}
                              style={{
                                left: `${b.bbox[0] * 100}%`,
                                top: `${b.bbox[1] * 100}%`,
                                width: `${b.bbox[2] * 100}%`,
                                height: `${b.bbox[3] * 100}%`,
                              }}
                              className="absolute border border-emerald-400 pointer-events-none"
                            />
                          ))}
                        </div>
                      </div>
                      <div className="col-span-3 text-center text-xs font-medium text-slate-800">
                        {rec.label}
                        {rec.annotations && rec.annotations.length > 0 && (
                          <span className="text-[11px] text-slate-400 ml-1.5">
                            ({rec.annotations.length} box)
                          </span>
                        )}
                      </div>
                      <div className="col-span-4 text-center text-xs font-mono text-slate-600 truncate">
                        {rec.filename}
                      </div>
                      <div className="col-span-2 flex items-center justify-center gap-2">
                        <span className="text-[11px] text-slate-500 uppercase">{rec.split}</span>
                        <button
                          type="button"
                          onClick={() => openAnnotator(rec)}
                          title="Edit label or draw bounding boxes"
                          className="p-1 text-slate-500 hover:text-[#139B8F] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Right Preprocessing Inspector Panel matching Screenshot 8 */}
      <aside className="hidden lg:flex w-72 border-l border-slate-200 bg-white flex-col p-5 overflow-y-auto shrink-0">
        {!selectedColumn ? (
          <div className="text-xs text-slate-500 leading-relaxed">
            Click on column buttons to configure column specific preprocessing options
          </div>
        ) : selectedColumn === 'image' ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 pb-2 border-b border-slate-100">
              <SlidersHorizontal className="w-4 h-4 text-[#139B8F]" />
              Image Preprocessing & Augmentation
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Resize Width</label>
                <input
                  type="number"
                  min={8}
                  max={256}
                  value={resizeW}
                  onChange={(e) => setResizeW(Number(e.target.value))}
                  className="w-full pb-1 text-sm border-b border-slate-300 focus:border-[#139B8F] focus:outline-none tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Resize Height</label>
                <input
                  type="number"
                  min={8}
                  max={256}
                  value={resizeH}
                  onChange={(e) => setResizeH(Number(e.target.value))}
                  className="w-full pb-1 text-sm border-b border-slate-300 focus:border-[#139B8F] focus:outline-none tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Color Channels</label>
              <select
                value={channels}
                onChange={(e) => setChannels(Number(e.target.value))}
                className="w-full pb-1 text-sm border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent"
              >
                <option value={1}>1 (Grayscale)</option>
                <option value={3}>3 (RGB)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Normalization</label>
              <select
                value={normalizeMode}
                onChange={(e) => setNormalizeMode(e.target.value as any)}
                className="w-full pb-1 text-sm border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent"
              >
                <option value="zero_one">Scale [0.0, 1.0]</option>
                <option value="zscore">Standardize [-1.0, 1.0]</option>
                <option value="imagenet">ImageNet Mean/Std</option>
              </select>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-2.5">
              <div className="text-[11px] font-semibold text-slate-600">Augmentations (Train Split)</div>
              <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
                <span>Horizontal Flip</span>
                <input
                  type="checkbox"
                  checked={hFlip}
                  onChange={(e) => setHFlip(e.target.checked)}
                  className="accent-[#139B8F]"
                />
              </label>
              <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
                <span>Vertical Flip</span>
                <input
                  type="checkbox"
                  checked={vFlip}
                  onChange={(e) => setVFlip(e.target.checked)}
                  className="accent-[#139B8F]"
                />
              </label>
              <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
                <span>Random Cutout</span>
                <input
                  type="checkbox"
                  checked={cutout}
                  onChange={(e) => setCutout(e.target.checked)}
                  className="accent-[#139B8F]"
                />
              </label>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Brightness Jitter ({brightnessJitter})
                </label>
                <input
                  type="range"
                  min={0}
                  max={0.4}
                  step={0.05}
                  value={brightnessJitter}
                  onChange={(e) => setBrightnessJitter(Number(e.target.value))}
                  className="w-full accent-[#139B8F]"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleSavePreprocessing(false)}
              className="w-full py-2 text-xs font-medium bg-[#139B8F] hover:bg-[#0F8278] text-white rounded cursor-pointer"
            >
              Save Image Preprocessing
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="text-xs font-semibold text-slate-800 pb-2 border-b border-slate-100">
              Class Label Encoding
            </div>
            <p className="text-xs text-slate-500">
              Detected {activeDataset?.classes.length || 0} unique target classes mapped to zero-indexed integer logits for CrossEntropyLoss.
            </p>
            <div className="space-y-1 text-xs font-mono text-slate-700">
              {activeDataset?.classes.map((cls, idx) => (
                <div key={cls} className="flex justify-between py-1 border-b border-slate-100">
                  <span>{cls}</span>
                  <span className="text-slate-400">idx: {idx}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </aside>

      {/* Bounding Box & Label Annotation Modal */}
      {annotatingRecord && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-md shadow-xl border border-slate-200 w-full max-w-lg p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Annotate Vision Record</h3>
                <p className="text-xs text-slate-500 font-mono">{annotatingRecord.filename}</p>
              </div>
              <button
                type="button"
                onClick={() => setAnnotatingRecord(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
              {/* Interactive Drawing Canvas */}
              <div
                ref={canvasBoxRef}
                onMouseDown={(e) => {
                  const pt = getRelativeCoords(e);
                  setDrawingStart(pt);
                  setDrawingCurr(pt);
                }}
                onMouseMove={(e) => {
                  if (drawingStart) setDrawingCurr(getRelativeCoords(e));
                }}
                onMouseUp={() => {
                  if (drawingStart && drawingCurr) {
                    const x = Math.min(drawingStart.x, drawingCurr.x);
                    const y = Math.min(drawingStart.y, drawingCurr.y);
                    const w = Math.abs(drawingCurr.x - drawingStart.x);
                    const h = Math.abs(drawingCurr.y - drawingStart.y);
                    if (w > 0.04 && h > 0.04) {
                      setDraftBoxes((prev) => [
                        ...prev,
                        {
                          id: `box_${Date.now()}`,
                          label: draftLabel || 'object',
                          bbox: [
                            Number(x.toFixed(3)),
                            Number(y.toFixed(3)),
                            Number(w.toFixed(3)),
                            Number(h.toFixed(3)),
                          ],
                        },
                      ]);
                    }
                  }
                  setDrawingStart(null);
                  setDrawingCurr(null);
                }}
                className="relative w-56 h-56 bg-slate-900 rounded border border-slate-300 overflow-hidden select-none cursor-crosshair shrink-0 mx-auto"
              >
                <img
                  src={annotatingRecord.imageData}
                  alt={annotatingRecord.filename}
                  draggable={false}
                  className="w-full h-full object-contain pointer-events-none"
                />
                {draftBoxes.map((b) => (
                  <div
                    key={b.id}
                    style={{
                      left: `${b.bbox[0] * 100}%`,
                      top: `${b.bbox[1] * 100}%`,
                      width: `${b.bbox[2] * 100}%`,
                      height: `${b.bbox[3] * 100}%`,
                    }}
                    className="absolute border-2 border-[#14B8A6] bg-[#14B8A6]/15 pointer-events-none"
                  >
                    <span className="absolute -top-4 left-0 text-[10px] bg-[#139B8F] text-white px-1">
                      {b.label}
                    </span>
                  </div>
                ))}
                {drawingStart && drawingCurr && (
                  <div
                    style={{
                      left: `${Math.min(drawingStart.x, drawingCurr.x) * 100}%`,
                      top: `${Math.min(drawingStart.y, drawingCurr.y) * 100}%`,
                      width: `${Math.abs(drawingCurr.x - drawingStart.x) * 100}%`,
                      height: `${Math.abs(drawingCurr.y - drawingStart.y) * 100}%`,
                    }}
                    className="absolute border-2 border-dashed border-amber-400 bg-amber-400/15 pointer-events-none"
                  />
                )}
              </div>

              <div className="flex-1 space-y-3">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Class Label</label>
                  <input
                    type="text"
                    value={draftLabel}
                    onChange={(e) => setDraftLabel(e.target.value)}
                    className="w-full pb-1 text-sm border-b border-slate-300 focus:border-[#139B8F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Split Assignment</label>
                  <select
                    value={draftSplit}
                    onChange={(e) => setDraftSplit(e.target.value as any)}
                    className="w-full pb-1 text-sm border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent"
                  >
                    <option value="train">Train</option>
                    <option value="val">Validation</option>
                    <option value="test">Test</option>
                  </select>
                </div>

                <div>
                  <div className="text-[11px] text-slate-500 mb-1">
                    Bounding Boxes (Drag on image to draw)
                  </div>
                  <div className="max-h-24 overflow-y-auto space-y-1">
                    {draftBoxes.length === 0 ? (
                      <div className="text-[11px] text-slate-400">No boxes drawn yet.</div>
                    ) : (
                      draftBoxes.map((b) => (
                        <div
                          key={b.id}
                          className="flex items-center justify-between text-[11px] font-mono bg-slate-50 px-2 py-1 rounded"
                        >
                          <span>
                            {b.label} [{b.bbox.join(', ')}]
                          </span>
                          <button
                            type="button"
                            onClick={() => setDraftBoxes((p) => p.filter((x) => x.id !== b.id))}
                            className="text-red-500 hover:text-red-700 cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setAnnotatingRecord(null)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveAnnotation}
                className="px-4 py-1.5 text-xs font-medium bg-[#139B8F] hover:bg-[#0F8278] text-white rounded inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Save Annotations
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
