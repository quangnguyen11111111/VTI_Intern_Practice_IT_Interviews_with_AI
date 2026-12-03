// Tác dụng: Kiểm thử chia CV theo mục (cv-sections.ts) và cách bản LEXICAL chọn nguồn kỹ năng (F-05).
import { describe, expect, it } from 'vitest';
import { lexicalSkillSource, splitCvBySection } from '../../src/services/intake/cv-sections';

const sectionOf = (text: string, needle: string) =>
  splitCvBySection(text).lines.find((l) => l.text.includes(needle))?.section;

describe('splitCvBySection', () => {
  const CV = [
    'Nguyễn Văn A - Backend Developer',
    'Kinh nghiệm làm việc',
    'Backend Developer tại ABC (2022-2024). Xây dựng API bằng Node.js.',
    'Dự án cá nhân',
    'Shop online: React, Redux',
    'Kỹ năng sử dụng: Docker, Redis',
    'KỸ NĂNG',
    'Kubernetes, Go',
    'Học vấn',
    'Đại học Bách Khoa',
    'Chứng chỉ',
    'AWS Certified Cloud Practitioner',
  ].join('\n');

  it('mỗi dòng thuộc mục của tiêu đề gần nhất phía trên (tiêu đề viết hoa / có dấu vẫn nhận)', () => {
    const { hasHeadings } = splitCvBySection(CV);
    expect(hasHeadings).toBe(true);
    expect(sectionOf(CV, 'Nguyễn Văn A')).toBe('OTHER');
    expect(sectionOf(CV, 'Xây dựng API')).toBe('EXPERIENCE');
    expect(sectionOf(CV, 'Shop online')).toBe('PROJECT');
    expect(sectionOf(CV, 'Kubernetes, Go')).toBe('SKILLS');
    expect(sectionOf(CV, 'Đại học')).toBe('EDUCATION');
    expect(sectionOf(CV, 'AWS Certified')).toBe('CERT');
  });

  it('"Kỹ năng sử dụng: ..." trong một dự án vẫn thuộc dự án, không mở mục Kỹ năng', () => {
    expect(sectionOf(CV, 'Kỹ năng sử dụng')).toBe('PROJECT');
  });

  it('"Kỹ năng: ..." trơn ngay sau mục kinh nghiệm vẫn mở mục Kỹ năng (không lách được bằng cách viết một dòng)', () => {
    const text = 'Kinh nghiệm\nThực tập tại ABC (2023).\nKỹ năng: Docker, Kubernetes, Redis';
    expect(sectionOf(text, 'Docker')).toBe('SKILLS');
  });

  it('mục Mục tiêu / Giới thiệu là OTHER (lời tự giới thiệu, không phải bằng chứng)', () => {
    const text = 'Mục tiêu nghề nghiệp\nTrở thành chuyên gia Docker.\nKinh nghiệm\nLàm Node.js tại ABC.';
    expect(sectionOf(text, 'chuyên gia Docker')).toBe('OTHER');
    expect(sectionOf(text, 'Làm Node.js')).toBe('EXPERIENCE');
  });

  it('không nhận ra tiêu đề nào → hasHeadings = false', () => {
    const result = splitCvBySection('Nguyễn Văn A\nNode.js, MongoDB\nLàm việc tại ABC 2022-2024');
    expect(result.hasHeadings).toBe(false);
    expect(result.lines.every((l) => l.section === 'OTHER')).toBe(true);
  });
});

describe('lexicalSkillSource', () => {
  it('chọn mục có bằng chứng mạnh nhất: Kinh nghiệm > Dự án > Học vấn > Chứng chỉ', () => {
    expect(lexicalSkillSource(new Set(['SKILLS', 'EXPERIENCE', 'PROJECT']), true)).toBe('EXPERIENCE');
    expect(lexicalSkillSource(new Set(['SKILLS', 'PROJECT']), true)).toBe('PROJECT');
    expect(lexicalSkillSource(new Set(['EDUCATION', 'CERT']), true)).toBe('EDUCATION');
    expect(lexicalSkillSource(new Set(['CERT']), true)).toBe('CERT');
  });

  it('chỉ ở mục Kỹ năng hoặc phần giới thiệu → SKILL_SECTION (chỉ được liệt kê)', () => {
    expect(lexicalSkillSource(new Set(['SKILLS']), true)).toBe('SKILL_SECTION');
    expect(lexicalSkillSource(new Set(['OTHER']), true)).toBe('SKILL_SECTION');
  });

  it('CV không có tiêu đề mục → không biết → EXPERIENCE (không phạt)', () => {
    expect(lexicalSkillSource(new Set(['OTHER']), false)).toBe('EXPERIENCE');
  });
});
