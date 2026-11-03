import React, { useState } from 'react';
import { fitApi } from '../../services/api/fitApi';
import { FIT_BAND_LABEL, skillRefLabel } from '../../types/intake';
import type {
  ConfirmationAnswer,
  FitAssessment,
  GapActionType,
  IGapAction,
  IGapLocation,
  IRewriteSuggestion,
  JobRequirementProfile,
  RewriteActionType,
} from '../../types/intake';

interface CvImprovementPanelProps {
  assessment: FitAssessment;
  jobProfile: JobRequirementProfile | null;
  onAssessmentChange: (assessment: FitAssessment) => void;
}

const TYPE_INFO: Record<GapActionType, { title: string; hint: string; className: string }> = {
  SURFACE: {
    title: 'Thể hiện rõ hơn',
    hint: 'CV chưa cho thấy bạn đã thực sự dùng nó ở đâu. Nêu rõ trong kinh nghiệm/dự án cụ thể.',
    className: 'bg-amber-100 text-amber-700',
  },
  RENAME: {
    title: 'Dùng đúng tên JD',
    hint: 'CV ghi một tên gần đúng. Dùng đúng cách JD gọi để nhà tuyển dụng và hệ thống lọc CV nhận ra ngay.',
    className: 'bg-indigo-100 text-indigo-700',
  },
  QUANTIFY: {
    title: 'Bổ sung số liệu',
    hint: 'Kinh nghiệm này dùng kỹ năng bắt buộc nhưng chưa có kết quả đo được.',
    className: 'bg-sky-100 text-sky-700',
  },
  CONFIRM: {
    title: 'Cần bạn xác nhận',
    hint: 'CV chưa cho thấy yêu cầu này. Hệ thống chỉ gợi ý thêm vào CV khi bạn xác nhận mình thực sự có.',
    className: 'bg-rose-100 text-rose-700',
  },
  LEARN: {
    title: 'Cần học thêm',
    hint: 'Không thêm vào CV điều bạn chưa có. Đây là phần nên học và luyện phỏng vấn.',
    className: 'bg-slate-200 text-slate-700',
  },
};

const REASON_HINT: Record<string, string> = {
  YEARS_SHORT: 'CV ghi số năm ít hơn JD yêu cầu. Nếu thực tế bạn có nhiều hơn, hãy xác nhận để ghi rõ.',
  RELATED_ONLY: 'CV có kỹ năng/ngành liên quan, nhưng chưa đúng thứ JD yêu cầu.',
  UNVERIFIABLE_SOFT: 'Kỹ năng mềm không kiểm chứng được từ CV. Hãy thể hiện qua thành tích hoặc tình huống cụ thể.',
  UNMAPPED_SKILL: 'Hệ thống chưa nhận diện được yêu cầu này trong CV.',
  YEARS_UNKNOWN: 'CV chưa ghi rõ tổng số năm kinh nghiệm.',
  TEXT_MATCH_ONLY: 'CV có nhắc tới nhưng chưa có bằng chứng sử dụng cụ thể.',
};

const NECESSITY_LABEL: Record<IGapAction['necessity'], string> = { MUST: 'Bắt buộc', NICE: 'Nên có', PLUS: 'Điểm cộng' };
const LOCATION_LABEL: Record<IGapLocation['kind'], string> = {
  EXPERIENCE: 'Kinh nghiệm',
  PROJECT: 'Dự án',
  SKILL_SECTION: 'Mục Kỹ năng',
};
const REWRITABLE: ReadonlySet<GapActionType> = new Set(['SURFACE', 'RENAME', 'QUANTIFY']);
const IMPROVE_TYPES: GapActionType[] = ['SURFACE', 'RENAME', 'QUANTIFY'];

const keyOf = (requirementId: string, type: string) => `${requirementId}:${type}`;

export const CvImprovementPanel: React.FC<CvImprovementPanelProps> = ({ assessment, jobProfile, onAssessmentChange }) => {
  const reqMap = new Map((jobProfile?.requirements ?? []).map((r) => [r.id, r]));
  const actions = assessment.gapActions ?? [];
  const [suggestions, setSuggestions] = useState<Record<string, IRewriteSuggestion>>(() =>
    Object.fromEntries((assessment.rewriteSuggestions ?? []).map((s) => [keyOf(s.requirementId, s.actionType), s]))
  );
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (actions.length === 0) return null;

  const improve = actions.filter((a) => IMPROVE_TYPES.includes(a.type));
  const missing = actions.filter((a) => !IMPROVE_TYPES.includes(a.type));

  const confirm = async (action: IGapAction, answer: ConfirmationAnswer) => {
    const key = keyOf(action.requirementId, action.type);
    setBusyKey(key);
    setError(null);
    try {
      onAssessmentChange(await fitApi.confirmRequirement(assessment._id, action.requirementId, answer));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể ghi nhận xác nhận.');
    } finally {
      setBusyKey(null);
    }
  };

  const requestRewrite = async (action: IGapAction) => {
    const key = keyOf(action.requirementId, action.type);
    setBusyKey(key);
    setError(null);
    try {
      const suggestion = await fitApi.suggestRewrite(assessment._id, action.requirementId, {
        actionType: action.type as RewriteActionType,
        sourceText: drafts[key],
      });
      setSuggestions((prev) => ({ ...prev, [key]: suggestion }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo gợi ý chỉnh sửa.');
    } finally {
      setBusyKey(null);
    }
  };

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((current) => (current === key ? null : current)), 1500);
    } catch {
      // Clipboard can be blocked (http / permissions); the text stays visible to copy by hand.
    }
  };

  const renderAction = (action: IGapAction) => {
    const key = keyOf(action.requirementId, action.type);
    const info = TYPE_INFO[action.type];
    const requirement = reqMap.get(action.requirementId);
    const skillName = action.targetSkillId ? skillRefLabel(action.targetSkillId, '') : '';
    const subject = skillName || requirement?.rawLabel || action.requirementId;
    const suggestion = suggestions[key];
    const isBusy = busyKey === key;
    const reasonHint = REASON_HINT[action.reasonCode];

    return (
      <li key={key} className="p-4 rounded-2xl border border-slate-100 bg-white space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-semibold text-slate-800">{requirement?.rawLabel ?? action.requirementId}</p>
            <div className="mt-1 flex flex-wrap gap-1.5 text-xs font-bold">
              <span className={`px-2 py-0.5 rounded-md ${info.className}`}>{info.title}</span>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">{NECESSITY_LABEL[action.necessity]}</span>
            </div>
          </div>
          {action.estimatedGain > 0 && (
            <span
              className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-100"
              title="Điểm tối đa nếu yêu cầu này được thể hiện đầy đủ trong CV (tính lại bằng cùng công thức)"
            >
              tối đa +{action.estimatedGain} điểm → {action.projectedScore} ({FIT_BAND_LABEL[action.projectedBand].title})
            </span>
          )}
        </div>

        <p className="text-sm text-slate-600">{reasonHint ?? info.hint}</p>

        {action.locations.length > 0 && (
          <p className="text-xs text-slate-500">
            Vị trí trong CV:{' '}
            {action.locations.map((l) => `${LOCATION_LABEL[l.kind]}${l.kind === 'SKILL_SECTION' ? '' : ` “${l.title}”`}`).join(', ')}
          </p>
        )}

        {action.type === 'CONFIRM' && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-slate-700">Bạn có thực sự có/đã dùng “{subject}” không?</span>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void confirm(action, 'HAVE')}
              className="px-3 py-1.5 rounded-lg text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
            >
              Có
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void confirm(action, 'NOT_HAVE')}
              className="px-3 py-1.5 rounded-lg text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50"
            >
              Không
            </button>
          </div>
        )}

        {action.type === 'LEARN' && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void confirm(action, 'HAVE')}
            className="text-xs font-semibold text-indigo-600 hover:underline disabled:opacity-50"
          >
            Đổi ý: thực ra tôi có “{subject}”
          </button>
        )}

        {REWRITABLE.has(action.type) && (
          <div className="space-y-2">
            {action.confirmation === 'HAVE' && (
              <p className="text-xs text-emerald-700">
                Bạn đã xác nhận có “{subject}”.{' '}
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void confirm(action, 'NOT_HAVE')}
                  className="font-semibold text-slate-500 hover:underline disabled:opacity-50"
                >
                  Hoàn tác
                </button>
              </p>
            )}
            <textarea
              value={drafts[key] ?? ''}
              onChange={(e) => setDrafts((prev) => ({ ...prev, [key]: e.target.value }))}
              maxLength={1000}
              rows={2}
              placeholder="(Không bắt buộc) Dán câu trong CV bạn muốn sửa để nhận gợi ý sát hơn"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void requestRewrite(action)}
              className="px-4 py-2 rounded-xl text-sm font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 disabled:opacity-50"
            >
              {isBusy ? 'Đang tạo gợi ý...' : suggestion ? 'Gợi ý lại' : 'Gợi ý cách viết'}
            </button>
          </div>
        )}

        {suggestion && REWRITABLE.has(action.type) && (
          <div className="space-y-2">
            {suggestion.mode === 'TEMPLATE' && (
              <p className="text-xs text-amber-700">
                Đây là câu mẫu để bạn tự điền (AI tạm không khả dụng hoặc gợi ý của AI không vượt qua bước kiểm tra).
              </p>
            )}
            {suggestion.rejectedCount > 0 && (
              <p className="text-xs text-slate-500">
                Đã loại {suggestion.rejectedCount} gợi ý chứa số liệu hoặc công nghệ không có trong CV của bạn.
              </p>
            )}
            {suggestion.items.map((item, index) => {
              const itemKey = `${key}:${index}`;
              return (
                <div key={itemKey} className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5">
                  {item.original && (
                    <p className="text-xs text-slate-400 line-through decoration-slate-300">{item.original}</p>
                  )}
                  <p className="text-sm font-medium text-slate-800">{item.suggested}</p>
                  {item.rationale && <p className="text-xs text-slate-500">{item.rationale}</p>}
                  {item.placeholders.length > 0 && (
                    <p className="text-xs text-indigo-700">Hãy thay {item.placeholders.join(', ')} bằng thông tin thật của bạn.</p>
                  )}
                  <button
                    type="button"
                    onClick={() => void copy(itemKey, item.suggested)}
                    className="text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    {copiedKey === itemKey ? 'Đã sao chép' : 'Sao chép'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-bold text-slate-800">Gợi ý chỉnh CV theo JD này</h3>
        <p className="text-sm text-slate-500 mt-1">
          Điểm chỉ thay đổi khi bạn sửa CV rồi tải lên lại. Số “+điểm” là mức tối đa nếu mục đó được thể hiện đầy đủ; các mục
          không cộng dồn tuyệt đối.
        </p>
      </div>
      {error && <div className="p-3 rounded-xl bg-red-50 border border-red-100 text-sm text-red-600">{error}</div>}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <h4 className="font-semibold text-slate-700 mb-2">✍️ Cần thể hiện rõ hơn ({improve.length})</h4>
          <ul className="space-y-3">
            {improve.map(renderAction)}
            {improve.length === 0 && <li className="text-sm text-slate-400 italic">Không có mục nào</li>}
          </ul>
        </div>
        <div>
          <h4 className="font-semibold text-slate-700 mb-2">❓ Còn thiếu / cần bạn xác nhận ({missing.length})</h4>
          <ul className="space-y-3">
            {missing.map(renderAction)}
            {missing.length === 0 && <li className="text-sm text-slate-400 italic">Không có mục nào</li>}
          </ul>
        </div>
      </div>
    </div>
  );
};
