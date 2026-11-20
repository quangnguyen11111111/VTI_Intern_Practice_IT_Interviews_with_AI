// Tác dụng: Hộp thoại hiển thị kết quả AI rà soát chất lượng câu hỏi.
import React from 'react';
import type { QuestionReviewReport, ReviewSeverity } from '../types';

interface ReviewReportModalProps {
  report: QuestionReviewReport | null;
  onClose: () => void;
}

const severityClass: Record<ReviewSeverity, string> = {
  BLOCKER: 'bg-red-500/15 text-red-700',
  WARNING: 'bg-amber-500/15 text-amber-700',
  INFO: 'bg-surface-3 text-fg-muted',
};

const recommendationLabel: Record<QuestionReviewReport['recommendation'], string> = {
  APPROVE_SUGGESTED: 'Gợi ý: có thể duyệt',
  NEEDS_CHANGES: 'Gợi ý: cần sửa trước khi duyệt',
  REJECT_SUGGESTED: 'Gợi ý: nên từ chối',
};

export const ReviewReportModal: React.FC<ReviewReportModalProps> = ({ report, onClose }) => {
  if (!report) return null;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-surface rounded-lg shadow-xl w-full max-w-lg mx-4 p-6">
        <h2 className="text-lg font-bold text-fg mb-1">Kết quả kiểm duyệt AI</h2>
        <p className="text-xs text-fg-muted mb-4">{report.disclaimer}</p>

        <div className="mb-3">
          <span className="px-2 py-1 rounded-full text-xs font-medium bg-primary-500/15 text-primary-700">
            {recommendationLabel[report.recommendation]}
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
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
