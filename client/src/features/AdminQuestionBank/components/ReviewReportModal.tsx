// Tác dụng: Hộp thoại hiển thị kết quả AI rà soát chất lượng câu hỏi.
import React from 'react';
import type { QuestionReviewReport, ReviewSeverity } from '../types';
import type { MessageKey } from '../../../i18n/messages/vi';
import { useT } from '../../../i18n/translate';

interface ReviewReportModalProps {
  report: QuestionReviewReport | null;
  onClose: () => void;
}

const severityClass: Record<ReviewSeverity, string> = {
  BLOCKER: 'bg-red-500/15 text-red-700',
  WARNING: 'bg-amber-500/15 text-amber-700',
  INFO: 'bg-surface-3 text-fg-muted',
};

// F-13 đợt 4: nhãn là KEY từ điển; nội dung findings/disclaimer do server sinh nên giữ nguyên.
const recommendationLabelKey: Record<QuestionReviewReport['recommendation'], MessageKey> = {
  APPROVE_SUGGESTED: 'admin.qb.review.APPROVE_SUGGESTED',
  NEEDS_CHANGES: 'admin.qb.review.NEEDS_CHANGES',
  REJECT_SUGGESTED: 'admin.qb.review.REJECT_SUGGESTED',
};

export const ReviewReportModal: React.FC<ReviewReportModalProps> = ({ report, onClose }) => {
  const { t } = useT();
  if (!report) return null;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-surface rounded-lg shadow-xl w-full max-w-lg mx-4 p-6">
        <h2 className="text-lg font-bold text-fg mb-1">{t('admin.qb.reviewTitle')}</h2>
        <p className="text-xs text-fg-muted mb-4">{report.disclaimer}</p>

        <div className="mb-3">
          <span className="px-2 py-1 rounded-full text-xs font-medium bg-primary-500/15 text-primary-700">
            {t(recommendationLabelKey[report.recommendation])}
          </span>
        </div>

        <div className="space-y-2 max-h-[50vh] overflow-y-auto">
          {report.findings.map((finding, index) => (
            <div key={index} className="border border-line rounded-md p-3 flex items-start gap-2">
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${severityClass[finding.severity]}`}>
                {finding.severity}
              </span>
              <div>
                <p className="text-sm font-medium text-fg">
                  {finding.label} {finding.passed ? '✓' : '✗'}
                </p>
                <p className="text-xs text-fg-muted">{finding.message}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-end mt-5 pt-4 border-t border-line">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700"
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
