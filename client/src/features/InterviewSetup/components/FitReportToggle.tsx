// Tác dụng: Công tắc bật/tắt bước báo cáo độ phù hợp trong luồng chuẩn bị phỏng vấn.
import React from 'react';

interface FitReportToggleProps {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
  disabled?: boolean;
}

/**
 * Cong tac bat/tat "Bao cao do phu hop" khi tai JD va CV.
 * Tat: bo qua buoc 3, sau khi xac nhan CV di thang toi buoc chon che do.
 */
export const FitReportToggle: React.FC<FitReportToggleProps> = ({ enabled, onChange, disabled = false }) => (
  <div className="mb-8 flex items-start justify-between gap-4 p-4 rounded-2xl border-2 border-line bg-surface-2/60">
    <div>
      <p id="fit-report-toggle-label" className="text-sm font-bold text-fg">
        Đánh giá độ phù hợp giữa CV và JD
      </p>
      <p className="mt-1 text-xs text-fg-muted">
        {enabled
          ? 'Bật: sau khi tải CV, bạn sẽ xem báo cáo độ phù hợp (điểm, kỹ năng còn thiếu, gợi ý sửa CV) trước khi phỏng vấn.'
          : 'Tắt: bỏ qua báo cáo, đi thẳng tới bước chọn chế độ. Câu hỏi phỏng vấn vẫn bám theo JD và CV của bạn.'}
      </p>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-labelledby="fit-report-toggle-label"
      data-testid="fit-report-toggle"
      disabled={disabled}
      onClick={() => onChange(!enabled)}
      className={`relative flex-shrink-0 inline-flex h-7 w-12 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed ${
        enabled ? 'bg-primary-600' : 'bg-surface-3'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
          enabled ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  </div>
);
