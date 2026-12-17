// Tác dụng: Thanh trên cùng màn hình đối chiếu (MATCH-2): tên vị trí, MỘT con số độ khớp (cập nhật sau mỗi lần tự lưu)
//   trên thanh có vạch mục tiêu (ngưỡng mức "Rất phù hợp" của FitPolicy), phần tăng nhờ sửa CV, số yêu cầu đã có,
//   trạng thái lưu, nút tải CV (DOCX / PDF) và "Luyện phỏng vấn".
import React from 'react';
import type { TailoredCvProjection } from '../../types/intake';
import type { SaveStatus } from '../TailoredCv/useTailoredCv';
import { useT, type MessageKey } from '../../i18n/translate';

interface MatchHeaderProps {
  jobTitle: string;
  projection: TailoredCvProjection;
  doneCount: number;
  totalCount: number;
  /** Số câu đề xuất chưa Giữ / Bỏ: chưa tính vào điểm. */
  pendingCount: number;
  saveStatus: SaveStatus;
  isExporting: boolean;
  isStartingPractice: boolean;
  onDownloadDocx: () => void;
  onDownloadPdf: () => void;
  onPractice: () => void;
}

const SAVE_LABEL_KEY: Record<SaveStatus, MessageKey> = {
  idle: 'cv.save.idle',
  dirty: 'cv.save.dirty',
  saving: 'cv.save.saving',
  saved: 'cv.save.saved',
  error: 'cv.save.error',
};

const clamp = (n: number) => Math.max(0, Math.min(100, n));

export const MatchHeader: React.FC<MatchHeaderProps> = ({
  jobTitle,
  projection,
  doneCount,
  totalCount,
  pendingCount,
  saveStatus,
  isExporting,
  isStartingPractice,
  onDownloadDocx,
  onDownloadPdf,
  onPractice,
}) => {
  const { t } = useT();
  const gain = projection.score - projection.baseScore;
  const reached = projection.score >= projection.targetScore;

  return (
    <header className="p-4 sm:p-5 rounded-3xl border border-line bg-surface/95 backdrop-blur shadow-sm flex flex-col lg:flex-row lg:items-center gap-4">
      <div className="flex-1 min-w-0">
        <h1 className="text-xl sm:text-2xl font-extrabold text-fg truncate">{jobTitle}</h1>
        <p className="text-xs text-fg-subtle">
          {t('fit.ws.reqProgress', { done: doneCount, total: totalCount })} · {t(SAVE_LABEL_KEY[saveStatus])}
        </p>
      </div>

      <div className="w-full lg:w-96 space-y-1" data-testid="match-score" title={t('fit.scoreDisclaimer')}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-semibold text-fg-muted">{t('fit.ws.matchLabel')}</span>
          <span>
            <strong className={`text-3xl font-extrabold ${reached ? 'text-emerald-600' : 'text-fg'}`}>{projection.score}</strong>
            <span className="text-sm text-fg-subtle">/100</span>
            {gain > 0 && <strong className="ml-2 text-sm text-emerald-600">{t('fit.ws.gainSinceEdit', { gain })}</strong>}
          </span>
        </div>
        <div
          className="relative h-3 rounded-full bg-surface-3"
          role="img"
          aria-label={t('fit.ws.scoreAria', { score: projection.score, target: projection.targetScore, base: projection.baseScore })}
        >
          <div className="absolute inset-y-0 left-0 rounded-full bg-emerald-500" style={{ width: `${clamp(projection.score)}%` }} />
          <div className="absolute inset-y-0 left-0 rounded-full bg-fg-muted" style={{ width: `${clamp(projection.baseScore)}%` }} />
          {/* Vạch mục tiêu */}
          <div className="absolute -top-1 -bottom-1 w-0.5 bg-fg" style={{ left: `${clamp(projection.targetScore)}%` }} />
        </div>
        <p className="text-xs text-fg-subtle">
          {reached ? t('fit.ws.targetReached') : t('fit.ws.target', { target: projection.targetScore })}
        </p>
        {pendingCount > 0 && (
          <p className="text-xs font-semibold text-primary-700" data-testid="pending-not-scored">
            {t('fit.ws.pendingNotScored', { count: pendingCount })}
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onDownloadDocx}
          disabled={isExporting}
          className="px-4 py-2.5 rounded-xl text-sm font-bold text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-60"
        >
          {isExporting ? t('cv.page.exporting') : t('cv.page.downloadDocx')}
        </button>
        <button
          type="button"
          onClick={onDownloadPdf}
          className="px-4 py-2.5 rounded-xl text-sm font-bold text-primary-700 bg-primary-500/15 border border-primary-400/30 hover:bg-primary-500/25"
        >
          {t('cv.page.downloadPdf')}
        </button>
        <button
          type="button"
          onClick={onPractice}
          disabled={isStartingPractice}
          className="px-4 py-2.5 rounded-xl text-sm font-bold text-fg-soft bg-surface-3 hover:bg-surface-4 disabled:opacity-60"
        >
          {isStartingPractice ? t('fit.view.preparing') : t('fit.ws.practice')}
        </button>
      </div>
    </header>
  );
};
