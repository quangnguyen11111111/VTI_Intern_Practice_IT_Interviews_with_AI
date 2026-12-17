// Tác dụng: Các thao tác sửa bản nháp CV theo JD (chèn gợi ý, tìm chỗ [...] chưa điền, tên file, dòng liên hệ).
import type { CvContactInfo, TailoredCvDraft, TailoredCvSectionKind } from '../../types/intake';

// "[REDACTED]" is the server's contact mask, not a slot left for the user.
const PLACEHOLDER = /\[(?!REDACTED\])[^[\]]{1,40}\]/g;

export const EMPTY_CONTACT: CvContactInfo = { fullName: '', email: '', phone: '', location: '', links: '' };

export const sectionKey = (kind: TailoredCvSectionKind): 'experiences' | 'projects' =>
  kind === 'EXPERIENCE' ? 'experiences' : 'projects';

/** Appends a bullet to an experience/project; falls back to the first entry when the target is gone. */
export function insertBullet(
  draft: TailoredCvDraft,
  target: { kind: TailoredCvSectionKind; index: number },
  text: string
): TailoredCvDraft {
  const key = sectionKey(target.kind);
  const entries = draft[key];
  if (entries.length === 0) return draft;
  const index = entries[target.index] ? target.index : 0;
  return {
    ...draft,
    [key]: entries.map((entry, i) => (i === index ? { ...entry, bullets: [...entry.bullets, text] } : entry)),
  };
}

/** Distinct unfilled [placeholders] left anywhere in the draft. */
export function findPlaceholders(draft: TailoredCvDraft): string[] {
  const texts = [
    draft.headline,
    draft.summary,
    ...draft.skills,
    ...draft.achievements,
    ...[...draft.experiences, ...draft.projects].flatMap((e) => [e.title, e.subtitle, ...e.bullets]),
  ];
  return [...new Set(texts.flatMap((t) => t.match(PLACEHOLDER) ?? []))];
}

/** Lines of a textarea → list, dropping blank lines (used when exporting / counting). */
export const cleanLines = (values: string[]) => values.map((v) => v.trim()).filter(Boolean);

export function cvFileName(contact: CvContactInfo, jobTitle: string, ext: 'docx' | 'pdf'): string {
  const base = [contact.fullName || 'CV', jobTitle]
    .join(' - ')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9 -]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 80);
  return `${base || 'CV'}.${ext}`;
}

export const contactLine = (contact: CvContactInfo) =>
  [contact.email, contact.phone, contact.location, contact.links].map((v) => v.trim()).filter(Boolean).join(' · ');
