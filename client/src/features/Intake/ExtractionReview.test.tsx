// Tác dụng: Kiểm thử bảng duyệt kỹ năng CV: kỹ năng AI ghi nhưng không thấy trong chữ CV (H3, textVerified false)
//   có nhãn cảnh báo; kỹ năng đã kiểm hoặc hồ sơ cũ (null) thì không.
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ExtractionReview } from './ExtractionReview';
import type { CandidateProfile, ICandidateSkill } from '../../types/intake';

const skill = (name: string, textVerified: boolean | null | undefined): ICandidateSkill => ({
  skillId: { _id: `id-${name}`, name } as unknown as ICandidateSkill['skillId'],
  evidence: 'INFERRED',
  source: 'EXPERIENCE',
  yearsUsed: null,
  lastUsedYear: null,
  strength: 0.3,
  mentions: 1,
  textVerified,
});

const profile = (skills: ICandidateSkill[]) =>
  ({
    _id: 'p1',
    userId: 'u1',
    label: 'CV',
    sourceHash: 'h',
    sourceFormat: 'PDF',
    parseQuality: {},
    totalYears: null,
    hasPortfolioLink: false,
    seniorityGuess: null,
    targetRoleIds: [],
    skills,
    experiences: [],
    projects: [],
    educations: [],
    certifications: [],
    cvQuality: { score: 100, findings: [] },
    unmappedTerms: [],
    extractorVersion: 'x',
    extractionMode: 'AI',
    status: 'ACTIVE',
    createdAt: '',
    updatedAt: '',
  }) as unknown as CandidateProfile;

describe('ExtractionReview (CV): cảnh báo kỹ năng không có trong CV', () => {
  it('chỉ kỹ năng textVerified === false có nhãn "Không thấy trong CV"', () => {
    render(
      <ExtractionReview
        kind="CV"
        profile={profile([skill('Kubernetes', false), skill('React', true), skill('Docker', null), skill('Git', undefined)])}
        onConfirm={() => undefined}
        isSaving={false}
      />
    );
    expect(screen.getAllByText('Không thấy trong CV')).toHaveLength(1);
    const row = screen.getAllByRole('row').find((tr) => tr.textContent?.includes('Kubernetes'));
    expect(row?.textContent).toContain('Không thấy trong CV');
  });
});
