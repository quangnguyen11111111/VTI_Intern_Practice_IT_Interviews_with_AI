// Tác dụng: Xoá thông tin liên hệ/PII, cắt độ dài trước khi gửi AI.
import { INPUT_LIMITS } from '../ai/prompt-security';

const CONTROL_AND_INVISIBLE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f​-‏‪-‮⁦-⁩]/g;
const BULLET_CHARS = /[•▪●○◦➢➤■-]/g;

const EMAIL_PHONE_REGEX =
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|(?:\+?\d[\s().-]?){9,}/gi;

const CONTACT_LABEL_LINE =
  /^.*(?:e-?mail|phone|telephone|điện thoại|địa chỉ|address|contact|liên hệ)\s*[:：].*$/gim;
// Only short lines are treated as a pure contact line; on a long line (e.g. a PDF whose text came out
// without line breaks) just the label and its value are redacted so the rest of the CV survives.
const CONTACT_LINE_MAX = 200;
const CONTACT_LABEL_SPAN =
  /(?:e-?mail|phone|telephone|điện thoại|sđt|địa chỉ|address|contact|liên hệ)\s*[:：]\s*[^|\n]{0,80}?(?=\s*(?:\||\n|$))/gi;

const GITHUB_REPO = /https?:\/\/(?:www\.)?github\.com\/([\w-]+)\/([\w.-]+)\/?\S*/gi;
const GITHUB_PROFILE = /https?:\/\/(?:www\.)?github\.com\/([\w-]+)\/?(?:\s|$)/gi;
const LINKEDIN = /https?:\/\/(?:www\.)?linkedin\.com\/\S+/gi;
const GENERIC_URL = /https?:\/\/\S+|www\.\S+/gi;

const LOW_PRIORITY_HEADINGS = [
  'so thich', 'hobby', 'hobbies', 'interest', 'interests',
  'nguoi tham chieu', 'reference', 'references',
];
const HIGH_PRIORITY_HEADINGS = [
  'ky nang', 'skills', 'technical skills',
  'kinh nghiem', 'experience', 'work experience',
  'du an', 'projects',
];
const ALL_HEADINGS = [...HIGH_PRIORITY_HEADINGS, ...LOW_PRIORITY_HEADINGS, 'hoc van', 'education', 'chung chi', 'certifications'];

function stripDiacriticsLower(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function isHeadingLine(line: string): string | null {
  const normalized = stripDiacriticsLower(line.trim()).replace(/[:：].*$/, '').trim();
  if (normalized.length === 0 || normalized.length > 40) return null;
  return ALL_HEADINGS.find((h) => normalized === h) ?? null;
}

function mergeBrokenLines(text: string): string {
  const lines = text.split('\n');
  const merged: string[] = [];
  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const prev = merged[merged.length - 1];
    const endsMidSentence = prev !== undefined && prev.length > 0 && !/[.!?:;,)"'”]\s*$/.test(prev);
    const continuesLowercase = /^[a-zà-ỹ]/.test(line.trimStart());
    if (endsMidSentence && continuesLowercase && prev.trim().length > 0) {
      merged[merged.length - 1] = `${prev} ${line.trim()}`;
    } else {
      merged.push(line);
    }
  }
  return merged.join('\n');
}

function removeContactHeaderBlock(text: string): string {
  const lines = text.split('\n');
  const headLines = Math.min(5, lines.length);
  const keep = lines.map((line, index) => {
    if (index < headLines && line.length <= CONTACT_LINE_MAX && (EMAIL_PHONE_REGEX.test(line) || CONTACT_LABEL_LINE.test(line))) {
      EMAIL_PHONE_REGEX.lastIndex = 0;
      CONTACT_LABEL_LINE.lastIndex = 0;
      return null;
    }
    EMAIL_PHONE_REGEX.lastIndex = 0;
    CONTACT_LABEL_LINE.lastIndex = 0;
    return line;
  });
  return keep.filter((line) => line !== null).join('\n');
}

function labelUrls(text: string): string {
  return text
    .replace(GITHUB_REPO, '[GITHUB_REPO]')
    .replace(GITHUB_PROFILE, '[GITHUB_PROFILE] ')
    .replace(LINKEDIN, '[LINKEDIN]')
    .replace(GENERIC_URL, '[URL]');
}

function truncatePreservingSections(text: string, limit: number): string {
  if (text.length <= limit) return text;

  const lines = text.split('\n');
  type Section = { heading: string | null; priority: 'low' | 'normal'; lines: string[] };
  const sections: Section[] = [{ heading: null, priority: 'normal', lines: [] }];

  for (const line of lines) {
    const heading = isHeadingLine(line);
    if (heading) {
      sections.push({
        heading,
        priority: LOW_PRIORITY_HEADINGS.includes(heading) ? 'low' : 'normal',
        lines: [line],
      });
    } else {
      sections[sections.length - 1].lines.push(line);
    }
  }

  let kept = sections.filter((s) => s.priority !== 'low');
  let result = kept.map((s) => s.lines.join('\n')).join('\n');
  if (result.length <= limit) return result;

  // Still over budget: hard-truncate from the end, which keeps the earliest
  // sections (Skills/Experience/Projects are conventionally listed before
  // Education/Certifications on most CV templates).
  return result.slice(0, limit);
}

export interface CvSanitizeResult {
  text: string;
}

/** Masks e-mail addresses and phone numbers inside user-written CV text (tailored CV drafts). */
export function redactContacts(text: string): string {
  EMAIL_PHONE_REGEX.lastIndex = 0;
  return text.replace(EMAIL_PHONE_REGEX, '[REDACTED]');
}

export class CvSanitizer {
  sanitize(rawText: string): CvSanitizeResult {
    let text = rawText.normalize('NFKC').replace(CONTROL_AND_INVISIBLE, '');
    text = text.replace(BULLET_CHARS, '');
    text = mergeBrokenLines(text);
    text = removeContactHeaderBlock(text);
    text = labelUrls(text);
    text = text.replace(EMAIL_PHONE_REGEX, '[REDACTED]');
    text = text
      .split('\n')
      .map((line) => {
        CONTACT_LABEL_LINE.lastIndex = 0;
        if (line.length <= CONTACT_LINE_MAX) return line.replace(CONTACT_LABEL_LINE, '[REDACTED]');
        return line.replace(CONTACT_LABEL_SPAN, '[REDACTED]');
      })
      .join('\n');
    text = truncatePreservingSections(text, INPUT_LIMITS.document);
    return { text: text.trim() };
  }
}
