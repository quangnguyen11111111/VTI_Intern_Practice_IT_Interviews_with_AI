// Tác dụng: Bố cục in A4 của CV – thứ được in khi "Tải PDF" (`window.print()`).
import React from 'react';
import type { CvContactInfo, TailoredCvDraft, TailoredCvEntry } from '../../types/intake';
import { cleanLines, contactLine } from './draftOps';
import { useT } from '../../i18n/translate';

interface CvPreviewProps {
  draft: TailoredCvDraft;
  contact: CvContactInfo;
}

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="mt-4">
    <h2 className="text-[13px] font-bold uppercase tracking-wide border-b border-gray-400 pb-0.5 mb-1.5">{title}</h2>
    {children}
  </section>
);

const Entries: React.FC<{ title: string; entries: TailoredCvEntry[] }> = ({ title, entries }) => {
  const { t } = useT();
  const visible = entries.filter((e) => e.title.trim() || cleanLines(e.bullets).length);
  if (!visible.length) return null;
  return (
      <Section title={title}>
        {visible.map((entry, index) => (
          <div key={`${entry.title}-${index}`} className="mb-2 break-inside-avoid">
            <p className="font-bold text-[12.5px]">
              {[entry.title, entry.subtitle].filter((v) => v.trim()).join(' — ')}
              {entry.period.trim() && <span className="font-normal"> ({entry.period})</span>}
            </p>
            {cleanLines(entry.technologies).length > 0 && (
              <p className="italic text-[11.5px]">{t('cv.technologiesLine', { list: cleanLines(entry.technologies).join(', ') })}</p>
            )}
            <ul className="list-disc pl-5 text-[12px]">
              {cleanLines(entry.bullets).map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          </div>
        ))}
      </Section>
  );
};

const ListSection: React.FC<{ title: string; values: string[] }> = ({ title, values }) =>
  cleanLines(values).length ? (
    <Section title={title}>
      <ul className="list-disc pl-5 text-[12px]">
        {cleanLines(values).map((v, i) => (
          <li key={i}>{v}</li>
        ))}
      </ul>
    </Section>
  ) : null;

/** Print layout of the CV (A4, one column, black on white) — what "Tải PDF" prints. */
export const CvPreview: React.FC<CvPreviewProps> = ({ draft, contact }) => {
  const { t } = useT();
  return (
    <article className="bg-white text-black font-sans leading-snug">
      <header className="text-center">
        <h1 className="text-2xl font-bold">{contact.fullName.trim() || t('cv.fullNamePlaceholder')}</h1>
        {draft.headline.trim() && <p className="text-[14px]">{draft.headline}</p>}
        {contactLine(contact) && <p className="text-[11.5px] mt-0.5">{contactLine(contact)}</p>}
      </header>
      {draft.summary.trim() && (
        <Section title={t('cv.section.summary')}>
          <p className="text-[12px]">{draft.summary}</p>
        </Section>
      )}
      {cleanLines(draft.skills).length > 0 && (
        <Section title={t('cv.section.skills')}>
          <p className="text-[12px]">{cleanLines(draft.skills).join(', ')}</p>
        </Section>
      )}
      <Entries title={t('cv.section.experiences')} entries={draft.experiences} />
      <Entries title={t('cv.section.projects')} entries={draft.projects} />
      <ListSection title={t('cv.section.achievements')} values={draft.achievements} />
      <ListSection title={t('cv.section.educations')} values={draft.educations} />
      <ListSection title={t('cv.section.certifications')} values={draft.certifications} />
      <ListSection title={t('cv.section.languages')} values={draft.languages} />
    </article>
  );
};
