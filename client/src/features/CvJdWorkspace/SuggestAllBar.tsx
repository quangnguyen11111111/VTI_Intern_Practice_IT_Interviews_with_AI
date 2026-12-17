// Tác dụng: Thanh "✨ Gợi ý sửa tất cả" trên danh sách yêu cầu (MATCH-2 bước 4): một nút gọi AI một lần cho mọi dòng
//   "Có gợi ý sửa", kèm lời giải thích (chỉ dùng thông tin có trong CV, tốn 1 lượt hạn mức) và thông báo kết quả.
import React from 'react';
import { useT } from '../../i18n/translate';

export interface SuggestAllNotice {
  /** Số câu AI vừa đưa vào CV. */
  added: number;
  /** Số yêu cầu AI không viết được câu đáng tin (giữ câu mẫu). */
  template: number;
}

interface SuggestAllBarProps {
  count: number;
  busy: boolean;
  notice: SuggestAllNotice | null;
  onRun: () => void;
}

export const SuggestAllBar: React.FC<SuggestAllBarProps> = ({ count, busy, notice, onRun }) => {
  const { t } = useT();
  if (count === 0 && !notice) return null;
  return (
    <div data-testid="suggest-all" className="p-4 rounded-2xl border border-primary-400/40 bg-primary-500/5 space-y-2">
      {count > 0 && (
        <>
          <button
            type="button"
            onClick={onRun}
            disabled={busy}
            className="w-full px-4 py-2.5 rounded-xl bg-primary-600 text-white text-sm font-bold hover:bg-primary-700 disabled:opacity-60"
          >
            {busy ? t('cv.suggestAll.busy') : t('cv.suggestAll.button', { count })}
          </button>
          <p className="text-xs text-fg-muted">{t('cv.suggestAll.hint', { count })}</p>
        </>
      )}
      {notice && (
        <p data-testid="suggest-all-notice" role="status" className="text-sm text-primary-800">
          {notice.added > 0 ? t('cv.suggestAll.done', { count: notice.added }) : t('cv.suggestAll.none')}
          {notice.added > 0 && notice.template > 0 ? ` ${t('cv.suggestAll.doneTemplate', { count: notice.template })}` : ''}
        </p>
      )}
    </div>
  );
};
