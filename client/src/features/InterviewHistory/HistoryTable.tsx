// Tác dụng: Bảng danh sách các phiên phỏng vấn đã làm.
import type { InterviewHistoryItem, InterviewHistoryStatus } from '../../services/api/interviewApi';
import { isRetryableFailure } from './types';

interface Props {
  items: InterviewHistoryItem[];
  roleNames: Map<string, string>;
  levelNames: Map<string, string>;
  technologyNames: Map<string, string>;
  onOpen: (item: InterviewHistoryItem) => void;
}

const statusLabels: Record<InterviewHistoryStatus, string> = {
  PENDING: 'Chờ xử lý',
  GENERATING: 'Đang tạo câu hỏi',
  IN_PROGRESS: 'Đang phỏng vấn',
  EVALUATING: 'Đang đánh giá',
  COMPLETED: 'Hoàn thành',
  FAILED: 'Thất bại',
  ABANDONED: 'Đã bỏ dở',
};

const statusClasses: Record<InterviewHistoryStatus, string> = {
  PENDING: 'bg-surface-3 text-fg-soft',
  GENERATING: 'bg-primary-500/15 text-primary-700',
  IN_PROGRESS: 'bg-surface-3 text-fg-soft',
  EVALUATING: 'bg-amber-500/15 text-amber-700',
  COMPLETED: 'bg-emerald-500/15 text-emerald-700',
  FAILED: 'bg-red-500/15 text-red-700',
  ABANDONED: 'bg-surface-3 text-fg-subtle',
};

const displayName = (id: string | undefined, map: Map<string, string>) => id ? map.get(id) ?? 'Không xác định' : '—';
const formatDate = (value: string) => new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

export const HistoryTable = ({ items, roleNames, levelNames, technologyNames, onOpen }: Props) => (
  <div className="overflow-x-auto">
    <table className="min-w-[920px] w-full text-left">
      <caption className="sr-only">Lịch sử các phiên phỏng vấn</caption>
      <thead className="border-b border-line text-xs font-bold uppercase tracking-wide text-fg-muted">
        <tr>
          <th scope="col" className="px-4 py-4">Vai trò</th>
          <th scope="col" className="px-4 py-4">Cấp độ</th>
          <th scope="col" className="px-4 py-4">Công nghệ</th>
          <th scope="col" className="px-4 py-4">Điểm</th>
          <th scope="col" className="px-4 py-4">Trạng thái</th>
          <th scope="col" className="px-4 py-4">Thời gian</th>
          <th scope="col" className="px-4 py-4 text-right">Thao tác</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {items.map((item) => {
          // C1: phien FAILED do cham diem van mo duoc (xem cau tra loi + cham lai); FAILED do sinh cau hoi thi khong.
          const retryable = isRetryableFailure(item);
          // M2: phien dang lam -> "Tiep tuc" (cau tra loi da luu tren server); phien bo do -> khong mo lai duoc.
          const closed = (item.status === 'FAILED' && !retryable) || item.status === 'ABANDONED';
          const actionLabel = item.status === 'COMPLETED' ? 'Xem kết quả' : retryable ? 'Xem & chấm lại' : closed ? 'Không khả dụng' : item.status === 'IN_PROGRESS' ? 'Tiếp tục' : 'Mở phiên';
          const statusText = retryable
            ? 'Chưa chấm được'
            : item.status === 'ABANDONED' && item.abandonReason === 'INACTIVE'
              ? 'Tự đóng (quá lâu không hoạt động)'
              : item.status === 'COMPLETED' && item.endedEarly
                ? 'Hoàn thành (kết thúc sớm)'
                : statusLabels[item.status];
          return (
            <tr key={item.sessionId} className="align-top transition hover:bg-surface-2">
              <td className="px-4 py-4 font-semibold text-fg">{displayName(item.role, roleNames)}</td>
              <td className="px-4 py-4 text-fg-soft">{displayName(item.level, levelNames)}</td>
              <td className="max-w-xs px-4 py-4 text-fg-soft">
                <div className="flex flex-wrap gap-1.5">
                  {item.technologies.length ? item.technologies.map((id) => (
                    <span key={id} className="rounded-lg bg-surface-3 px-2 py-1 text-xs font-semibold text-fg-soft">{technologyNames.get(id) ?? 'Không xác định'}</span>
                  )) : <span>—</span>}
                </div>
              </td>
              <td className="px-4 py-4 font-bold text-fg">{item.score === null ? '—' : `${item.score.toFixed(1)}/10`}</td>
              <td className="px-4 py-4">
                <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${statusClasses[item.status]}`}>
                  {statusText}
                </span>
              </td>
              <td className="whitespace-nowrap px-4 py-4 text-sm text-fg-muted">{formatDate(item.createdAt)}</td>
              <td className="px-4 py-4 text-right">
                <button type="button" disabled={closed} onClick={() => onOpen(item)} className="rounded-xl border border-primary-400/30 bg-surface px-3 py-2 text-sm font-bold text-primary-700 transition hover:bg-primary-500/15 focus:outline-none focus:ring-4 focus:ring-primary-500/25 disabled:cursor-not-allowed disabled:border-line disabled:text-fg-subtle">
                  {actionLabel}
                </button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);
