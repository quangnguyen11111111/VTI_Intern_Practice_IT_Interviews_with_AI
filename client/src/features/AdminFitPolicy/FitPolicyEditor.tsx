// Tác dụng: Màn hình sửa bộ trọng số chấm độ phù hợp (Fit policy).
import React, { useEffect, useState } from 'react';
import { CV_RULE_CATALOG } from '../../types/intake';
import type { FitPolicy } from '../../types/intake';
import type { UpdateFitPolicyPayload } from '../../services/api/adminFitPolicyApi';
import { useT } from '../../i18n/translate';

interface FitPolicyEditorProps {
  policy: FitPolicy;
  isMutating: boolean;
  onSave: (patch: UpdateFitPolicyPayload) => Promise<boolean>;
  onPublish: () => void;
}

const sliderClass = 'w-full accent-primary-600';

const BAND_PREVIEW_SAMPLES = [90, 70, 50, 30, 10];

export const FitPolicyEditor: React.FC<FitPolicyEditorProps> = ({ policy, isMutating, onSave, onPublish }) => {
  const { t } = useT();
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
        <h3 className="font-bold text-fg mb-3">{t('admin.fitPolicy.groupWeights')}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {(['must', 'nice', 'domain'] as const).map((key) => (
            <div key={key}>
              <label className="text-xs font-bold uppercase text-fg-muted">{key}</label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={groupWeights[key]}
                onChange={(event) => setGroupWeights((prev) => ({ ...prev, [key]: Number(event.target.value) }))}
                className={sliderClass}
              />
              <p className="text-sm font-semibold text-fg-soft">{groupWeights[key].toFixed(2)}</p>
            </div>
          ))}
        </div>
        <p className={`mt-2 text-sm font-semibold ${groupWeightValid ? 'text-emerald-700' : 'text-rose-700'}`}>
          {t('admin.fitPolicy.sum', { sum: groupWeightSum.toFixed(2) })}{' '}
          {groupWeightValid ? '✓' : t('admin.fitPolicy.sumMustBeOne')}
        </p>
      </div>

      <div>
        <h3 className="font-bold text-fg mb-3">{t('admin.fitPolicy.bands')}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {(['STRONG', 'MODERATE', 'STRETCH'] as const).map((key) => (
            <div key={key}>
              <label className="text-xs font-bold uppercase text-fg-muted">{key}</label>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={bands[key]}
                onChange={(event) => setBands((prev) => ({ ...prev, [key]: Number(event.target.value) }))}
                className={sliderClass}
              />
              <p className="text-sm font-semibold text-fg-soft">{bands[key]}</p>
            </div>
          ))}
        </div>
        {!bandsValid && <p className="mt-2 text-sm font-semibold text-rose-700">{t('admin.fitPolicy.bandsOrder')}</p>}

        <div className="mt-4 p-4 rounded-2xl bg-surface-2 border border-line">
          <p className="text-xs font-bold uppercase text-fg-muted mb-2">{t('admin.fitPolicy.bandPreview')}</p>
          <div className="flex flex-wrap gap-3">
            {BAND_PREVIEW_SAMPLES.map((score) => (
              <span key={score} className="text-sm px-3 py-1.5 rounded-xl bg-surface border border-line font-semibold text-fg-soft">
                {score} → {previewBand(score)}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div>
        <h3 className="font-bold text-fg mb-3">{t('admin.fitPolicy.blocker')}</h3>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={blockerWeightThreshold}
          onChange={(event) => setBlockerWeightThreshold(Number(event.target.value))}
          className={sliderClass}
        />
        <p className="text-sm font-semibold text-fg-soft">{blockerWeightThreshold.toFixed(2)}</p>
      </div>

      <div>
        <h3 className="font-bold text-fg mb-1">{t('admin.fitPolicy.advanced')}</h3>
        <p className="text-xs text-fg-muted mb-3">{t('admin.fitPolicy.advancedNote')}</p>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
          {[
            [t('admin.fitPolicy.plusBonusMax'), String(policy.plusBonusMax ?? 5)],
            [t('admin.fitPolicy.mustWeakestWeight'), (policy.mustWeakestWeight ?? 0).toFixed(2)],
            [t('admin.fitPolicy.blockerMode'), t(`admin.fitPolicy.blockerMode.${policy.blockerMode ?? 'DOWNGRADE_BAND'}`)],
            [
              t('admin.fitPolicy.judgeLevelMatch'),
              policy.judgeLevelMatch
                ? `${policy.judgeLevelMatch.DU} / ${policy.judgeLevelMatch.MOT_PHAN} / ${policy.judgeLevelMatch.CHUYEN_DOI}`
                : '1 / 0.6 / 0.45',
            ],
          ].map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3 p-3 rounded-xl bg-surface-2 border border-line">
              <dt className="text-fg-muted">{label}</dt>
              <dd className="font-semibold text-fg-soft">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div>
        <h3 className="font-bold text-fg mb-3">{t('admin.fitPolicy.cvRules', { enabled: enabledCvRules.length, total: CV_RULE_CATALOG.length })}</h3>
        <div className="space-y-2">
          {CV_RULE_CATALOG.map((rule) => (
            <label key={rule.id} className="flex items-center gap-3 p-3 rounded-xl border border-line hover:bg-surface-2 cursor-pointer">
              <input
                type="checkbox"
                checked={enabledCvRules.includes(rule.id)}
                onChange={() => toggleRule(rule.id)}
                className="h-4 w-4 rounded border-line-strong text-primary-600 focus:ring-primary-500"
              />
              <span className="text-sm font-semibold text-fg-soft">{rule.id}</span>
              <span className="text-sm text-fg-muted">{t(rule.labelKey)}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-line">
        <button
          type="button"
          disabled={isMutating || !groupWeightValid || !bandsValid}
          onClick={() => void handleSave()}
          className="px-5 py-3 rounded-xl text-sm font-bold text-white bg-primary-600 hover:bg-primary-700 disabled:bg-forest-400 disabled:cursor-not-allowed transition-colors"
        >
          {isMutating ? t('admin.saving') : t('admin.fitPolicy.save')}
        </button>
        <button
          type="button"
          disabled={isMutating || !groupWeightValid || !bandsValid}
          onClick={onPublish}
          className="px-5 py-3 rounded-xl text-sm font-bold text-emerald-700 bg-emerald-500/15 border border-emerald-400/40 hover:bg-emerald-500/15 disabled:opacity-50 transition-colors"
        >
          {t('admin.fitPolicy.publish', { version: policy.version })}
        </button>
      </div>
    </div>
  );
};
