import React, { useState, useMemo } from 'react';
import { Download, BarChart3, CheckCircle2 } from 'lucide-react';
import type { ProjectItem, TrainingRunItem } from '../lib/api';

interface ResultsTabProps {
  project: ProjectItem;
  runs: TrainingRunItem[];
}

export function ResultsTab({ project, runs }: ResultsTabProps) {
  const completedRuns = useMemo(
    () => runs.filter((r) => r.status === 'completed' || r.status === 'stopped'),
    [runs]
  );

  const [primaryRunId, setPrimaryRunId] = useState<string>(completedRuns[0]?.id || '');
  const [compareIds, setCompareIds] = useState<string[]>(() =>
    completedRuns.slice(0, 3).map((r) => r.id)
  );

  const activeRun =
    completedRuns.find((r) => r.id === primaryRunId) || completedRuns[0] || null;

  function toggleCompare(id: string) {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev.slice(-3), id]
    );
  }

  function exportReportMarkdown() {
    if (!activeRun || !activeRun.cvReport) return;
    const r = activeRun.cvReport;
    const lines = [
      `# Deep Learning Lab — Training & Cross-Validation Report`,
      `**Project:** ${project.name}`,
      `**Run:** ${activeRun.runName} (${activeRun.strategy})`,
      `**Best Epoch:** ${activeRun.bestEpoch}/${activeRun.totalEpochs}`,
      `**Mean Val Accuracy:** ${(r.meanAcc * 100).toFixed(2)}% ± ${(r.stdAcc * 100).toFixed(2)}%`,
      `**Mean Val Loss:** ${r.meanLoss}`,
      '',
      '## Fold Summary',
      '| Fold | Train Acc | Val Acc | Val Loss | Precision | Recall | F1 |',
      '|------|-----------|---------|----------|-----------|--------|----|',
      ...r.folds.map(
        (f) =>
          `| ${f.fold} | ${(f.trainAcc * 100).toFixed(1)}% | ${(f.valAcc * 100).toFixed(1)}% | ${f.valLoss} | ${f.precision} | ${f.recall} | ${f.f1} |`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeRun.runName}_report.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (completedRuns.length === 0) {
    return (
      <div className="flex-1 bg-[#FAFAFA] flex items-center justify-center p-8">
        <div className="bg-white border border-slate-200 rounded p-8 max-w-md text-center">
          <BarChart3 className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-800">No Training Results Yet</h3>
          <p className="text-xs text-slate-500 mt-1.5">
            Run a js-pytorch training job in the Training tab to generate cross-validation fold metrics, confusion matrices, and run-to-run comparisons.
          </p>
        </div>
      </div>
    );
  }

  const compareColors = ['#139B8F', '#3B82F6', '#F97316', '#8B5CF6'];
  const selectedCompareRuns = completedRuns.filter((r) => compareIds.includes(r.id));
  const report = activeRun?.cvReport;

  return (
    <div className="flex-1 overflow-y-auto bg-[#FAFAFA] p-4 sm:p-6 space-y-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Run Selector & Export Header */}
        <div className="bg-white border border-slate-200 rounded shadow-xs p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <label className="block text-[11px] text-slate-400 mb-0.5">Inspect Run Report</label>
              <select
                value={activeRun?.id || ''}
                onChange={(e) => setPrimaryRunId(e.target.value)}
                className="pb-1 text-sm font-medium text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent cursor-pointer"
              >
                {completedRuns.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.runName} · {(r.bestValAccuracy * 100).toFixed(1)}% Acc ({r.strategy})
                  </option>
                ))}
              </select>
            </div>

            {report && (
              <div className="flex items-center gap-6 text-xs text-slate-600 pl-4 border-l border-slate-200 tabular-nums">
                <div>
                  <span className="text-slate-400 block text-[10px]">Mean CV Accuracy</span>
                  <strong className="text-sm text-slate-900">
                    {(report.meanAcc * 100).toFixed(2)}% ± {(report.stdAcc * 100).toFixed(2)}%
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Best Val Loss</span>
                  <strong className="text-sm text-slate-900">{activeRun?.bestValLoss}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Elapsed</span>
                  <strong className="text-sm text-slate-900">{activeRun?.elapsedSeconds}s</strong>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={exportReportMarkdown}
            className="px-3.5 py-2 text-xs font-medium border border-slate-300 hover:bg-slate-50 text-slate-700 rounded inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Report (.md)
          </button>
        </div>

        {/* Cross-Validation Folds & Confusion Matrix */}
        {report && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded shadow-xs p-5 overflow-x-auto">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Cross-Validation Fold Metrics ({report.folds.length} Fold{report.folds.length > 1 ? 's' : ''})
              </h3>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-medium">Fold</th>
                    <th className="py-2 px-2 font-medium text-right">Train Acc</th>
                    <th className="py-2 px-2 font-medium text-right">Val Acc</th>
                    <th className="py-2 px-2 font-medium text-right">Val Loss</th>
                    <th className="py-2 px-2 font-medium text-right">Precision</th>
                    <th className="py-2 px-2 font-medium text-right">Recall</th>
                    <th className="py-2 pl-2 font-medium text-right">F1</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {report.folds.map((f) => (
                    <tr key={f.fold} className="hover:bg-slate-50">
                      <td className="py-2 pr-3 font-medium text-slate-800">Fold {f.fold}</td>
                      <td className="py-2 px-2 text-right">{(f.trainAcc * 100).toFixed(1)}%</td>
                      <td className="py-2 px-2 text-right font-semibold text-[#139B8F]">
                        {(f.valAcc * 100).toFixed(1)}%
                      </td>
                      <td className="py-2 px-2 text-right">{f.valLoss}</td>
                      <td className="py-2 px-2 text-right">{f.precision}</td>
                      <td className="py-2 px-2 text-right">{f.recall}</td>
                      <td className="py-2 pl-2 text-right">{f.f1}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <h4 className="text-xs font-semibold text-slate-800 mt-5 mb-2">
                Per-Class Evaluation
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {report.perClassMetrics.map((m) => (
                  <div key={m.label} className="border border-slate-200 rounded px-2.5 py-2 text-[11px]">
                    <div className="font-semibold text-slate-800 truncate">{m.label}</div>
                    <div className="text-slate-500 tabular-nums mt-0.5">
                      F1: {m.f1} · Sup: {m.support}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Confusion Matrix */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded shadow-xs p-5 overflow-x-auto">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Confusion Matrix</h3>
              <div className="inline-block min-w-full">
                <table className="text-[11px] tabular-nums border-collapse mx-auto">
                  <thead>
                    <tr>
                      <th className="p-1 text-slate-400 font-normal">True\Pred</th>
                      {report.classLabels.map((lbl) => (
                        <th key={lbl} className="p-1.5 font-medium text-slate-600 max-w-[48px] truncate">
                          {lbl}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {report.confusionMatrix.map((row, rIdx) => {
                      const rowMax = Math.max(1, ...row);
                      return (
                        <tr key={rIdx}>
                          <td className="p-1.5 font-medium text-slate-600 text-right">
                            {report.classLabels[rIdx]}
                          </td>
                          {row.map((val, cIdx) => {
                            const alpha = Math.min(0.85, val / rowMax);
                            return (
                              <td
                                key={cIdx}
                                style={{
                                  backgroundColor:
                                    rIdx === cIdx
                                      ? `rgba(19, 155, 143, ${Math.max(0.08, alpha)})`
                                      : val > 0
                                        ? `rgba(239, 68, 68, ${Math.max(0.1, alpha * 0.6)})`
                                        : '#F8FAFC',
                                }}
                                className={`w-9 h-9 text-center border border-slate-200 font-medium ${
                                  rIdx === cIdx && alpha > 0.5 ? 'text-white' : 'text-slate-800'
                                }`}
                              >
                                {val}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Run-to-Run Comparison */}
        <div className="bg-white border border-slate-200 rounded shadow-xs p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Compare Training Runs Performance
              </h3>
              <p className="text-xs text-slate-500">
                Toggle runs to compare convergence curves, strategies, and final validation accuracy.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {completedRuns.map((r, idx) => {
                const checked = compareIds.includes(r.id);
                const color = compareColors[idx % compareColors.length];
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => toggleCompare(r.id)}
                    className={`px-3 py-1 text-xs rounded border flex items-center gap-1.5 cursor-pointer transition-colors ${
                      checked
                        ? 'border-slate-800 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                    {r.runName}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Comparison Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Run Name</th>
                  <th className="py-2 px-3 font-medium">Strategy</th>
                  <th className="py-2 px-3 font-medium">Optimizer / LR</th>
                  <th className="py-2 px-3 font-medium text-right">Epochs</th>
                  <th className="py-2 px-3 font-medium text-right">Best Val Acc</th>
                  <th className="py-2 px-3 font-medium text-right">Best Val Loss</th>
                  <th className="py-2 pl-3 font-medium text-right">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {selectedCompareRuns.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-semibold text-slate-800">{r.runName}</td>
                    <td className="py-2.5 px-3 text-slate-600">{r.strategy}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">
                      {r.hyperparamsSnapshot.optimizer} / {r.hyperparamsSnapshot.learningRate}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {r.currentEpoch}/{r.totalEpochs}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-[#139B8F]">
                      {(r.bestValAccuracy * 100).toFixed(2)}%
                    </td>
                    <td className="py-2.5 px-3 text-right">{r.bestValLoss}</td>
                    <td className="py-2.5 pl-3 text-right">{r.elapsedSeconds}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Sample Validation Predictions Gallery */}
        {report && report.samplePredictions.length > 0 && (
          <div className="bg-white border border-slate-200 rounded shadow-xs p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Validation Predictions Snapshot
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {report.samplePredictions.map((sp) => {
                const match = sp.trueLabel === sp.predLabel;
                return (
                  <div
                    key={sp.recordId}
                    className="border border-slate-200 rounded p-2 flex flex-col items-center text-center"
                  >
                    <div className="relative w-16 h-16 bg-slate-900 rounded overflow-hidden mb-1.5">
                      <img
                        src={sp.imageData}
                        alt={sp.filename}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="text-[11px] font-medium text-slate-800 flex items-center gap-1">
                      {match && <CheckCircle2 className="w-3 h-3 text-emerald-600" />}
                      Pred: {sp.predLabel}
                    </div>
                    <div className="text-[10px] text-slate-400 tabular-nums">
                      True: {sp.trueLabel} · {(sp.confidence * 100).toFixed(0)}%
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
