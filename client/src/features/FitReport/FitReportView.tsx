import React, { useState } from 'react';
import { FIT_BAND_LABEL, skillRefId, skillRefLabel } from '../../types/intake';
import type { FitAssessment, FitBand, IFitBreakdownItem, JobRequirementProfile, NecessityLevel } from '../../types/intake';
import { CvImprovementPanel } from './CvImprovementPanel';
import { FitComparisonPanel } from './FitComparisonPanel';

interface FitReportViewProps {
  assessment: FitAssessment;
  jobProfile: JobRequirementProfile | null;
  onAcknowledge?: () => void;
  isAcknowledging?: boolean;
  onDownloadPdf?: () => void;
  /** Called with the updated assessment after a CV-tailoring confirmation. */
  onAssessmentChange?: (assessment: FitAssessment) => void;
}

const STATUS_BADGE: Record<IFitBreakdownItem['status'], { icon: string; className: string; label: string }> = {
  MET: { icon: '✅', className: 'bg-emerald-50 border-emerald-200 text-emerald-700', label: 'Đã đạt' },
  PARTIAL: { icon: '⚠️', className: 'bg-amber-50 border-amber-200 text-amber-700', label: 'Có nhưng thiếu bằng chứng' },
  WEAK_EVIDENCE: { icon: '⚠️', className: 'bg-amber-50 border-amber-200 text-amber-700', label: 'Có nhưng thiếu bằng chứng' },
  MISSING: { icon: '❌', className: 'bg-rose-50 border-rose-200 text-rose-700', label: 'Còn thiếu' },
  UNVERIFIABLE: { icon: '❔', className: 'bg-slate-50 border-slate-200 text-slate-600', label: 'Chưa kiểm chứng được từ CV' },
};

const SEVERITY_BADGE: Record<string, string> = {
  HIGH: 'bg-rose-100 text-rose-700',
  MEDIUM: 'bg-amber-100 text-amber-700',
  LOW: 'bg-slate-100 text-slate-600',
};

// Tailwind's class scanner needs full literal class names, so these can't be
// built with `text-${color}-500` string interpolation -- keep one static
// entry per band instead.
const BAND_STYLES: Record<FitBand, { badge: string; ring: string }> = {
  STRONG: { badge: 'bg-emerald-100 text-emerald-700', ring: 'text-emerald-500' },
  MODERATE: { badge: 'bg-indigo-100 text-indigo-700', ring: 'text-indigo-500' },
  STRETCH: { badge: 'bg-amber-100 text-amber-700', ring: 'text-amber-500' },
  MISMATCH: { badge: 'bg-rose-100 text-rose-700', ring: 'text-rose-500' },
};

function countByNecessity(jobProfile: JobRequirementProfile | null, necessity: NecessityLevel, breakdown: IFitBreakdownItem[]) {
  if (!jobProfile) return { total: 0, met: 0 };
  const idsForNecessity = new Set(jobProfile.requirements.filter((r) => r.necessity === necessity).map((r) => r.id));
  const total = idsForNecessity.size;
  const met = breakdown.filter((item) => idsForNecessity.has(item.requirementId) && item.status === 'MET').length;
  return { total, met };
}

export const FitReportView: React.FC<FitReportViewProps> = ({
  assessment: assessmentProp,
  jobProfile,
  onAcknowledge,
  isAcknowledging,
  onDownloadPdf,
  onAssessmentChange,
}) => {
  // Without a parent handler, keep confirmation updates locally so the panel still reflects them.
  const [localAssessment, setLocalAssessment] = useState<FitAssessment | null>(null);
  const assessment =
    !onAssessmentChange && localAssessment?._id === assessmentProp._id ? localAssessment : assessmentProp;
  const handleAssessmentChange = onAssessmentChange ?? setLocalAssessment;
  const reqMap = new Map((jobProfile?.requirements ?? []).map((r) => [r.id, r]));
  const must = countByNecessity(jobProfile, 'MUST', assessment.breakdown);
  const nice = countByNecessity(jobProfile, 'NICE', assessment.breakdown);
  const bandInfo = FIT_BAND_LABEL[assessment.band];
  const bandStyle = BAND_STYLES[assessment.band];

  const missingMustRequirements = assessment.breakdown.filter((item) => {
    const req = reqMap.get(item.requirementId);
    return req?.necessity === 'MUST' && item.status !== 'MET';
  });

  const columns: Array<{ key: IFitBreakdownItem['status'][]; title: string; icon: string }> = [
    { key: ['MET'], title: 'Đã đạt', icon: '✅' },
    { key: ['PARTIAL', 'WEAK_EVIDENCE'], title: 'Có nhưng thiếu bằng chứng', icon: '⚠️' },
    { key: ['MISSING', 'UNVERIFIABLE'], title: 'Còn thiếu / chưa kiểm chứng', icon: '❌' },
  ];

  return (
    <div className="space-y-8 print:space-y-4" id="fit-report-printable">
      {assessment.degradedInputs && (
        <div className="p-4 rounded-2xl border-2 border-amber-300 bg-amber-50 flex items-start gap-3" role="alert">
          <span className="text-xl leading-none">⚠️</span>
          <p className="text-sm text-amber-800">
            <span className="font-semibold">Độ chính xác bị giảm:</span> hệ thống AI tạm thời không khả dụng nên CV
            hoặc JD được phân tích bằng chế độ dự phòng (trích xuất từ khóa đơn giản). Hãy xem xét kỹ các mục dưới
            đây và cân nhắc thử lại sau để có kết quả chính xác hơn.
          </p>
        </div>
      )}
      {assessment.previousAssessmentId && <FitComparisonPanel assessmentId={assessment._id} />}

      {missingMustRequirements.length > 0 && (
        <div className="p-5 rounded-2xl border-2 border-rose-200 bg-rose-50">
          <h3 className="font-bold text-rose-700 flex items-center gap-2">
            <span>❌</span> Yêu cầu bắt buộc chưa đạt ({missingMustRequirements.length})
          </h3>
          <ul className="mt-3 space-y-1.5">
            {missingMustRequirements.map((item) => {
              const req = reqMap.get(item.requirementId);
              return (
                <li key={item.requirementId} className="text-sm text-rose-800">
                  <span className="font-semibold">{req?.rawLabel ?? item.requirementId}</span>
                  {' — '}
                  {STATUS_BADGE[item.status].label.toLowerCase()}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-center gap-6 p-6 rounded-3xl border border-slate-100 bg-gradient-to-br from-slate-50 to-white">
        <div className="relative w-32 h-32 flex-shrink-0">
          <svg viewBox="0 0 120 120" className="w-32 h-32 -rotate-90">
            <circle cx="60" cy="60" r="52" fill="none" stroke="#e2e8f0" strokeWidth="12" />
            <circle
              cx="60"
              cy="60"
              r="52"
              fill="none"
              stroke="currentColor"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={`${(assessment.score / 100) * 2 * Math.PI * 52} ${2 * Math.PI * 52}`}
              className={bandStyle.ring}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-3xl font-extrabold text-slate-800">{Math.round(assessment.score)}</span>
            <span className="text-xs text-slate-400">/100</span>
          </div>
        </div>
        <div className="text-center sm:text-left">
          <span className={`inline-block px-3 py-1 rounded-full text-sm font-bold ${bandStyle.badge}`}>
            {bandInfo.title}
          </span>
          <p className="mt-2 text-slate-600 max-w-xl">
            Đây là <strong>độ phù hợp ước tính của thông tin trong CV so với JD</strong>, không phải lời đánh giá cuối cùng về năng lực
            của bạn. Bạn đạt{' '}
            <strong>
              {must.met}/{must.total}
            </strong>{' '}
            yêu cầu <strong>BẮT BUỘC</strong> và{' '}
            <strong>
              {nice.met}/{nice.total}
            </strong>{' '}
            yêu cầu <strong>NÊN CÓ</strong>.
            {assessment.hasBlocker && ' Có yêu cầu bắt buộc trọng số cao đang thiếu, nên xếp loại đã bị hạ một bậc.'}
          </p>
        </div>
      </div>

      <div>
        <h3 className="font-bold text-slate-800 mb-3">Chi tiết đối chiếu theo từng yêu cầu</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {columns.map((column) => {
            const items = assessment.breakdown.filter((item) => column.key.includes(item.status));
            return (
              <div key={column.title} className="rounded-2xl border border-slate-100 bg-white p-4">
                <h4 className="font-semibold text-slate-700 mb-3 flex items-center gap-2">
                  <span>{column.icon}</span> {column.title} ({items.length})
                </h4>
                <ul className="space-y-2">
                  {items.map((item) => {
                    const req = reqMap.get(item.requirementId);
                    const badge = STATUS_BADGE[item.status];
                    return (
                      <li key={item.requirementId} className={`text-sm px-3 py-2 rounded-xl border ${badge.className}`}>
                        <p className="font-semibold">{req?.rawLabel ?? item.requirementId}</p>
                        {item.matchedSkillId && (
                          <p className="text-xs opacity-80">Khớp với: {skillRefLabel(item.matchedSkillId, skillRefId(item.matchedSkillId) ?? '')}</p>
                        )}
                      </li>
                    );
                  })}
                  {items.length === 0 && <li className="text-sm text-slate-400 italic">Không có mục nào</li>}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      <div className="print:hidden">
        <CvImprovementPanel
          key={assessment._id}
          assessment={assessment}
          jobProfile={jobProfile}
          onAssessmentChange={handleAssessmentChange}
        />
      </div>

      {assessment.cvFindings.length > 0 && (
        <div>
          <h3 className="font-bold text-slate-800 mb-3">CV của bạn cần sửa</h3>
          <ul className="space-y-2">
            {assessment.cvFindings.map((finding) => (
              <li key={finding.ruleId} className="p-4 rounded-2xl border border-slate-100 bg-white flex items-start gap-3">
                <span className={`text-xs font-bold px-2 py-1 rounded-md flex-shrink-0 ${SEVERITY_BADGE[finding.severity]}`}>
                  {finding.severity}
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-700">{finding.message}</p>
                  <p className="text-sm text-slate-500 mt-0.5">{finding.suggestion}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {assessment.learningPlan.length > 0 && (
        <div>
          <h3 className="font-bold text-slate-800 mb-3">Bạn cần học thêm</h3>
          <div className="flex flex-wrap gap-2.5">
            {assessment.learningPlan.map((item) => (
              <span
                key={skillRefId(item.skillId) ?? item.priority}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100"
              >
                {skillRefLabel(item.skillId, 'Kỹ năng')} · {item.priority === 'High' ? 'Ưu tiên cao' : item.priority === 'Medium' ? 'Ưu tiên vừa' : 'Ưu tiên thấp'}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3 print:hidden">
        <button
          type="button"
          onClick={onDownloadPdf ?? (() => window.print())}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3M4 4h16v6H4V4zm0 10h16v6H4v-6z" />
          </svg>
          Tải báo cáo (PDF)
        </button>
      </div>

      {onAcknowledge && (
        <div className="p-5 rounded-2xl border-2 border-indigo-100 bg-indigo-50/50 print:hidden">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(assessment.acknowledgedAt)}
              disabled={Boolean(assessment.acknowledgedAt) || isAcknowledging}
              onChange={onAcknowledge}
              className="mt-1 h-5 w-5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span className="text-sm font-semibold text-slate-700">
              Tôi đã đọc báo cáo độ phù hợp này.{' '}
              {assessment.acknowledgedAt ? (
                <span className="text-emerald-600">Đã xác nhận — có thể tiếp tục.</span>
              ) : (
                <span className="text-slate-500">Xác nhận để mở khóa bước tiếp theo.</span>
              )}
            </span>
          </label>
        </div>
      )}
    </div>
  );
};
