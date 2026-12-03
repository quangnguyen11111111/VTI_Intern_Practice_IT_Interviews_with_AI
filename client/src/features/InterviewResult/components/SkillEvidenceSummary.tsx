// Tác dụng: Khối "Đối chiếu với CV" trên trang kết quả (F-03): kỹ năng CV ghi nhưng buổi này chưa thể hiện
//   được, và kỹ năng bạn thể hiện nhưng CV chưa ghi. Server tính 0 token; không có dữ liệu thì ẩn.
import React from 'react';
import type { SkillEvidence, SkillEvidenceItem } from '../../InterviewRoom/types';

interface Props {
  evidence: SkillEvidence | null | undefined;
  language: 'vi' | 'en';
}

const SkillChips: React.FC<{ items: SkillEvidenceItem[]; language: 'vi' | 'en'; tone: 'warn' | 'good' }> = ({ items, language, tone }) => (
  <ul className="flex flex-wrap gap-2">
    {items.map((item) => (
      <li
        key={item.skillId}
        className={`px-3 py-1 rounded-lg text-sm font-semibold ${
          tone === 'warn' ? 'bg-amber-500/15 text-amber-700' : 'bg-emerald-500/15 text-emerald-700'
        }`}
      >
        {item.name[language] || item.name.en}
      </li>
    ))}
  </ul>
);

export const SkillEvidenceSummary: React.FC<Props> = ({ evidence, language }) => {
  if (!evidence || (evidence.notShown.length === 0 && evidence.hidden.length === 0)) return null;
  const vi = language === 'vi';
  return (
    <div className="bg-surface rounded-3xl p-6 shadow-sm border border-line" data-testid="skill-evidence-summary">
      <h3 className="text-xl font-bold text-fg mb-1">{vi ? 'Đối chiếu với CV' : 'Compared with your CV'}</h3>
      <p className="text-sm text-fg-muted mb-5">
        {vi
          ? 'Đối chiếu tự động theo từ khoá và độ đầy đủ của câu trả lời, chỉ để gợi ý; không phải kết luận bạn nói sai CV.'
          : 'Automatic keyword and completeness check, for guidance only; it does not mean your CV is wrong.'}
      </p>
      {evidence.notShown.length > 0 && (
        <div className="mb-4" data-testid="skill-evidence-not-shown">
          <div className="text-sm font-bold text-fg-soft mb-2">
            {vi ? 'CV có ghi nhưng buổi này bạn chưa thể hiện được' : 'On your CV but not demonstrated in this interview'}
          </div>
          <SkillChips items={evidence.notShown} language={language} tone="warn" />
          <p className="text-xs text-fg-subtle mt-2">
            {vi
              ? 'Đã có câu hỏi về kỹ năng này nhưng chưa câu trả lời nào đủ ý. Nên ôn lại, hoặc chuẩn bị ví dụ cụ thể từ dự án.'
              : 'You were asked about it but no answer covered enough. Review it or prepare a concrete project example.'}
          </p>
        </div>
      )}
      {evidence.hidden.length > 0 && (
        <div data-testid="skill-evidence-hidden">
          <div className="text-sm font-bold text-fg-soft mb-2">
            {vi ? 'Bạn thể hiện được nhưng CV chưa ghi' : 'Demonstrated but missing from your CV'}
          </div>
          <SkillChips items={evidence.hidden} language={language} tone="good" />
          <p className="text-xs text-fg-subtle mt-2">
            {vi ? 'Nếu bạn thực sự đã dùng, cân nhắc thêm vào CV.' : 'If you have really used it, consider adding it to your CV.'}
          </p>
        </div>
      )}
    </div>
  );
};
