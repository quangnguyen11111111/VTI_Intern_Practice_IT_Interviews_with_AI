// Tác dụng: Kiểm thử hàm thuần của câu đề xuất trong CV (tách / ghép gạch đầu dòng, sửa / xoá, dọn câu không còn).
import { describe, expect, it } from 'vitest';
import {
  countPending,
  hasPlaceholder,
  applySuggestion,
  mergeNormal,
  prunePending,
  removeBullet,
  replaceBullet,
  splitBullets,
  type PendingSuggestion,
} from './pendingSuggestions';
import type { TailoredCvDraft } from '../../types/intake';

const docker: PendingSuggestion = { requirementId: 'REQ-03', actionType: 'SURFACE', text: 'Dùng Docker để [mô tả]' };
const aws: PendingSuggestion = { requirementId: 'REQ-08', actionType: 'SURFACE', text: 'Dùng AWS RDS cho dịch vụ thanh toán' };

const draftWith = (bullets: string[]): TailoredCvDraft => ({
  headline: '',
  summary: '',
  skills: [],
  achievements: [],
  experiences: [{ title: 'Dev', subtitle: '', period: '', technologies: [], bullets }],
  projects: [],
  educations: [],
  certifications: [],
  languages: [],
});

describe('splitBullets / mergeNormal', () => {
  it('separates suggested lines from the normal ones, keeping their positions', () => {
    const result = splitBullets(['Xây API', 'Dùng Docker để [mô tả] ', 'Viết test'], [docker]);
    expect(result.normal).toEqual(['Xây API', 'Viết test']);
    expect(result.pending).toEqual([{ index: 1, text: 'Dùng Docker để [mô tả] ', suggestion: docker }]);
  });

  it('matches one line per suggestion, so a duplicate line stays normal', () => {
    const result = splitBullets([docker.text, docker.text], [docker]);
    expect(result.pending).toHaveLength(1);
    expect(result.normal).toEqual([docker.text]);
  });

  it('keeps the box when the user clears the suggestion to retype it', () => {
    const cleared = { ...docker, text: '' };
    expect(splitBullets(['Xây API', ''], [cleared]).pending.map((p) => p.index)).toEqual([1]);
  });

  it('puts suggestions back after the normal lines the user edited', () => {
    expect(mergeNormal(['Xây API', docker.text], [docker], ['Xây REST API', 'Viết test'])).toEqual([
      'Xây REST API',
      'Viết test',
      docker.text,
    ]);
  });
});

describe('mergeNormal keeps a rewritten line where the original was (MATCH-2 bước 4)', () => {
  it('fills normal slots in order and leaves the suggestion at its index', () => {
    const rewritten = { ...aws, replaces: 'Dùng RDS' };
    expect(mergeNormal(['Xây API', aws.text, 'Viết test'], [rewritten], ['Xây REST API', 'Viết unit test'])).toEqual([
      'Xây REST API',
      aws.text,
      'Viết unit test',
    ]);
    // Xoá một dòng thường: ô thừa bị bỏ; thêm dòng: chèn sau dòng thường cuối.
    expect(mergeNormal(['Xây API', aws.text, 'Viết test'], [rewritten], ['Xây API'])).toEqual(['Xây API', aws.text]);
    expect(mergeNormal(['Xây API', aws.text], [rewritten], ['Xây API', 'Mới'])).toEqual(['Xây API', 'Mới', aws.text]);
  });
});

describe('applySuggestion', () => {
  it('replaces the original line in place when it is still there, and reports it', () => {
    const result = applySuggestion(draftWith(['Xây API', 'Dùng RDS']), { kind: 'EXPERIENCE', index: 0 }, aws.text, ' Dùng RDS ');
    expect(result.draft.experiences[0].bullets).toEqual(['Xây API', aws.text]);
    expect(result.replaced).toBe('Dùng RDS');
  });

  it('appends when there is no original (or it was edited away), falling back to the first entry', () => {
    const draft = draftWith(['a']);
    const result = applySuggestion(draft, { kind: 'EXPERIENCE', index: 5 }, docker.text, 'không còn');
    expect(result.draft.experiences[0].bullets).toEqual(['a', docker.text]);
    expect(result.replaced).toBeUndefined();
    expect(draft.experiences[0].bullets).toEqual(['a']);
    expect(applySuggestion(draft, { kind: 'PROJECT', index: 0 }, docker.text).draft).toBe(draft);
  });
});

describe('replaceBullet / removeBullet', () => {
  it('changes or deletes exactly one bullet of one entry', () => {
    const draft = draftWith(['a', 'b', 'c']);
    expect(replaceBullet(draft, 'experiences', 0, 1, 'B').experiences[0].bullets).toEqual(['a', 'B', 'c']);
    expect(removeBullet(draft, 'experiences', 0, 1).experiences[0].bullets).toEqual(['a', 'c']);
    expect(draft.experiences[0].bullets).toEqual(['a', 'b', 'c']);
  });
});

describe('prunePending / countPending', () => {
  it('drops suggestions whose line is no longer in the draft and counts the rest', () => {
    const draft = draftWith(['Xây API', aws.text]);
    expect(prunePending([docker, aws], draft)).toEqual([aws]);
    expect(countPending([docker, aws], draft)).toBe(1);
  });
});

describe('hasPlaceholder', () => {
  it('treats [..] as a blank but not the server contact mask [REDACTED]', () => {
    expect(hasPlaceholder('Giảm [x]% lỗi')).toBe(true);
    expect(hasPlaceholder('Liên hệ [REDACTED]')).toBe(false);
    expect(hasPlaceholder('Giảm 30% lỗi')).toBe(false);
  });
});
