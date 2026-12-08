// Tác dụng: Nút "Kết thúc buổi" trong phòng phỏng vấn (M2) + hộp xác nhận: bỏ phiên (không chấm) hoặc, với phiên hội
//   thoại đã trả lời ≥ 2 câu chính, kết thúc sớm và chấm phần đã trả lời. Gọi POST /interviews/:id/abandon.
import React, { useState } from 'react';
import { interviewApi, type AbandonSessionResult } from '../../../services/api/interviewApi';
import { localizeThrownError } from '../../../i18n/errorMessages';

// Khop MIN_MAIN_ANSWERS_FOR_EARLY_EVALUATION o backend (domain/interview/constants.ts).
export const MIN_MAIN_ANSWERS_FOR_EARLY_EVALUATION = 2;

interface Props {
  sessionId: string;
  version: number;
  lang: 'vi' | 'en';
  // Phien hoi thoai moi co lua chon "cham phan da tra loi"; null = phien bai thi.
  mainAnswered: number | null;
  disabled?: boolean;
  onDone: (result: AbandonSessionResult) => void;
}

const text = {
  vi: {
    open: 'Kết thúc buổi',
    title: 'Kết thúc buổi phỏng vấn?',
    body: 'Bỏ phiên thì buổi này không có điểm và không mở lại được. Lượt phỏng vấn trong ngày đã dùng không được hoàn lại.',
    early: (n: number) => `Bạn đã trả lời ${n} câu chính. Có thể chấm phần đã trả lời: điểm chỉ tính trên các câu đó và không đưa vào thống kê xu hướng.`,
    tooFew: `Cần trả lời ít nhất ${MIN_MAIN_ANSWERS_FOR_EARLY_EVALUATION} câu chính để chấm phần đã trả lời.`,
    evaluate: 'Chấm phần đã trả lời',
    drop: 'Bỏ phiên, không chấm',
    cancel: 'Tiếp tục phỏng vấn',
    failed: 'Không kết thúc được phiên. Vui lòng thử lại.',
  },
  en: {
    open: 'End interview',
    title: 'End this interview?',
    body: 'Abandoning means no score and the session cannot be reopened. The daily interview quota already used is not refunded.',
    early: (n: number) => `You answered ${n} main question(s). You can have them graded: the score covers only those answers and is excluded from trend analytics.`,
    tooFew: `Answer at least ${MIN_MAIN_ANSWERS_FOR_EARLY_EVALUATION} main questions to have them graded.`,
    evaluate: 'Grade what I answered',
    drop: 'Abandon without grading',
    cancel: 'Keep going',
    failed: 'Could not end the session. Please try again.',
  },
};

export const AbandonSessionControl: React.FC<Props> = ({ sessionId, version, lang, mainAnswered, disabled, onDone }) => {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = text[lang];
  const canEvaluate = mainAnswered !== null && mainAnswered >= MIN_MAIN_ANSWERS_FOR_EARLY_EVALUATION;

  const submit = async (evaluateAnswered: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const result = await interviewApi.abandonSession(sessionId, version, evaluateAnswered);
      setOpen(false);
      onDone(result);
    } catch (err) {
      setError(localizeThrownError(err, lang) ?? t.failed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        data-testid="abandon-open"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className="px-3 py-1.5 rounded-lg border border-line text-xs font-bold text-fg-muted hover:text-red-700 hover:border-red-500/40 disabled:opacity-50"
      >
        {t.open}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="presentation">
          <div role="dialog" aria-modal="true" aria-labelledby="abandon-title" className="bg-surface rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4">
            <h2 id="abandon-title" className="text-lg font-bold text-fg">{t.title}</h2>
            <p className="text-sm text-fg-muted">{t.body}</p>
            {mainAnswered !== null && (
              <p data-testid="abandon-early-note" className="text-sm text-fg-soft">
                {canEvaluate ? t.early(mainAnswered) : t.tooFew}
              </p>
            )}
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <div className="flex flex-col gap-2">
              {canEvaluate && (
                <button
                  type="button"
                  data-testid="abandon-evaluate"
                  disabled={busy}
                  onClick={() => void submit(true)}
                  className="px-4 py-2.5 rounded-xl bg-primary-600 text-white font-semibold disabled:opacity-60"
                >
                  {t.evaluate}
                </button>
              )}
              <button
                type="button"
                data-testid="abandon-drop"
                disabled={busy}
                onClick={() => void submit(false)}
                className="px-4 py-2.5 rounded-xl border border-red-500/40 text-red-700 font-semibold disabled:opacity-60"
              >
                {t.drop}
              </button>
              <button
                type="button"
                data-testid="abandon-cancel"
                disabled={busy}
                onClick={() => setOpen(false)}
                className="px-4 py-2.5 rounded-xl text-fg-muted font-semibold"
              >
                {t.cancel}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
