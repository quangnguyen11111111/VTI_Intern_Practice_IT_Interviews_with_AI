// Tác dụng: Kiểm thử làm sạch / che thông tin cá nhân trong CV.
import { describe, expect, it } from 'vitest';
import { CvSanitizer } from '../../src/services/intake/CvSanitizer';

const sanitizer = new CvSanitizer();

describe('CvSanitizer', () => {
  it('removes the contact header block (name/email/phone) while keeping the rest intact', () => {
    const text = [
      'Nguyen Van A',
      'Email: nguyenvana@example.com',
      'Phone: 0901234567',
      '',
      'Ky nang',
      'Node.js, MongoDB, Docker',
    ].join('\n');
    const { text: sanitized } = sanitizer.sanitize(text);
    expect(sanitized).not.toContain('nguyenvana@example.com');
    expect(sanitized).not.toContain('0901234567');
    expect(sanitized).toContain('Ky nang');
    expect(sanitized).toContain('Node.js, MongoDB, Docker');
  });

  it('labels GitHub/LinkedIn URLs instead of blanking them, preserving the portfolio signal', () => {
    const text = 'Portfolio: https://github.com/octocat/hello-world and https://linkedin.com/in/octocat';
    const { text: sanitized } = sanitizer.sanitize(text);
    expect(sanitized).toContain('[GITHUB_REPO]');
    expect(sanitized).toContain('[LINKEDIN]');
    expect(sanitized).not.toContain('github.com/octocat');
  });

  it('keeps a Skills section intact (does not redact it as a contact line)', () => {
    const text = 'Kinh nghiem\nDeveloper 2020-2023\n\nSkills\nJavaScript, React, Node.js, SQL';
    const { text: sanitized } = sanitizer.sanitize(text);
    expect(sanitized).toContain('JavaScript, React, Node.js, SQL');
  });

  it('merges a sentence broken mid-line by the PDF extractor', () => {
    const text = 'Built a backend service that\nhandles millions of requests per day.';
    const { text: sanitized } = sanitizer.sanitize(text);
    expect(sanitized).toContain('Built a backend service that handles millions of requests per day.');
  });

  it('strips bullet/icon glyphs', () => {
    const text = '• Node.js\n▪ MongoDB\n➢ Docker';
    const { text: sanitized } = sanitizer.sanitize(text);
    expect(sanitized).not.toMatch(/[•▪➢]/);
  });
});

describe('CvSanitizer — P1 edge cases', () => {
  it('keeps a Skills section that immediately follows the Email: line (no blank-line separator)', () => {
    const text = [
      'Nguyen Van A',
      'Email: nguyenvana@example.com',
      'Skills',
      'JavaScript, React, Node.js, SQL, Docker',
      'Experience',
      'Backend Developer 2020-2023',
    ].join('\n');
    const { text: sanitized } = sanitizer.sanitize(text);
    expect(sanitized).not.toContain('nguyenvana@example.com');
    expect(sanitized).toContain('Skills');
    expect(sanitized).toContain('JavaScript, React, Node.js, SQL, Docker');
  });

  it('keeps a bare GitHub profile link labeled instead of blanked', () => {
    const text = 'GitHub: https://github.com/octocat';
    const { text: sanitized } = sanitizer.sanitize(text);
    expect(sanitized).toContain('[GITHUB_PROFILE]');
    expect(sanitized).not.toContain('github.com/octocat');
  });
});

describe('CvSanitizer — truncation under the input size limit', () => {
  it('leaves text under the limit completely untouched by truncation', () => {
    const text = 'Skills\nJavaScript, React';
    const { text: sanitized } = sanitizer.sanitize(text);
    expect(sanitized).toBe(text);
  });

  it('drops a low-priority section (Hobbies) first when the document is over budget but fits after dropping it', () => {
    const skillsLine = 'React, Node.js, Docker, MongoDB skills.'; // short, non-heading line (<=40 chars)
    const skills = `Skills\n${Array(249).fill(skillsLine).join('\n')}`; // ~9.97k chars
    const hobbiesLine = 'Reading, chess, hiking fun.';
    const hobbies = `Hobbies\n${Array(150).fill(hobbiesLine).join('\n')}`; // ~4.2k chars, pushes total over the 10k limit
    const text = `${skills}\n${hobbies}`;
    // Sanity: the low-priority section alone pushes us over the limit, but dropping it keeps us under.
    expect(text.length, 'total must exceed the limit').toBeGreaterThan(10000);
    expect(skills.length, 'skills section alone must still fit once hobbies is dropped').toBeLessThanOrEqual(10000);

    const { text: sanitized } = sanitizer.sanitize(text);
    expect(sanitized).not.toContain('chess');
    expect(sanitized).toContain('React, Node.js, Docker');
  });

  it('hard-truncates from the end once even the non-low-priority sections exceed the limit', () => {
    const skills = `Skills\n${'JavaScript, React, Node.js, MongoDB, Docker, Git. '.repeat(400)}`;
    const text = `${skills}\nEducation\n${'Irrelevant padding text here. '.repeat(400)}`;
    expect(text.length).toBeGreaterThan(10000);

    const { text: sanitized } = sanitizer.sanitize(text);
    expect(sanitized.length).toBeLessThanOrEqual(10000);
    expect(sanitized).toContain('JavaScript, React');
  });
});
