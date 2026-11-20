// Tác dụng: Danh sách gợi ý sửa CV để người dùng chấp nhận / bỏ qua.
import React from 'react';
import type { ConfirmationAnswer, TailoredCvDraft, TailoredCvInsert } from '../../types/intake';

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

const TYPE_LABEL: Record<TailoredCvInsert['actionType'], string> = {
  SURFACE: 'Thể hiện rõ hơn',
  RENAME: 'Dùng đúng tên JD',
  QUANTIFY: 'Bổ sung số liệu',
  CONFIRM: 'Cần bạn xác nhận',
};

const targetLabel = (draft: TailoredCvDraft, insert: TailoredCvInsert) => {
  if (!insert.target) return null;
  const entry = insert.target.kind === 'EXPERIENCE' ? draft.experiences[insert.target.index] : draft.projects[insert.target.index];
  if (!entry) return null;
  return `${insert.target.kind === 'EXPERIENCE' ? 'Kinh nghiệm' : 'Dự án'} “${entry.title || '(chưa đặt tên)'}”`;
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
  if (inserts.length === 0) {
    return <p className="text-sm text-fg-muted italic">CV của bạn đã thể hiện đủ các yêu cầu có thể sửa bằng cách viết lại.</p>;
  }

  return (
    <ul className="space-y-3">
      {inserts.map((insert) => {
        const key = `${insert.requirementId}:${insert.actionType}`;
        const busy = busyRequirement === insert.requirementId;
        const applied = appliedIds.includes(insert.requirementId);
        const inserted = insertedIds.has(key);
        const where = targetLabel(draft, insert);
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
              {TYPE_LABEL[insert.actionType]} · {insert.necessity === 'MUST' ? 'Bắt buộc' : insert.necessity === 'NICE' ? 'Nên có' : 'Điểm cộng'}
              {applied && <span className="text-emerald-700"> · ✓ Đã được tính điểm</span>}
            </p>

            {insert.actionType === 'CONFIRM' ? (
              <div className="space-y-2">
                <p className="text-sm text-fg-soft">
                  CV chưa nhắc tới {insert.skillName ? `“${insert.skillName}”` : 'yêu cầu này'}. Bạn có thực sự có/đã dùng không? Hệ
                  thống chỉ gợi ý viết vào CV khi bạn xác nhận.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onConfirm(insert.requirementId, 'HAVE')}
                    className="px-3 py-1.5 rounded-lg text-sm font-bold text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50"
                  >
                    Tôi có
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onConfirm(insert.requirementId, 'NOT_HAVE')}
                    className="px-3 py-1.5 rounded-lg text-sm font-bold text-fg-soft bg-surface-3 hover:bg-surface-4 disabled:opacity-50"
                  >
                    Chưa có
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="text-sm text-fg bg-surface-2 border border-line rounded-xl px-3 py-2">{insert.text}</p>
                {insert.placeholders.length > 0 && (
                  <p className="text-xs text-primary-700">
                    Sau khi thêm, hãy thay {insert.placeholders.join(', ')} bằng thông tin thật — mục chỉ được tính điểm khi không
                    còn chỗ [ ] trống.
                  </p>
                )}
                {where && <p className="text-xs text-fg-subtle">Sẽ thêm vào: {where}</p>}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy || !insert.target}
                    onClick={() => onInsert(insert)}
                    className="px-3 py-1.5 rounded-lg text-sm font-bold text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50"
                  >
                    {inserted ? 'Thêm lần nữa' : 'Thêm vào CV'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onAiRewrite(insert)}
                    className="px-3 py-1.5 rounded-lg text-sm font-semibold text-primary-700 bg-primary-500/15 border border-primary-400/30 hover:bg-primary-500/25 disabled:opacity-50"
                    title="Gọi AI viết câu sát với CV của bạn (không bịa số liệu/công nghệ)"
                  >
                    {busy ? 'Đang viết...' : 'AI viết giúp'}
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
