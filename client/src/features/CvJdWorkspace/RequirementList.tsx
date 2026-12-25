// Tác dụng: Cột trái màn hình đối chiếu (MATCH-2): danh sách yêu cầu JD, mỗi dòng một màu và một bước tiếp theo. Mở
//   một dòng để làm đúng việc đó ngay tại chỗ: trả lời có/chưa, áp dụng câu gợi ý vào CV, nhờ AI viết lại (có thể từ câu
//   của mình), hoàn tác, đổi ý. Chỉ một dòng mở một lúc (trang giữ id dòng mở, để câu đề xuất trong CV mở được dòng của
//   nó); bấm dòng thì CV bên phải cuộn tới chỗ liên quan. FITJ-3: dòng có phán quyết của AI hiện thêm mức, câu trích
//   "Bằng chứng trong CV" và lý do (lý do chỉ có tiếng Việt nên chỉ hiện khi giao diện tiếng Việt).
import React, { useState } from 'react';
import type { ConfirmationAnswer, TailoredCvDraft, TailoredCvInsert } from '../../types/intake';
import { isMessageKey, translate, useT, type MessageKey } from '../../i18n/translate';
import type { Lang } from '../../i18n/languageStore';
import type { RequirementRow, RowColor } from './requirementRows';

interface RequirementListProps {
  rows: RequirementRow[];
  draft: TailoredCvDraft;
  busyRequirement: string | null;
  /** Dòng đang mở (null: không mở dòng nào). Trang giữ giá trị này, xem `defaultOpenId`. */
  openId: string | null;
  onOpenChange: (id: string | null) => void;
  onApply: (insert: TailoredCvInsert) => void;
  onAiRewrite: (insert: TailoredCvInsert, sourceText?: string) => void;
  onConfirm: (requirementId: string, answer: ConfirmationAnswer) => void;
  /** Cuộn CV tới mục liên quan tới dòng (nếu có). */
  onLocate: (row: RequirementRow) => void;
}

const COLOR_DOT: Record<RowColor, string> = {
  HAVE: 'bg-emerald-500',
  WEAK: 'bg-amber-500',
  MISSING: 'bg-rose-500',
  SOFT: 'bg-fg-subtle',
};

const BTN_PRIMARY = 'px-3 py-1.5 rounded-lg text-sm font-bold text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50';
const BTN_SOFT =
  'px-3 py-1.5 rounded-lg text-sm font-semibold text-primary-700 bg-primary-500/15 border border-primary-400/30 hover:bg-primary-500/25 disabled:opacity-50';
const BTN_GREY = 'px-3 py-1.5 rounded-lg text-sm font-bold text-fg-soft bg-surface-3 hover:bg-surface-4 disabled:opacity-50';
const LINK = 'text-xs font-semibold text-primary-600 hover:underline disabled:opacity-50';

const reasonKey = (row: RequirementRow): MessageKey | null => {
  if (!row.action) return null;
  const key = `fit.improve.reason.${row.action.reasonCode}`;
  return isMessageKey(key) ? key : `fit.improve.type.${row.action.type}.hint`;
};

const targetLabel = (draft: TailoredCvDraft, insert: TailoredCvInsert, lang: Lang) => {
  if (!insert.target) return null;
  const entry = insert.target.kind === 'EXPERIENCE' ? draft.experiences[insert.target.index] : draft.projects[insert.target.index];
  if (!entry) return null;
  const title = entry.title || translate(lang, 'cv.suggest.untitled');
  return translate(lang, insert.target.kind === 'EXPERIENCE' ? 'cv.suggest.targetExperience' : 'cv.suggest.targetProject', { title });
};

export const RequirementList: React.FC<RequirementListProps> = ({
  rows,
  draft,
  busyRequirement,
  openId,
  onOpenChange,
  onApply,
  onAiRewrite,
  onConfirm,
  onLocate,
}) => {
  const { t, lang } = useT();
  // Ô "viết lại từ câu của tôi" thuộc về một dòng; đổi dòng mở thì coi như đóng và xoá chữ.
  const [own, setOwn] = useState<{ id: string | null; open: boolean; text: string }>({ id: null, open: false, text: '' });
  const ownOpen = own.id === openId && own.open;
  const ownText = own.id === openId ? own.text : '';
  const setOwnOpen = (update: (open: boolean) => boolean) => setOwn({ id: openId, open: update(ownOpen), text: ownText });
  const setOwnText = (text: string) => setOwn({ id: openId, open: ownOpen, text });

  const toggle = (row: RequirementRow) => {
    const next = openId === row.id ? null : row.id;
    onOpenChange(next);
    if (next) onLocate(row);
  };

  const suggestionBlock = (row: RequirementRow, insert: TailoredCvInsert, busy: boolean, applyLabel: MessageKey) => {
    const where = targetLabel(draft, insert, lang);
    return (
      <div className="space-y-2">
        <p className="text-sm text-fg bg-surface-2 border border-dashed border-primary-400/50 rounded-xl px-3 py-2">{insert.text}</p>
        {where && <p className="text-xs text-fg-subtle">{t('cv.suggest.willAddTo', { where })}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy || !insert.target} onClick={() => onApply(insert)} className={BTN_PRIMARY}>
            {t(applyLabel)}
          </button>
          <button type="button" disabled={busy} onClick={() => onAiRewrite(insert)} className={BTN_SOFT} title={t('cv.suggest.aiTitle')}>
            {busy ? t('cv.suggest.aiWriting') : t('fit.ws.aiRewrite')}
          </button>
          <button type="button" aria-expanded={ownOpen} onClick={() => setOwnOpen((v) => !v)} className={LINK}>
            {t('cv.task.ownText')}
          </button>
        </div>
        {ownOpen && (
          <div className="space-y-2">
            <textarea
              value={ownText}
              onChange={(e) => setOwnText(e.target.value)}
              maxLength={1000}
              rows={2}
              placeholder={t('fit.improve.sourcePlaceholder')}
              className="w-full px-3 py-2 rounded-xl border border-line text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/25"
            />
            <button type="button" disabled={busy || !ownText.trim()} onClick={() => onAiRewrite(insert, ownText)} className={BTN_SOFT}>
              {busy ? t('cv.suggest.aiWriting') : t('cv.task.ownTextSubmit')}
            </button>
          </div>
        )}
        {row.action?.confirmation === 'HAVE' && (
          <p className="text-xs text-fg-muted">
            {t('fit.ws.confirmedHave')}{' '}
            <button type="button" disabled={busy} onClick={() => onConfirm(row.id, 'NOT_HAVE')} className={LINK}>
              {t('fit.improve.undo')}
            </button>
          </p>
        )}
      </div>
    );
  };

  // Kỹ năng mềm không gửi cho người phán nên không bao giờ có phán quyết.
  const judgmentBlock = (row: RequirementRow) => {
    const j = row.judgment;
    if (!j) return null;
    return (
      <div className="rounded-xl bg-surface-2 border border-line px-3 py-2 space-y-1" data-testid="requirement-judgment">
        <p className="text-xs font-semibold text-fg-soft">
          {t('fit.ws.judge.title', { level: t(`fit.ws.judge.level.${j.level}`) })}
        </p>
        {j.quote && (
          <p className="text-xs text-fg-muted">
            {t('fit.ws.judge.quote')}: <q className="text-fg">{j.quote}</q>
          </p>
        )}
        {j.listedOnly && <p className="text-xs text-fg-muted">{t('fit.ws.judge.listedOnly')}</p>}
        {lang === 'vi' && j.reason && <p className="text-xs text-fg-muted">{j.reason}</p>}
        <p className="text-[11px] text-fg-subtle">{t('fit.ws.judge.note')}</p>
      </div>
    );
  };

  const body = (row: RequirementRow) => {
    const busy = busyRequirement === row.id;
    const why = reasonKey(row);
    switch (row.step) {
      case 'ASK':
        return (
          <div className="space-y-2">
            <p className="text-sm text-fg-soft">
              {t('fit.ws.askQuestion', { skill: row.insert?.skillName ?? row.label })}
            </p>
            <p className="text-xs text-fg-muted">{t('fit.ws.askHint')}</p>
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => onConfirm(row.id, 'HAVE')} className={BTN_PRIMARY}>
                {t('fit.ws.askYes')}
              </button>
              <button type="button" disabled={busy} onClick={() => onConfirm(row.id, 'NOT_HAVE')} className={BTN_GREY}>
                {t('fit.ws.askNo')}
              </button>
            </div>
          </div>
        );
      case 'SUGGEST':
        return (
          <div className="space-y-2">
            {why && <p className="text-xs text-fg-muted">{t(why)}</p>}
            {row.insert && suggestionBlock(row, row.insert, busy, 'fit.ws.apply')}
          </div>
        );
      case 'FILL':
        return (
          <div className="space-y-2">
            <p className="text-sm text-amber-700">{t('cv.task.status.NEEDS_FILL')}</p>
            <button type="button" onClick={() => onLocate(row)} className={LINK}>
              {t('cv.task.locate')}
            </button>
          </div>
        );
      case 'REVIEW':
        return (
          <div className="space-y-2">
            <p className="text-sm text-fg-soft">{t('fit.ws.review')}</p>
            <button type="button" onClick={() => onLocate(row)} className={LINK}>
              {t('cv.task.locate')}
            </button>
          </div>
        );
      case 'CHECKING':
        return <p className="text-sm text-fg-muted">{t('cv.task.status.CHECKING')}</p>;
      case 'MANUAL':
        return <p className="text-sm text-fg-muted">{why ? t(why) : t('fit.ws.manual')}</p>;
      case 'LEARN':
        return (
          <div className="space-y-2">
            <p className="text-sm text-fg-muted">{t('fit.ws.learn')}</p>
            <button type="button" disabled={busy} onClick={() => onConfirm(row.id, 'HAVE')} className={LINK}>
              {t('fit.improve.changeMind', { subject: row.label })}
            </button>
          </div>
        );
      case 'SOFT':
        return <p className="text-sm text-fg-muted">{t('fit.ws.soft')}</p>;
      case 'DONE':
        return (
          <div className="space-y-2">
            <p className="text-sm text-emerald-700">{row.fixedHere ? t('cv.task.status.SCORED') : t('fit.ws.done')}</p>
            {row.extra && (
              <div className="space-y-2 pt-1">
                <p className="text-xs font-semibold text-fg-muted">{t('fit.ws.extraQuantify')}</p>
                {suggestionBlock(row, row.extra, busy, 'fit.ws.apply')}
              </div>
            )}
          </div>
        );
    }
  };

  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-surface" data-testid="requirement-list">
      {rows.map((row) => {
        const open = openId === row.id;
        return (
          <li key={row.id} data-req={row.id} data-step={row.step}>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => toggle(row)}
              className={`w-full px-4 py-3 flex items-start gap-3 text-left hover:bg-surface-2 ${open ? 'bg-surface-2' : ''}`}
            >
              <span className={`mt-1.5 w-2.5 h-2.5 rounded-full flex-shrink-0 ${COLOR_DOT[row.color]}`} aria-hidden="true" />
              <span className="flex-1 min-w-0">
                <span className={`block text-sm ${row.step === 'DONE' ? 'text-fg-muted' : 'font-semibold text-fg'}`}>
                  {row.label}
                </span>
                <span className="block text-xs text-fg-subtle">
                  {t(`fit.view.necessity.${row.necessity}`)} · {t(`fit.ws.step.${row.step}`)}
                </span>
              </span>
              {row.gain > 0 && (
                <span className="flex-shrink-0 px-2 py-0.5 rounded-md text-xs font-bold bg-emerald-500/15 text-emerald-700">
                  +{row.gain}
                </span>
              )}
            </button>
            {open && (
              <div className="px-4 pb-4 pl-9 space-y-2">
                {judgmentBlock(row)}
                {body(row)}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
};
