// Tác dụng: Danh sách việc ở trang soạn CV theo JD, chia 3 tab (+ tab "Xem JD", bước 4): Cần xác nhận (Tôi có / Chưa có), Thêm vào CV (chèn câu
//   gợi ý, AI viết giúp, viết lại từ câu của mình, hoàn tác xác nhận), Nên học (chỉ đọc, nút đổi ý). Đây là chỗ DUY
//   NHẤT có các thao tác sửa CV theo JD (MATCH-1); báo cáo /fit/:id chỉ để xem.
import React, { useEffect, useState } from 'react';
import type { ConfirmationAnswer, IGapAction, TailoredCvDraft, TailoredCvInsert } from '../../types/intake';
import { isMessageKey, translate, useT, type MessageKey } from '../../i18n/translate';
import type { Lang } from '../../i18n/languageStore';
import { confirmationOf, defaultTab, type LearnTask, type TaskGroups, type TaskTab } from './taskGroups';
import { isDoneStatus, type TaskStatus } from './taskStatus';

interface TaskPanelProps {
  groups: TaskGroups;
  gapActions: IGapAction[];
  draft: TailoredCvDraft;
  insertedIds: Set<string>;
  /** Trạng thái từng việc "Thêm vào CV" (taskStatus.ts): thẻ tự đánh dấu xong và nói vì sao chưa xong. */
  statusOf: (insert: TailoredCvInsert) => TaskStatus;
  busyRequirement: string | null;
  onInsert: (insert: TailoredCvInsert) => void;
  onAiRewrite: (insert: TailoredCvInsert, sourceText?: string) => void;
  onConfirm: (requirementId: string, answer: ConfirmationAnswer) => void;
  /** Cuộn tới và tô sáng mục CV mà việc này nhắm tới. */
  onLocate: (insert: TailoredCvInsert) => void;
  /** Nội dung tab "Xem JD" (JdPanel). */
  jdPanel: React.ReactNode;
  /** Mở đúng tab và cuộn tới thẻ của yêu cầu này (link "Sửa trong CV" từ báo cáo, ?req=). */
  focusRequirementId?: string | null;
}

type PanelTab = TaskTab | 'JD';
const FLASH_MS = 2500;

const TABS: PanelTab[] = ['CONFIRM', 'ADD', 'LEARN', 'JD'];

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

const STATUS_CLASS: Record<Exclude<TaskStatus, 'TODO'>, string> = {
  SCORED: 'text-emerald-700',
  DONE_UNSCORED: 'text-emerald-700',
  NEEDS_FILL: 'text-amber-700',
  CHECKING: 'text-fg-muted',
};

const learnReasonKey = (task: LearnTask): MessageKey => {
  const key = `fit.improve.reason.${task.reasonCode}`;
  return isMessageKey(key) ? key : 'fit.improve.type.LEARN.hint';
};

const BTN_PRIMARY =
  'px-3 py-1.5 rounded-lg text-sm font-bold text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50';
const BTN_SOFT =
  'px-3 py-1.5 rounded-lg text-sm font-semibold text-primary-700 bg-primary-500/15 border border-primary-400/30 hover:bg-primary-500/25 disabled:opacity-50';
const BTN_GREY = 'px-3 py-1.5 rounded-lg text-sm font-bold text-fg-soft bg-surface-3 hover:bg-surface-4 disabled:opacity-50';

export const TaskPanel: React.FC<TaskPanelProps> = ({
  groups,
  gapActions,
  draft,
  insertedIds,
  statusOf,
  busyRequirement,
  onInsert,
  onAiRewrite,
  onConfirm,
  onLocate,
  jdPanel,
  focusRequirementId,
}) => {
  const { t, lang } = useT();
  const tabOfRequirement = (id: string | null | undefined): TaskTab | null =>
    !id
      ? null
      : groups.confirm.some((i) => i.requirementId === id)
        ? 'CONFIRM'
        : groups.add.some((i) => i.requirementId === id)
          ? 'ADD'
          : groups.learn.some((l) => l.requirementId === id)
            ? 'LEARN'
            : null;
  // null = chưa chọn tay, đi theo tab mặc định (đổi khi danh sách đổi, VD trả lời hết câu xác nhận).
  const [chosenTab, setChosenTab] = useState<PanelTab | null>(() => tabOfRequirement(focusRequirementId));
  const [flashId, setFlashId] = useState<string | null>(() => (tabOfRequirement(focusRequirementId) ? focusRequirementId ?? null : null));

  // Mở từ link của báo cáo: cuộn tới thẻ đó một lần rồi tắt viền sáng.
  useEffect(() => {
    if (!flashId) return;
    document.querySelector(`[data-req="${CSS.escape(flashId)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const timer = window.setTimeout(() => setFlashId(null), FLASH_MS);
    return () => window.clearTimeout(timer);
  }, [flashId]);
  const flash = (requirementId: string) => (flashId === requirementId ? ' ring-2 ring-primary-500' : '');
  const [ownTextOpen, setOwnTextOpen] = useState<string | null>(null);
  const [ownText, setOwnText] = useState<Record<string, string>>({});
  const tab = chosenTab ?? defaultTab(groups);
  const countOf: Record<TaskTab, number> = { CONFIRM: groups.confirm.length, ADD: groups.add.length, LEARN: groups.learn.length };
  const tabLabel = (id: PanelTab) => (id === 'JD' ? t('cv.task.tab.JD') : t(`cv.task.tab.${id}`, { count: countOf[id] }));

  const renderConfirm = (insert: TailoredCvInsert) => {
    const busy = busyRequirement === insert.requirementId;
    return (
      <li
        key={insert.requirementId}
        data-req={insert.requirementId}
        className={`p-4 rounded-2xl border border-line bg-surface space-y-2${flash(insert.requirementId)}`}
      >
        <div className="flex items-start justify-between gap-2">
          <p className="font-semibold text-sm text-fg">{insert.requirementLabel}</p>
          {insert.estimatedGain > 0 && (
            <span className="flex-shrink-0 px-2 py-0.5 rounded-md text-xs font-bold bg-emerald-500/15 text-emerald-700">
              +{insert.estimatedGain}
            </span>
          )}
        </div>
        <p className="text-xs font-semibold text-fg-muted">{t(`intake.necessity.${insert.necessity}`)}</p>
        <p className="text-sm text-fg-soft">
          {t('cv.suggest.confirmQuestion', {
            skill: insert.skillName ? `“${insert.skillName}”` : t('cv.suggest.thisRequirement'),
          })}
        </p>
        <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={() => onConfirm(insert.requirementId, 'HAVE')} className={BTN_PRIMARY}>
            {t('cv.suggest.have')}
          </button>
          <button type="button" disabled={busy} onClick={() => onConfirm(insert.requirementId, 'NOT_HAVE')} className={BTN_GREY}>
            {t('cv.suggest.notHave')}
          </button>
        </div>
      </li>
    );
  };

  const renderAdd = (insert: TailoredCvInsert) => {
    const key = `${insert.requirementId}:${insert.actionType}`;
    const busy = busyRequirement === insert.requirementId;
    const status = statusOf(insert);
    const done = isDoneStatus(status);
    const inserted = insertedIds.has(key);
    const where = targetLabel(draft, insert, lang);
    const subject = insert.skillName || insert.requirementLabel;
    const confirmedHave = confirmationOf(gapActions, insert.requirementId) === 'HAVE';
    return (
      <li
        key={key}
        className={`p-4 rounded-2xl border space-y-2 ${done ? 'border-emerald-400/60 bg-emerald-500/5' : 'border-line bg-surface'}${flash(insert.requirementId)}`}
        data-status={status}
        data-req={insert.requirementId}
      >
        <div className="flex items-start justify-between gap-2">
          <p className="font-semibold text-sm text-fg">
            {done && <span className="text-emerald-700">✓ </span>}
            {insert.requirementLabel}
          </p>
          {insert.estimatedGain > 0 && (
            <span className="flex-shrink-0 px-2 py-0.5 rounded-md text-xs font-bold bg-emerald-500/15 text-emerald-700">
              +{insert.estimatedGain}
            </span>
          )}
        </div>
        <p className="text-xs font-semibold text-fg-muted">
          {t(TYPE_LABEL_KEY[insert.actionType])} · {t(`intake.necessity.${insert.necessity}`)}
        </p>
        {status !== 'TODO' && (
          <p role="status" className={`text-xs font-semibold ${STATUS_CLASS[status]}`}>
            {t(`cv.task.status.${status}`)}
          </p>
        )}
        {confirmedHave && (
          <p className="text-xs text-emerald-700">
            {t('fit.improve.confirmed', { subject })}{' '}
            <button
              type="button"
              disabled={busy}
              onClick={() => onConfirm(insert.requirementId, 'NOT_HAVE')}
              className="font-semibold text-fg-muted hover:underline disabled:opacity-50"
            >
              {t('fit.improve.undo')}
            </button>
          </p>
        )}
        <p className="text-sm text-fg bg-surface-2 border border-line rounded-xl px-3 py-2">{insert.text}</p>
        {insert.placeholders.length > 0 && status !== 'NEEDS_FILL' && (
          <p className="text-xs text-primary-700">{t('cv.suggest.fillPlaceholders', { list: insert.placeholders.join(', ') })}</p>
        )}
        {where && (
          <p className="text-xs text-fg-subtle">
            {t('cv.suggest.willAddTo', { where })}{' '}
            <button type="button" onClick={() => onLocate(insert)} className="font-semibold text-primary-600 hover:underline">
              {t('cv.task.locate')}
            </button>
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy || !insert.target} onClick={() => onInsert(insert)} className={BTN_PRIMARY}>
            {inserted ? t('cv.suggest.insertAgain') : t('cv.suggest.insert')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onAiRewrite(insert)}
            className={BTN_SOFT}
            title={t('cv.suggest.aiTitle')}
          >
            {busy ? t('cv.suggest.aiWriting') : t('cv.suggest.ai')}
          </button>
          <button
            type="button"
            aria-expanded={ownTextOpen === key}
            onClick={() => setOwnTextOpen((current) => (current === key ? null : key))}
            className="px-2 py-1.5 text-sm font-semibold text-fg-muted hover:text-primary-600"
          >
            {t('cv.task.ownText')}
          </button>
        </div>
        {ownTextOpen === key && (
          <div className="space-y-2">
            <textarea
              value={ownText[key] ?? ''}
              onChange={(e) => setOwnText((prev) => ({ ...prev, [key]: e.target.value }))}
              maxLength={1000}
              rows={2}
              placeholder={t('fit.improve.sourcePlaceholder')}
              className="w-full px-3 py-2 rounded-xl border border-line text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/25"
            />
            <button
              type="button"
              disabled={busy || !(ownText[key] ?? '').trim()}
              onClick={() => onAiRewrite(insert, ownText[key])}
              className={BTN_SOFT}
            >
              {busy ? t('cv.suggest.aiWriting') : t('cv.task.ownTextSubmit')}
            </button>
          </div>
        )}
      </li>
    );
  };

  const renderLearn = (task: LearnTask) => {
    const busy = busyRequirement === task.requirementId;
    return (
      <li
        key={task.requirementId}
        data-req={task.requirementId}
        className={`p-4 rounded-2xl border border-line bg-surface space-y-2${flash(task.requirementId)}`}
      >
        <p className="font-semibold text-sm text-fg">{task.label}</p>
        <p className="text-xs font-semibold text-fg-muted">{t(`intake.necessity.${task.necessity}`)}</p>
        <p className="text-sm text-fg-muted">{t(learnReasonKey(task))}</p>
        <button
          type="button"
          disabled={busy}
          onClick={() => onConfirm(task.requirementId, 'HAVE')}
          className="text-xs font-semibold text-primary-600 hover:underline disabled:opacity-50"
        >
          {t('fit.improve.changeMind', { subject: task.label })}
        </button>
      </li>
    );
  };

  const emptyKey: Record<TaskTab, MessageKey> = {
    CONFIRM: 'cv.task.empty.CONFIRM',
    ADD: 'cv.suggest.empty',
    LEARN: 'cv.task.empty.LEARN',
  };

  return (
    <div className="space-y-3">
      <div role="tablist" aria-label={t('cv.task.title')} className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-surface-3">
        {TABS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`task-tab-${id}`}
            aria-selected={tab === id}
            aria-controls="task-panel"
            onClick={() => setChosenTab(id)}
            className={`px-2 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
              tab === id ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg'
            }`}
          >
            {tabLabel(id)}
          </button>
        ))}
      </div>
      <div id="task-panel" role="tabpanel" aria-labelledby={`task-tab-${tab}`} className="space-y-3">
        {tab === 'JD' ? (
          jdPanel
        ) : (
          <>
        <p className="text-xs text-fg-muted">{t(`cv.task.hint.${tab}`)}</p>
        {countOf[tab] === 0 ? (
          <p className="text-sm text-fg-muted italic">{t(emptyKey[tab])}</p>
        ) : (
          <ul className="space-y-3">
            {tab === 'CONFIRM' && groups.confirm.map(renderConfirm)}
            {tab === 'ADD' && groups.add.map(renderAdd)}
            {tab === 'LEARN' && groups.learn.map(renderLearn)}
          </ul>
        )}
          </>
        )}
      </div>
    </div>
  );
};
