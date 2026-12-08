// Tác dụng: Xuất CV ra DOCX (thư viện `docx`, nạp động), bố cục 1 cột thân thiện ATS.
import type { CvContactInfo, TailoredCvDraft, TailoredCvEntry } from '../../types/intake';
import { cleanLines, contactLine } from './draftOps';
import { getLanguage, type Lang } from '../../i18n/languageStore';
import { translate } from '../../i18n/translate';

// Single-column, ATS-friendly layout: plain headings, real bullet lists, no tables/columns/images.
// The `docx` library is loaded on demand so it does not weigh on the rest of the app.
// Tieu de muc (Tom tat, Ky nang...) theo ngon ngu giao dien luc xuat (F-13).
export async function buildCvDocx(draft: TailoredCvDraft, contact: CvContactInfo, lang: Lang = getLanguage()): Promise<Blob> {
  const { AlignmentType, BorderStyle, Document, HeadingLevel, Packer, Paragraph, TextRun } = await import('docx');

  const FONT = 'Calibri';
  const children: InstanceType<typeof Paragraph>[] = [];

  const heading = (text: string) =>
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 240, after: 80 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '999999', space: 2 } },
        children: [new TextRun({ text: text.toUpperCase(), bold: true, size: 24, font: FONT })],
      })
    );
  const text = (value: string, opts: { bold?: boolean; italics?: boolean; size?: number } = {}) =>
    children.push(new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: value, font: FONT, size: 21, ...opts })] }));
  const bullet = (value: string) =>
    children.push(
      new Paragraph({ bullet: { level: 0 }, spacing: { after: 40 }, children: [new TextRun({ text: value, font: FONT, size: 21 })] })
    );

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: contact.fullName.trim() || translate(lang, 'cv.fullNamePlaceholder'), bold: true, size: 36, font: FONT })],
    })
  );
  if (draft.headline.trim()) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: draft.headline.trim(), size: 24, font: FONT })],
      })
    );
  }
  const line = contactLine(contact);
  if (line) {
    children.push(
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [new TextRun({ text: line, size: 20, font: FONT })] })
    );
  }

  if (draft.summary.trim()) {
    heading(translate(lang, 'cv.section.summary'));
    text(draft.summary.trim());
  }
  const skills = cleanLines(draft.skills);
  if (skills.length) {
    heading(translate(lang, 'cv.section.skills'));
    text(skills.join(', '));
  }

  const entries = (title: string, list: TailoredCvEntry[]) => {
    const visible = list.filter((e) => e.title.trim() || cleanLines(e.bullets).length);
    if (!visible.length) return;
    heading(title);
    for (const entry of visible) {
      const head = [entry.title.trim(), entry.subtitle.trim()].filter(Boolean).join(' — ');
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 40 },
          children: [
            new TextRun({ text: head, bold: true, font: FONT, size: 22 }),
            ...(entry.period.trim() ? [new TextRun({ text: `  (${entry.period.trim()})`, font: FONT, size: 20 })] : []),
          ],
        })
      );
      const tech = cleanLines(entry.technologies);
      if (tech.length) text(translate(lang, 'cv.technologiesLine', { list: tech.join(', ') }), { italics: true, size: 20 });
      cleanLines(entry.bullets).forEach(bullet);
    }
  };
  entries(translate(lang, 'cv.section.experiences'), draft.experiences);
  entries(translate(lang, 'cv.section.projects'), draft.projects);

  const list = (title: string, values: string[]) => {
    const clean = cleanLines(values);
    if (!clean.length) return;
    heading(title);
    clean.forEach(bullet);
  };
  list(translate(lang, 'cv.section.achievements'), draft.achievements);
  list(translate(lang, 'cv.section.educations'), draft.educations);
  list(translate(lang, 'cv.section.certifications'), draft.certifications);
  list(translate(lang, 'cv.section.languages'), draft.languages);

  const doc = new Document({
    creator: 'ME AI Interview',
    title: contact.fullName.trim() || 'CV',
    sections: [{ properties: { page: { margin: { top: 720, bottom: 720, left: 900, right: 900 } } }, children }],
  });
  return Packer.toBlob(doc);
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
