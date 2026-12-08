// Tác dụng: Khối gợi ý cải thiện CV (các lỗi CV phát hiện được và cách sửa).
import React, { useState } from 'react';
import { fitApi } from '../../services/api/fitApi';
import { FIT_BAND_LABEL_KEY, skillRefLabel } from '../../types/intake';
import { useT, isMessageKey, type MessageKey } from '../../i18n/translate';
import { describeError } from '../../i18n/errorMessages';
import type {
  ConfirmationAnswer,
  FitAssessment,
  GapActionType,
  IGapAction,
  IGapLocation,
  IRewriteSuggestion,
  JobRequirementProfile,
  RewriteActionType,
} from '../../types/intake';

interface CvImprovementPanelProps {
  assessment: FitAssessment;
  jobProfile: JobRequirementProfile | null;
  onAssessmentChange: (assessment: FitAssessment) => void;
  /** Only show the actions of this requirement, without section headers (used inside a requirement row). */
  requirementId?: string;
}

// F-13: chu lay tu tu dien (messages/fit.ts) theo type / reasonCode / kind.
const TYPE_CLASS: Record<GapActionType, string> = {
  SURFACE: 'bg-amber-500/15 text-amber-700',
  RENAME: 'bg-primary-500/15 text-primary-700',
  QUANTIFY: 'bg-primary-500/15 text-primary-700',
  CONFIRM: 'bg-rose-500/15 text-rose-700',
  LEARN: 'bg-surface-4 text-fg-soft',
};
const reasonHintKey = (reasonCode: string): MessageKey | null => {
  const key = `fit.improve.reason.${reasonCode}`;
  return isMessageKey(key) ? key : null;
};
const locationKey = (kind: IGapLocation['kind']): MessageKey => `fit.improve.location.${kind}`;
const REWRITABLE: ReadonlySet<GapActionType> = new Set(['SURFACE', 'RENAME', 'QUANTIFY']);
const IMPROVE_TYPES: GapActionType[] = ['SURFACE', 'RENAME', 'QUANTIFY'];

const keyOf = (requirementId: string, type: string) => `${requirementId}:${type}`;

export const CvImprovementPanel: React.FC<CvImprovementPanelProps> = ({
  assessment,
  jobProfile,
  onAssessmentChange,
  requirementId,
}) => {
  const { t, lang } = useT();
  const reqMap = new Map((jobProfile?.requirements ?? []).map((r) => [r.id, r]));
  const actions = (assessment.gapActions ?? []).filter((a) => !requirementId || a.requirementId === requirementId);
  const [suggestions, setSuggestions] = useState<Record<string, IRewriteSuggestion>>(() =>
    Object.fromEntries((assessment.rewriteSuggestions ?? []).map((s) => [keyOf(s.requirementId, s.actionType), s]))
  );
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (actions.length === 0) return null;

  const improve = actions.filter((a) => IMPROVE_TYPES.includes(a.type));
  const missing = actions.filter((a) => !IMPROVE_TYPES.includes(a.type));

  const confirm = async (action: IGapAction, answer: ConfirmationAnswer) => {
    const key = keyOf(action.requirementId, action.type);
    setBusyKey(key);
    setError(null);
    try {
      onAssessmentChange(await fitApi.confirmRequirement(assessment._id, action.requirementId, answer));
    } catch (err) {
      setError(describeError(err, 'fit.error.confirm', lang));
    } finally {
      setBusyKey(null);
    }
  };

  const requestRewrite = async (action: IGapAction) => {
    const key = keyOf(action.requirementId, action.type);
    setBusyKey(key);
    setError(null);
    try {
      const suggestion = await fitApi.suggestRewrite(assessment._id, action.requirementId, {
        actionType: action.type as RewriteActionType,
        sourceText: drafts[key],
      });
      setSuggestions((prev) => ({ ...prev, [key]: suggestion }));
    } catch (err) {
      setError(describeError(err, 'fit.error.rewrite', lang));
    } finally {
      setBusyKey(null);
    }
  };

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((current) => (current === key ? null : current)), 1500);
    } catch {
      // Clipboard can be blocked (http / permissions); the text stays visible to copy by hand.
    }
  };

  const renderAction = (action: IGapAction) => {
    const key = keyOf(action.requirementId, action.type);
    const requirement = reqMap.get(action.requirementId);
    const skillName = action.targetSkillId ? skillRefLabel(action.targetSkillId, '', lang) : '';
    const subject = skillName || requirement?.rawLabel || action.requirementId;
    const suggestion = suggestions[key];
    const isBusy = busyKey === key;
    const reasonKey = reasonHintKey(action.reasonCode);

    return (
      <li key={key} className="p-4 rounded-2xl border border-line bg-surface space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-semibold text-fg">{requirement?.rawLabel ?? action.requirementId}</p>
            <div className="mt-1 flex flex-wrap gap-1.5 text-xs font-bold">
              <span className={`px-2 py-0.5 rounded-md ${TYPE_CLASS[action.type]}`}>{t(`fit.improve.type.${action.type}.title`)}</span>
              <span className="px-2 py-0.5 rounded-md bg-surface-3 text-fg-muted">{t(`fit.view.necessity.${action.necessity}`)}</span>
            </div>
          </div>
          {action.estimatedGain > 0 && (
            <span
              className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500/15 text-emerald-700 border border-emerald-400/40"
              title={t('fit.improve.gainTitle')}
            >
              {t('fit.improve.gain', { gain: action.estimatedGain, score: action.projectedScore, band: t(FIT_BAND_LABEL_KEY[action.projectedBand]) })}
            </span>
          )}
        </div>

        <p className="text-sm text-fg-muted">{reasonKey ? t(reasonKey) : t(`fit.improve.type.${action.type}.hint`)}</p>

        {action.locations.length > 0 && (
          <p className="text-xs text-fg-muted">
            {t('fit.improve.locations')}{' '}
            {action.locations.map((l) => `${t(locationKey(l.kind))}${l.kind === 'SKILL_SECTION' ? '' : ` “${l.title}”`}`).join(', ')}
          </p>
        )}

        {action.type === 'CONFIRM' && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-fg-soft">{t('fit.improve.confirmQuestion', { subject })}</span>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void confirm(action, 'HAVE')}
              className="px-3 py-1.5 rounded-lg text-sm font-bold text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50"
            >
              {t('fit.improve.yes')}
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void confirm(action, 'NOT_HAVE')}
              className="px-3 py-1.5 rounded-lg text-sm font-bold text-fg-soft bg-surface-3 hover:bg-surface-4 disabled:opacity-50"
            >
              {t('fit.improve.no')}
            </button>
          </div>
        )}

        {action.type === 'LEARN' && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void confirm(action, 'HAVE')}
            className="text-xs font-semibold text-primary-600 hover:underline disabled:opacity-50"
          >
            {t('fit.improve.changeMind', { subject })}
          </button>
        )}

        {REWRITABLE.has(action.type) && (
          <div className="space-y-2">
            {action.confirmation === 'HAVE' && (
              <p className="text-xs text-emerald-700">
                {t('fit.improve.confirmed', { subject })}{' '}
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void confirm(action, 'NOT_HAVE')}
                  className="font-semibold text-fg-muted hover:underline disabled:opacity-50"
                >
                  {t('fit.improve.undo')}
                </button>
              </p>
            )}
            <textarea
              value={drafts[key] ?? ''}
              onChange={(e) => setDrafts((prev) => ({ ...prev, [key]: e.target.value }))}
              maxLength={1000}
              rows={2}
              placeholder={t('fit.improve.sourcePlaceholder')}
              className="w-full px-3 py-2 rounded-xl border border-line text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/25"
            />
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void requestRewrite(action)}
              className="px-4 py-2 rounded-xl text-sm font-bold text-primary-700 bg-primary-500/15 border border-primary-400/30 hover:bg-primary-500/15 disabled:opacity-50"
            >
              {isBusy ? t('fit.improve.generating') : suggestion ? t('fit.improve.suggestAgain') : t('fit.improve.suggest')}
            </button>
          </div>
        )}

        {suggestion && REWRITABLE.has(action.type) && (
          <div className="space-y-2">
            {suggestion.mode === 'TEMPLATE' && (
              <p className="text-xs text-amber-700">
                {t('fit.improve.templateNotice')}
              </p>
            )}
            {suggestion.rejectedCount > 0 && (
              <p className="text-xs text-fg-muted">
                {t('fit.improve.rejected', { count: suggestion.rejectedCount })}
              </p>
            )}
            {suggestion.items.map((item, index) => {
              const itemKey = `${key}:${index}`;
              return (
                <div key={itemKey} className="p-3 rounded-xl bg-surface-2 border border-line space-y-1.5">
                  {item.original && (
                    <p className="text-xs text-fg-subtle line-through decoration-line-strong">{item.original}</p>
                  )}
                  <p className="text-sm font-medium text-fg">{item.suggested}</p>
                  {item.rationale && <p className="text-xs text-fg-muted">{item.rationale}</p>}
                  {item.placeholders.length > 0 && (
                    <p className="text-xs text-primary-700">{t('fit.improve.replacePlaceholders', { placeholders: item.placeholders.join(', ') })}</p>
                  )}
                  <button
                    type="button"
                    onClick={() => void copy(itemKey, item.suggested)}
                    className="text-xs font-semibold text-primary-600 hover:underline"
                  >
                    {copiedKey === itemKey ? t('fit.improve.copied') : t('fit.improve.copy')}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </li>
    );
  };

  if (requirementId) {
    return (
      <div className="space-y-3">
        {error && <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/40 text-sm text-red-700">{error}</div>}
        <ul className="space-y-3">{actions.map(renderAction)}</ul>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-bold text-fg">{t('fit.improve.title')}</h3>
        <p className="text-sm text-fg-muted mt-1">
          {t('fit.improve.explain')}
        </p>
      </div>
      {error && <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/40 text-sm text-red-700">{error}</div>}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <h4 className="font-semibold text-fg-soft mb-2">{t('fit.improve.improveColumn', { count: improve.length })}</h4>
          <ul className="space-y-3">
            {improve.map(renderAction)}
            {improve.length === 0 && <li className="text-sm text-fg-subtle italic">{t('fit.improve.none')}</li>}
          </ul>
        </div>
        <div>
          <h4 className="font-semibold text-fg-soft mb-2">{t('fit.improve.missingColumn', { count: missing.length })}</h4>
          <ul className="space-y-3">
            {missing.map(renderAction)}
            {missing.length === 0 && <li className="text-sm text-fg-subtle italic">{t('fit.improve.none')}</li>}
          </ul>
        </div>
      </div>
    </div>
  );
};
