import React, { useState, useEffect } from 'react';
import { Check } from 'lucide-react';
import type { HyperParametersConfig } from '../../shared/graphTypes';
import type { ProjectItem } from '../lib/api';

interface HyperParametersTabProps {
  project: ProjectItem;
  onSaveHyperparams: (hp: HyperParametersConfig) => Promise<void>;
}

export function HyperParametersTab({ project, onSaveHyperparams }: HyperParametersTabProps) {
  const [hp, setHp] = useState<HyperParametersConfig>(project.hyperparams);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    setHp(project.hyperparams);
  }, [project.id]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);
    try {
      await onSaveHyperparams(hp);
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 3000);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex-1 overflow-y-auto bg-[#FAFAFA] p-4 sm:p-8">
      <form
        onSubmit={handleSave}
        className="max-w-4xl mx-auto bg-white border border-slate-200 rounded shadow-xs p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Training Strategy & HyperParameters
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure js-pytorch optimizer, loss function, cross-validation strategy, and learning schedule.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-xs font-medium bg-[#139B8F] hover:bg-[#0F8278] text-white rounded transition-colors cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save HyperParameters'}
          </button>
        </div>

        {savedBanner && (
          <div className="flex items-center gap-2 text-xs text-[#0F766E] bg-[#E6F4F1] px-3 py-2 rounded">
            <Check className="w-4 h-4" />
            Hyperparameters saved to PostgreSQL.
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-6">
          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Training Strategy
            </label>
            <select
              value={hp.strategy}
              onChange={(e) => setHp({ ...hp, strategy: e.target.value as any })}
              className="w-full pb-1.5 text-sm text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent cursor-pointer"
            >
              <option value="standard">Standard Supervised Training</option>
              <option value="transfer_freeze_backbone">
                Transfer Learning (Freeze Backbone Layers)
              </option>
              <option value="cosine_annealing">Cosine Annealing LR Schedule</option>
              <option value="k_fold_cv">K-Fold Cross Validation</option>
              <option value="early_stopping">Early Stopping + Best Checkpoint</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">Optimizer</label>
            <select
              value={hp.optimizer}
              onChange={(e) => setHp({ ...hp, optimizer: e.target.value as any })}
              className="w-full pb-1.5 text-sm text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent cursor-pointer"
            >
              <option value="adam">Adam (js-pytorch torch.optim.Adam)</option>
              <option value="adamw">AdamW (Decoupled Weight Decay)</option>
              <option value="sgd">SGD with Momentum</option>
              <option value="rmsprop">RMSprop</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Loss Function
            </label>
            <select
              value={hp.lossFunction}
              onChange={(e) => setHp({ ...hp, lossFunction: e.target.value as any })}
              className="w-full pb-1.5 text-sm text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent cursor-pointer"
            >
              <option value="cross_entropy">CrossEntropyLoss (Multi-Class)</option>
              <option value="bce_with_logits">BCEWithLogitsLoss (Multi-Label)</option>
              <option value="focal_loss">FocalLoss (Imbalanced Classes)</option>
              <option value="detection_ciou">CIoU + BCE (Object Detection)</option>
              <option value="mse">MSELoss (Regression)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Validation Metric
            </label>
            <select
              value={hp.validationMetric}
              onChange={(e) => setHp({ ...hp, validationMetric: e.target.value as any })}
              className="w-full pb-1.5 text-sm text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent cursor-pointer"
            >
              <option value="accuracy">Classification Accuracy</option>
              <option value="f1">Macro F1-Score</option>
              <option value="map50">mAP@0.50 (Object Detection)</option>
              <option value="loss">Validation Loss</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Learning Rate
            </label>
            <input
              type="number"
              step="0.0005"
              min="0.00005"
              max="0.5"
              value={hp.learningRate}
              onChange={(e) => setHp({ ...hp, learningRate: Number(e.target.value) })}
              className="w-full pb-1.5 text-sm tabular-nums text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Weight Decay (L2 Regularization)
            </label>
            <input
              type="number"
              step="0.0001"
              min="0"
              max="0.1"
              value={hp.weightDecay}
              onChange={(e) => setHp({ ...hp, weightDecay: Number(e.target.value) })}
              className="w-full pb-1.5 text-sm tabular-nums text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Batch Size
            </label>
            <input
              type="number"
              min={2}
              max={128}
              value={hp.batchSize}
              onChange={(e) => setHp({ ...hp, batchSize: Number(e.target.value) })}
              className="w-full pb-1.5 text-sm tabular-nums text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Number of Epochs
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={hp.epochs}
              onChange={(e) => setHp({ ...hp, epochs: Number(e.target.value) })}
              className="w-full pb-1.5 text-sm tabular-nums text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none"
            />
          </div>

          {hp.strategy === 'k_fold_cv' && (
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                K-Fold Splits (Cross Validation)
              </label>
              <input
                type="number"
                min={2}
                max={10}
                value={hp.kFolds}
                onChange={(e) => setHp({ ...hp, kFolds: Number(e.target.value) })}
                className="w-full pb-1.5 text-sm tabular-nums text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none"
              />
            </div>
          )}

          {hp.strategy === 'early_stopping' && (
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Early Stopping Patience (Epochs)
              </label>
              <input
                type="number"
                min={2}
                max={20}
                value={hp.earlyStoppingPatience}
                onChange={(e) => setHp({ ...hp, earlyStoppingPatience: Number(e.target.value) })}
                className="w-full pb-1.5 text-sm tabular-nums text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none"
              />
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
