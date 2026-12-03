// Tác dụng: Kiểm thử khối "Đối chiếu với CV" (F-03): hiện hai nhóm kỹ năng theo ngôn ngữ, có ghi chú "chỉ để gợi ý";
//   không có dữ liệu / cả hai nhóm rỗng thì ẩn.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { SkillEvidenceSummary } from './SkillEvidenceSummary';

afterEach(cleanup);

const evidence = {
  notShown: [{ skillId: 'r', name: { en: 'Redis', vi: 'Redis' } }],
  hidden: [{ skillId: 's', name: { en: 'Schema design', vi: 'Thiết kế schema' } }],
};

describe('SkillEvidenceSummary', () => {
  it('hiện kỹ năng CV ghi nhưng chưa thể hiện và kỹ năng thể hiện nhưng CV chưa ghi', () => {
    render(<SkillEvidenceSummary evidence={evidence} language="vi" />);
    expect(screen.getByTestId('skill-evidence-not-shown').textContent).toContain('Redis');
    expect(screen.getByTestId('skill-evidence-hidden').textContent).toContain('Thiết kế schema');
    expect(screen.getByTestId('skill-evidence-summary').textContent).toContain('chỉ để gợi ý');
  });

  it('chỉ có một nhóm → chỉ hiện nhóm đó; tiếng Anh dùng tên en', () => {
    render(<SkillEvidenceSummary evidence={{ notShown: [], hidden: evidence.hidden }} language="en" />);
    expect(screen.queryByTestId('skill-evidence-not-shown')).toBeNull();
    expect(screen.getByTestId('skill-evidence-hidden').textContent).toContain('Schema design');
  });

  it('không có dữ liệu hoặc cả hai nhóm rỗng → ẩn', () => {
    const { rerender } = render(<SkillEvidenceSummary evidence={null} language="vi" />);
    expect(screen.queryByTestId('skill-evidence-summary')).toBeNull();
    rerender(<SkillEvidenceSummary evidence={{ notShown: [], hidden: [] }} language="vi" />);
    expect(screen.queryByTestId('skill-evidence-summary')).toBeNull();
  });
});
