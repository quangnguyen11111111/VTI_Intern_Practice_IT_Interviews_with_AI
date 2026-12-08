// Tác dụng: Danh sách gợi ý sửa CV để người dùng chấp nhận / bỏ qua.
import React from 'react';
import type { ConfirmationAnswer, TailoredCvDraft, TailoredCvInsert } from '../../types/intake';
import { translate, useT, type MessageKey } from '../../i18n/translate';
import type { Lang } from '../../i18n/languageStore';

interface SuggestionListProps {
  inserts: TailoredCvInsert[];
  draft: TailoredCvDraft;
  insertedIds: Set<string>;
  appliedIds: string[];
  busyRequirement: string | null;
  onInsert: (insert: TailoredCvInsert) => void;
  onAiRewrite: (insert: TailoredCvInsert) => void;
  onConfirm: (requirementId: string, answer: ConfirmationAnswer) => void;
}

const TYPE_LABEL_KEY: Record<TailoredCvInsert['actionType'], MessageKey> = {
  SURFACE: 'cv.suggest.type.SURFACE',
  RENAME: 'cv.suggest.type.RENAME',
  QUANTIFY: 'cv.suggest.type.QUANTIFY',
  CONFIRM: 'cv.suggest.type.CONFIRM',
};

const targetLabel = (draft: TailoredCvDraft, insert: TailoredCvInsert, lang: Lang) => {
  if (!insert.target) return null;
  const entry = insert.target.kind === 'EXPERIENCE' ? draft.experiences[insert.target.index] : draft.projects[insert.target.index];
  if (!entry) return null;
  const title = entry.title || translate(lang, 'cv.suggest.untitled');
  return translate(lang, insert.target.kind === 'EXPERIENCE' ? 'cv.suggest.targetExperience' : 'cv.suggest.targetProject', { title });
};

export const SuggestionList: React.FC<SuggestionListProps> = ({
  inserts,
  draft,
  insertedIds,
  appliedIds,
  busyRequirement,
  onInsert,
  onAiRewrite,
  onConfirm,
}) => {
  const { t, lang } = useT();
  if (inserts.length === 0) {
    return <p className="text-sm text-fg-muted italic">{t('cv.suggest.empty')}</p>;
  }

  return (
    <ul className="space-y-3">
      {inserts.map((insert) => {
        const key = `${insert.requirementId}:${insert.actionType}`;
        const busy = busyRequirement === insert.requirementId;
        const applied = appliedIds.includes(insert.requirementId);
        const inserted = insertedIds.has(key);
        const where = targetLabel(draft, insert, lang);
        return (
          <li key={key} className={`p-4 rounded-2xl border space-y-2 ${applied ? 'border-emerald-400/60 bg-emerald-500/5' : 'border-line bg-surface'}`}>
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold text-sm text-fg">{insert.requirementLabel}</p>
              {insert.estimatedGain > 0 && (
                <span className="flex-shrink-0 px-2 py-0.5 rounded-md text-xs font-bold bg-emerald-500/15 text-emerald-700">
                  +{insert.estimatedGain}
                </span>
              )}
            </div>
            <p className="text-xs font-semibold text-fg-muted">
              {t(TYPE_LABEL_KEY[insert.actionType])} · {t(`intake.necessity.${insert.necessity}`)}
              {applied && <span className="text-emerald-700"> · {t('cv.suggest.scored')}</span>}
            </p>

            {insert.actionType === 'CONFIRM' ? (
              <div className="space-y-2">
                <p className="text-sm text-fg-soft">
                  {t('cv.suggest.confirmQuestion', {
                    skill: insert.skillName ? `“${insert.skillName}”` : t('cv.suggest.thisRequirement'),
                  })}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onConfirm(insert.requirementId, 'HAVE')}
                    className="px-3 py-1.5 rounded-lg text-sm font-bold text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50"
                  >
                    {t('cv.suggest.have')}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onConfirm(insert.requirementId, 'NOT_HAVE')}
                    className="px-3 py-1.5 rounded-lg text-sm font-bold text-fg-soft bg-surface-3 hover:bg-surface-4 disabled:opacity-50"
                  >
                    {t('cv.suggest.notHave')}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="text-sm text-fg bg-surface-2 border border-line rounded-xl px-3 py-2">{insert.text}</p>
                {insert.placeholders.length > 0 && (
                  <p className="text-xs text-primary-700">
                    {t('cv.suggest.fillPlaceholders', { list: insert.placeholders.join(', ') })}
                  </p>
                )}
                {where && <p className="text-xs text-fg-subtle">{t('cv.suggest.willAddTo', { where })}</p>}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy || !insert.target}
                    onClick={() => onInsert(insert)}
                    className="px-3 py-1.5 rounded-lg text-sm font-bold text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50"
                  >
                    {inserted ? t('cv.suggest.insertAgain') : t('cv.suggest.insert')}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onAiRewrite(insert)}
                    className="px-3 py-1.5 rounded-lg text-sm font-semibold text-primary-700 bg-primary-500/15 border border-primary-400/30 hover:bg-primary-500/25 disabled:opacity-50"
                    title={t('cv.suggest.aiTitle')}
                  >
                    {busy ? t('cv.suggest.aiWriting') : t('cv.suggest.ai')}
                  </button>
                </div>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
};
