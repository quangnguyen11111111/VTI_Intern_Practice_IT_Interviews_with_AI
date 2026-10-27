import React, { useEffect, useState } from 'react';
import { CV_RULE_CATALOG } from '../../types/intake';
import type { FitPolicy } from '../../types/intake';
import type { UpdateFitPolicyPayload } from '../../services/api/adminFitPolicyApi';

interface FitPolicyEditorProps {
  policy: FitPolicy;
  isMutating: boolean;
  onSave: (patch: UpdateFitPolicyPayload) => Promise<boolean>;
  onPublish: () => void;
}

const sliderClass = 'w-full accent-indigo-600';

const BAND_PREVIEW_SAMPLES = [90, 70, 50, 30, 10];

export const FitPolicyEditor: React.FC<FitPolicyEditorProps> = ({ policy, isMutating, onSave, onPublish }) => {
  const [groupWeights, setGroupWeights] = useState(policy.groupWeights);
  const [bands, setBands] = useState(policy.bands);
  const [blockerWeightThreshold, setBlockerWeightThreshold] = useState(policy.blockerWeightThreshold);
  const [enabledCvRules, setEnabledCvRules] = useState<string[]>(policy.enabledCvRules);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setGroupWeights(policy.groupWeights);
    setBands(policy.bands);
    setBlockerWeightThreshold(policy.blockerWeightThreshold);
    setEnabledCvRules(policy.enabledCvRules);
  }, [policy]);

  const groupWeightSum = groupWeights.must + groupWeights.nice + groupWeights.domain;
  const groupWeightValid = Math.abs(groupWeightSum - 1) < 1e-6;
  const bandsValid = bands.STRONG > bands.MODERATE && bands.MODERATE > bands.STRETCH;

  const previewBand = (score: number): string => {
    if (score >= bands.STRONG) return 'STRONG';
    if (score >= bands.MODERATE) return 'MODERATE';
    if (score >= bands.STRETCH) return 'STRETCH';
    return 'MISMATCH';
  };

  const toggleRule = (ruleId: string) => {
    setEnabledCvRules((prev) => (prev.includes(ruleId) ? prev.filter((id) => id !== ruleId) : [...prev, ruleId]));
  };

  const handleSave = async () => {
    await onSave({ groupWeights, bands, blockerWeightThreshold, enabledCvRules });
  };

  return (
    <div className="space-y-8">
      <div>
        <h3 className="font-bold text-slate-800 mb-3">Trọng số nhóm yêu cầu (phải tổng bằng 1.0)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {(['must', 'nice', 'domain'] as const).map((key) => (
            <div key={key}>
              <label className="text-xs font-bold uppercase text-slate-500">{key}</label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={groupWeights[key]}
                onChange={(event) => setGroupWeights((prev) => ({ ...prev, [key]: Number(event.target.value) }))}
                className={sliderClass}
              />
              <p className="text-sm font-semibold text-slate-700">{groupWeights[key].toFixed(2)}</p>
            </div>
          ))}
        </div>
        <p className={`mt-2 text-sm font-semibold ${groupWeightValid ? 'text-emerald-600' : 'text-rose-600'}`}>
          Tổng: {groupWeightSum.toFixed(2)} {groupWeightValid ? '✓' : '— phải bằng 1.00'}
        </p>
      </div>

      <div>
        <h3 className="font-bold text-slate-800 mb-3">Ngưỡng xếp loại (band)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {(['STRONG', 'MODERATE', 'STRETCH'] as const).map((key) => (
            <div key={key}>
              <label className="text-xs font-bold uppercase text-slate-500">{key}</label>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={bands[key]}
                onChange={(event) => setBands((prev) => ({ ...prev, [key]: Number(event.target.value) }))}
                className={sliderClass}
              />
              <p className="text-sm font-semibold text-slate-700">{bands[key]}</p>
            </div>
          ))}
        </div>
        {!bandsValid && <p className="mt-2 text-sm font-semibold text-rose-600">Phải giảm dần: STRONG &gt; MODERATE &gt; STRETCH</p>}

        <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-100">
          <p className="text-xs font-bold uppercase text-slate-500 mb-2">Xem trước band theo điểm mẫu</p>
          <div className="flex flex-wrap gap-3">
            {BAND_PREVIEW_SAMPLES.map((score) => (
              <span key={score} className="text-sm px-3 py-1.5 rounded-xl bg-white border border-slate-200 font-semibold text-slate-700">
                {score} → {previewBand(score)}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div>
        <h3 className="font-bold text-slate-800 mb-3">Ngưỡng blocker (MUST trọng số cao mà điểm = 0)</h3>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={blockerWeightThreshold}
          onChange={(event) => setBlockerWeightThreshold(Number(event.target.value))}
          className={sliderClass}
        />
        <p className="text-sm font-semibold text-slate-700">{blockerWeightThreshold.toFixed(2)}</p>
      </div>

      <div>
        <h3 className="font-bold text-slate-800 mb-3">Luật lint CV đang bật ({enabledCvRules.length}/{CV_RULE_CATALOG.length})</h3>
        <div className="space-y-2">
          {CV_RULE_CATALOG.map((rule) => (
            <label key={rule.id} className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 hover:bg-slate-50 cursor-pointer">
              <input
                type="checkbox"
                checked={enabledCvRules.includes(rule.id)}
                onChange={() => toggleRule(rule.id)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-sm font-semibold text-slate-700">{rule.id}</span>
              <span className="text-sm text-slate-500">{rule.label}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-slate-100">
        <button
          type="button"
          disabled={isMutating || !groupWeightValid || !bandsValid}
          onClick={() => void handleSave()}
          className="px-5 py-3 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-400 disabled:cursor-not-allowed transition-colors"
        >
          {isMutating ? 'Đang lưu...' : 'Lưu thay đổi (DRAFT)'}
        </button>
        <button
          type="button"
          disabled={isMutating || !groupWeightValid || !bandsValid}
          onClick={onPublish}
          className="px-5 py-3 rounded-xl text-sm font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-50 transition-colors"
        >
          Publish phiên bản v{policy.version}
        </button>
      </div>
    </div>
  );
};
