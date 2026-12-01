import React, { useState, useMemo } from 'react';
import { apiRequest, type ProjectItem, type TrainingRunItem } from '../lib/api';
import type { TrainingMetricPoint } from '../../server/db/schema';

interface TrainingTabProps {
  project: ProjectItem;
  runs: TrainingRunItem[];
  activeRunId: string | null;
  liveMetrics: {
    runId: string;
    etaSeconds: number;
    currentEpoch: number;
    totalEpochs: number;
    bestEpoch: number;
    elapsedSeconds: number;
    fold: number;
    kFolds: number;
    points: TrainingMetricPoint[];
  } | null;
  onRunStarted: (run: TrainingRunItem) => void;
  onSelectRun: (runId: string) => void;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function MetricLineChart({
  title,
  points,
  series,
  yDomainMax,
}: {
  title: string;
  points: TrainingMetricPoint[];
  series: Array<{ key: keyof TrainingMetricPoint; label: string; color: string; showDots?: boolean }>;
  yDomainMax?: number;
}) {
  const width = 540;
  const height = 220;
  const padL = 36;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const allVals = points.flatMap((p) => series.map((s) => Number(p[s.key] ?? 0)));
  const maxVal = yDomainMax ?? Math.max(1, ...allVals, 0.1);
  const minVal = 0;

  const xMax = Math.max(1, points.length - 1);

  const toX = (idx: number) => padL + (idx / xMax) * plotW;
  const toY = (val: number) =>
    padT + plotH - ((Math.min(maxVal, Math.max(minVal, val)) - minVal) / (maxVal - minVal || 1)) * plotH;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Number((minVal + t * (maxVal - minVal)).toFixed(2)));

  return (
    <div className="flex flex-col items-center">
      <div className="text-sm font-medium text-slate-800 mb-2">{title}</div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-w-[560px] h-auto overflow-visible">
        {/* Horizontal Gridlines */}
        {yTicks.map((tick) => {
          const y = toY(tick);
          return (
            <g key={tick}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#E2E8F0" strokeWidth={1} />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400 text-[10px] tabular-nums"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Vertical Gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const x = padL + t * plotW;
          const stepIdx = Math.round(t * (points[points.length - 1]?.step ?? 0));
          return (
            <g key={t}>
              <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="#F1F5F9" strokeWidth={1} />
              <text
                x={x}
                y={padT + plotH + 15}
                textAnchor="middle"
                className="fill-slate-400 text-[10px] tabular-nums"
              >
                {stepIdx}
              </text>
            </g>
          );
        })}

        {/* Axes */}
        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#CBD5E1" strokeWidth={1} />
        <line x1={padL} y1={padT + plotH} x2={width - padR} y2={padT + plotH} stroke="#CBD5E1" strokeWidth={1} />

        {/* Data Series */}
        {points.length > 0 &&
          series.map((s) => {
            const pathD = points
              .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(idx).toFixed(1)} ${toY(Number(p[s.key] ?? 0)).toFixed(1)}`)
              .join(' ');
            return (
              <g key={String(s.key)}>
                <path d={pathD} fill="none" stroke={s.color} strokeWidth={1.6} />
                {s.showDots &&
                  points.map((p, idx) => (
                    <circle
                      key={idx}
                      cx={toX(idx)}
                      cy={toY(Number(p[s.key] ?? 0))}
                      r={2.4}
                      fill={s.color}
                    />
                  ))}
              </g>
            );
          })}
      </svg>

      {/* Legend matching Screenshot 4 */}
      <div className="flex items-center justify-center gap-5 mt-1 text-[11px] text-slate-600">
        {series.map((s) => (
          <div key={String(s.key)} className="flex items-center gap-1.5">
            <span className="inline-block w-4 h-0.5" style={{ backgroundColor: s.color }} />
            <span>{s.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function MiniBlueBarCard({
  headline,
  subtitle,
  values,
  maxVal,
}: {
  headline: string;
  subtitle: string;
  values: number[];
  maxVal?: number;
}) {
  const bars = values.slice(-36);
  const top = maxVal || Math.max(1, ...bars);

  return (
    <div className="bg-white border border-slate-200 border-l-[3px] border-l-[#3B82F6] shadow-xs flex flex-col justify-between min-h-[96px]">
      <div className="px-3.5 pt-3 pb-2">
        <div className="text-[14px] font-medium text-slate-800 tabular-nums truncate">{headline}</div>
        <div className="text-[11px] text-slate-400 mt-0.5 truncate">{subtitle}</div>
      </div>
      <div className="px-2 pb-1 h-7 flex items-end gap-[2px]">
        {bars.map((v, i) => {
          const pct = Math.max(8, Math.min(100, (v / top) * 100));
          return (
            <div
              key={i}
              style={{ height: `${pct}%` }}
              className="flex-1 bg-[#2563EB] min-w-[2px] rounded-t-[1px]"
            />
          );
        })}
      </div>
    </div>
  );
}

export function TrainingTab({
  project,
  runs,
  activeRunId,
  liveMetrics,
  onRunStarted,
  onSelectRun,
}: TrainingTabProps) {
  const [runName, setRunName] = useState(`Run${runs.length + 1}`);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedRun = useMemo(
    () => runs.find((r) => r.id === activeRunId) || runs[0] || null,
    [runs, activeRunId]
  );

  const isRunning = selectedRun?.status === 'running' || selectedRun?.status === 'queued';

  const displayPoints: TrainingMetricPoint[] = useMemo(() => {
    if (liveMetrics && selectedRun && liveMetrics.runId === selectedRun.id && liveMetrics.points.length > 0) {
      return liveMetrics.points;
    }
    return selectedRun?.metricsHistory || [];
  }, [liveMetrics, selectedRun]);

  const latest = displayPoints[displayPoints.length - 1];
  const currentEpoch =
    liveMetrics && selectedRun && liveMetrics.runId === selectedRun.id
      ? liveMetrics.currentEpoch
      : selectedRun?.currentEpoch || 0;
  const totalEpochs = selectedRun?.totalEpochs || project.hyperparams.epochs;
  const bestEpoch =
    liveMetrics && selectedRun && liveMetrics.runId === selectedRun.id
      ? liveMetrics.bestEpoch
      : selectedRun?.bestEpoch || 0;
  const elapsedSeconds =
    liveMetrics && selectedRun && liveMetrics.runId === selectedRun.id
      ? liveMetrics.elapsedSeconds
      : selectedRun?.elapsedSeconds || 0;
  const etaSeconds =
    liveMetrics && selectedRun && liveMetrics.runId === selectedRun.id && isRunning
      ? liveMetrics.etaSeconds
      : 0;

  const progressPct = totalEpochs > 0 ? Math.min(100, Math.round((currentEpoch / totalEpochs) * 100)) : 0;

  async function handleStart() {
    setError(null);
    setStarting(true);
    try {
      const res = await apiRequest<{ run: TrainingRunItem }>(`/api/projects/${project.id}/train`, {
        method: 'POST',
        body: JSON.stringify({ runName: runName.trim() || `Run${runs.length + 1}` }),
      });
      onRunStarted(res.run);
      setRunName(`Run${runs.length + 2}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setStarting(false);
    }
  }

  async function handleStop() {
    if (!selectedRun) return;
    await apiRequest(`/api/training-runs/${selectedRun.id}/stop`, { method: 'POST' });
  }

  return (
    <div className="flex-1 flex flex-col overflow-y-auto bg-white">
      {/* Thin Progress Line directly under tab header matching Screenshot 4 */}
      <div className="h-[3px] w-full bg-slate-100 shrink-0">
        <div
          style={{ width: `${isRunning ? Math.max(6, progressPct) : selectedRun ? 100 : 0}%` }}
          className={`h-full transition-all duration-300 ${
            selectedRun?.status === 'failed'
              ? 'bg-red-500'
              : isRunning
                ? 'bg-[#EF4444]'
                : 'bg-[#139B8F]'
          }`}
        />
      </div>

      <div className="p-4 sm:p-6 max-w-6xl w-full mx-auto space-y-5">
        {/* Top Controls Row matching Screenshot 4 */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="text-xs font-medium text-slate-600 tabular-nums">
              ETA {formatDuration(etaSeconds)}
            </span>

            {runs.length > 0 && (
              <select
                value={selectedRun?.id || ''}
                onChange={(e) => onSelectRun(e.target.value)}
                className="text-xs border-b border-slate-300 pb-0.5 text-slate-700 focus:border-[#139B8F] focus:outline-none bg-transparent cursor-pointer"
              >
                {runs.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.runName} ({r.status} · {r.strategy})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-[10px] text-slate-400">Run Name</label>
              <input
                type="text"
                value={runName}
                onChange={(e) => setRunName(e.target.value)}
                className="w-36 pb-1 text-xs text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={starting || isRunning}
              onClick={handleStart}
              className="px-4 py-1.5 text-xs font-medium bg-slate-200 hover:bg-[#139B8F] hover:text-white text-slate-700 rounded shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {starting ? 'Starting...' : 'Start Training'}
            </button>

            <button
              type="button"
              disabled={!isRunning}
              onClick={handleStop}
              className="px-4 py-1.5 text-xs font-medium bg-white border border-slate-300 hover:bg-red-50 hover:text-red-700 text-slate-700 rounded shadow-xs transition-colors cursor-pointer disabled:opacity-45"
            >
              Stop Training
            </button>
          </div>
        </div>

        {error && (
          <div className="px-3.5 py-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded">
            {error}
          </div>
        )}

        {/* Dual Loss & Accuracy Charts matching Screenshot 4 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 py-2">
          <MetricLineChart
            title="Loss"
            points={displayPoints}
            series={[
              { key: 'loss', label: 'Loss', color: '#3B82F6' },
              { key: 'valLoss', label: 'ValLoss', color: '#F97316', showDots: true },
              { key: 'avgLoss', label: 'AvgLoss', color: '#16A34A' },
            ]}
          />
          <MetricLineChart
            title={project.taskType === 'object_detection' ? 'Accuracy / mAP' : 'Accuracy'}
            points={displayPoints}
            yDomainMax={1}
            series={[
              { key: 'accuracy', label: 'Accuracy', color: '#3B82F6' },
              { key: 'valAccuracy', label: 'ValAccuracy', color: '#F97316', showDots: true },
              { key: 'avgAccuracy', label: 'AvgAccuracy', color: '#16A34A' },
            ]}
          />
        </div>

        {/* 2x4 Telemetry Bar-Histogram Cards matching Screenshot 4 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <MiniBlueBarCard
            headline={`${latest?.samplesPerSec ?? 0} Samples / Second`}
            subtitle="Processing Speed"
            values={displayPoints.map((p) => p.samplesPerSec)}
          />
          <MiniBlueBarCard
            headline={`${latest?.secPerEpoch ?? 0} Seconds / Epoch`}
            subtitle="Epoch Speed"
            values={displayPoints.map((p) => p.secPerEpoch)}
          />
          <div className="bg-white border border-slate-200 border-l-[3px] border-l-[#3B82F6] shadow-xs px-3.5 py-3 flex flex-col justify-center gap-1.5 min-h-[96px]">
            <div className="flex items-center justify-between text-xs text-slate-700 tabular-nums">
              <span>
                Epoch : <strong>{currentEpoch}/{totalEpochs}</strong>
              </span>
              <span>
                Best : <strong>{bestEpoch}</strong>
              </span>
            </div>
            <div className="text-xs text-slate-700 tabular-nums">
              Elapsed Time : <strong>{formatDuration(elapsedSeconds)}</strong>
            </div>
          </div>

          <div className="bg-white border border-slate-200 border-l-[3px] border-l-[#3B82F6] shadow-xs px-3.5 py-3 flex flex-col justify-center gap-1.5 min-h-[96px]">
            <div className="text-xs text-slate-700 tabular-nums truncate">
              Loss : {latest ? `${latest.loss} / ${latest.valLoss}` : '-- / --'}{' '}
              <span className="text-slate-400">(train/val)</span>
            </div>
            <div className="text-xs text-slate-700 tabular-nums truncate">
              Accuracy : {latest ? `${latest.accuracy} / ${latest.valAccuracy}` : '-- / --'}{' '}
              <span className="text-slate-400">(train/val)</span>
            </div>
          </div>

          <MiniBlueBarCard
            headline={`${latest?.cpuLoad ?? 0} %`}
            subtitle="Worker CPU Utilization"
            values={displayPoints.map((p) => p.cpuLoad)}
            maxVal={100}
          />
          <MiniBlueBarCard
            headline={`${latest?.freeMemGb ?? 0} GB`}
            subtitle="System Free Memory"
            values={displayPoints.map((p) => p.freeMemGb)}
          />
          <MiniBlueBarCard
            headline={`${latest?.tensorOps ?? 0} Ops`}
            subtitle="js-pytorch Autograd Tensor Ops"
            values={displayPoints.map((p) => p.tensorOps)}
          />
          <MiniBlueBarCard
            headline={
              liveMetrics && selectedRun && liveMetrics.runId === selectedRun.id
                ? `Fold ${liveMetrics.fold}/${liveMetrics.kFolds} · Best ${(selectedRun.bestValAccuracy * 100).toFixed(1)}%`
                : `${selectedRun ? `${(selectedRun.bestValAccuracy * 100).toFixed(1)}%` : '0.0%'} Best Val`
            }
            subtitle={`Strategy: ${selectedRun?.strategy || project.hyperparams.strategy}`}
            values={displayPoints.map((p) => p.valAccuracy * 100)}
            maxVal={100}
          />
        </div>
      </div>
    </div>
  );
}
