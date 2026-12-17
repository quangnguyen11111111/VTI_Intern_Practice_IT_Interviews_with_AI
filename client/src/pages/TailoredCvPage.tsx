// Tác dụng: Trang soạn CV theo JD và xuất DOCX/PDF (route /fit/:id/cv), chỗ làm việc duy nhất của luồng đối chiếu:
//   thanh tiến độ điểm, danh sách việc 3 tab (TaskPanel) bên trái, CV bên phải (MATCH-1 bước 2).
import React, { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { FIT_BAND_LABEL_KEY } from '../types/intake';
import type { CvContactInfo, TailoredCvInsert } from '../types/intake';
import { useTailoredCv } from '../features/TailoredCv/useTailoredCv';
import type { SaveStatus } from '../features/TailoredCv/useTailoredCv';
import { CvEditor } from '../features/TailoredCv/CvEditor';
import { CvPreview } from '../features/TailoredCv/CvPreview';
import { TaskPanel } from '../features/TailoredCv/TaskPanel';
import { JdPanel } from '../features/TailoredCv/JdPanel';
import { buildTaskGroups } from '../features/TailoredCv/taskGroups';
import { isDoneStatus, taskStatus } from '../features/TailoredCv/taskStatus';
import { cvFileName, findPlaceholders, insertBullet, sectionKey } from '../features/TailoredCv/draftOps';
import { buildCvDocx, downloadBlob } from '../features/TailoredCv/exportDocx';
import { useT, type MessageKey } from '../i18n/translate';
import { describeError } from '../i18n/errorMessages';

const SAVE_LABEL_KEY: Record<SaveStatus, MessageKey> = {
  idle: 'cv.save.idle',
  dirty: 'cv.save.dirty',
  saving: 'cv.save.saving',
  saved: 'cv.save.saved',
  error: 'cv.save.error',
};

// Only the CV document is printed when the user picks "Tải PDF".
const PRINT_CSS = `
@media print {
  @page { size: A4; margin: 14mm; }
  body * { visibility: hidden !important; }
  #cv-print, #cv-print * { visibility: visible !important; }
  #cv-print { position: absolute; left: 0; top: 0; width: 100%; }
}`;

const CONTACT_FIELDS: Array<{ key: keyof CvContactInfo; labelKey: MessageKey; placeholderKey: MessageKey }> = [
  { key: 'fullName', labelKey: 'cv.contact.fullName', placeholderKey: 'cv.contact.fullNamePlaceholder' },
  { key: 'email', labelKey: 'cv.contact.email', placeholderKey: 'cv.contact.emailPlaceholder' },
  { key: 'phone', labelKey: 'cv.contact.phone', placeholderKey: 'cv.contact.phonePlaceholder' },
  { key: 'location', labelKey: 'cv.contact.location', placeholderKey: 'cv.contact.locationPlaceholder' },
  { key: 'links', labelKey: 'cv.contact.links', placeholderKey: 'cv.contact.linksPlaceholder' },
];

export const TailoredCvPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  // ?req=<id yêu cầu>: mở từ link "Sửa trong CV" ở báo cáo, nhảy tới đúng thẻ việc.
  const [searchParams] = useSearchParams();
  const cv = useTailoredCv(id);
  const { t, tRich, lang } = useT();
  const [highlightKey, setHighlightKey] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  if (cv.isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <div className="w-12 h-12 rounded-full border-4 border-primary-400/30 border-t-primary-600 animate-spin" />
        <p className="text-fg-muted font-medium mt-4">{t('cv.page.loading')}</p>
      </div>
    );
  }
  if (!cv.draft || !cv.projection) {
    return (
      <div className="max-w-3xl mx-auto py-16 px-4">
        <div className="p-5 bg-red-500/15 border border-red-400/40 rounded-2xl text-red-700 font-medium text-center">
          {cv.error ?? t('cv.page.notFound')}
        </div>
      </div>
    );
  }

  const { draft, projection } = cv;
  const gain = projection.score - projection.baseScore;
  const placeholders = findPlaceholders(draft);
  const gapActions = cv.assessment?.gapActions ?? [];
  const appliedIds = new Set(projection.appliedRequirementIds);
  const saving = cv.saveStatus === 'dirty' || cv.saveStatus === 'saving';
  const statusOf = (insert: TailoredCvInsert) =>
    taskStatus(insert, {
      draft,
      appliedIds,
      saving,
      inserted: cv.insertedIds.has(`${insert.requirementId}:${insert.actionType}`),
    });
  const groups = buildTaskGroups(
    cv.inserts,
    (insert) => isDoneStatus(statusOf(insert)),
    gapActions,
    (requirementId) => cv.jobProfile?.requirements.find((r) => r.id === requirementId)?.rawLabel ?? requirementId
  );

  // Cuộn tới mục CV (kinh nghiệm / dự án) và tô sáng 2,5 s.
  const focusTarget = (target: NonNullable<TailoredCvInsert['target']>) => {
    const key = `${sectionKey(target.kind)}-${target.index}`;
    setHighlightKey(key);
    window.setTimeout(() => setHighlightKey((current) => (current === key ? null : current)), 2500);
    document.getElementById(`cv-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleInsert = (insert: TailoredCvInsert) => {
    if (!insert.target) return;
    const target = insert.target;
    cv.setDraft((prev) => insertBullet(prev, target, insert.text));
    cv.markInserted(`${insert.requirementId}:${insert.actionType}`, insert.text);
    focusTarget(target);
  };

  const confirmExport = () =>
    placeholders.length === 0 ||
    window.confirm(t('cv.page.confirmExport', { count: placeholders.length, list: placeholders.slice(0, 3).join(', ') }));

  const exportDocx = async () => {
    if (!confirmExport()) return;
    setIsExporting(true);
    setExportError(null);
    try {
      await cv.saveNow();
      downloadBlob(await buildCvDocx(draft, cv.contact, lang), cvFileName(cv.contact, cv.jobTitle, 'docx'));
    } catch (err) {
      setExportError(describeError(err, 'cv.page.docxFailed'));
    } finally {
      setIsExporting(false);
    }
  };

  const exportPdf = async () => {
    if (!confirmExport()) return;
    await cv.saveNow();
    const previousTitle = document.title;
    // Browsers use the document title as the default PDF file name.
    document.title = cvFileName(cv.contact, cv.jobTitle, 'pdf').replace(/\.pdf$/, '');
    window.print();
    document.title = previousTitle;
  };

  return (
    <div className="w-full flex-grow py-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <style>{PRINT_CSS}</style>

      <nav className="flex mb-4 text-sm font-medium text-fg-muted" aria-label="Breadcrumb">
        <Link to="/fit" className="hover:text-primary-600">
          {t('cv.page.breadcrumbMatch')}
        </Link>
        <span className="mx-2 text-fg-subtle">/</span>
        <Link to={`/fit/${id}`} className="hover:text-primary-600">
          {t('cv.page.breadcrumbFit')}
        </Link>
        <span className="mx-2 text-fg-subtle">/</span>
        <span className="text-fg-soft font-semibold">{t('cv.page.breadcrumbTailored')}</span>
      </nav>

      {/* Thanh điểm + xuất file */}
      <header className="sticky top-16 z-20 mb-6 p-4 sm:p-5 rounded-3xl border border-line bg-surface/95 backdrop-blur shadow-sm flex flex-col lg:flex-row lg:items-center gap-4">
        <div className="flex-1 min-w-0">
          <h1 className="text-xl sm:text-2xl font-extrabold text-fg truncate">{t('cv.page.title', { jobTitle: cv.jobTitle })}</h1>
          <p className="text-xs text-fg-subtle">
            {t(SAVE_LABEL_KEY[cv.saveStatus])} · {t('cv.page.contactLocalOnly')}
          </p>
        </div>
        <div className="w-full lg:w-80 space-y-1.5" data-testid="tailored-score">
          <div className="flex items-baseline justify-between gap-2 text-xs text-fg-subtle">
            <span>
              {t('cv.page.baseScore')} <strong className="text-fg-muted">{projection.baseScore}</strong>
            </span>
            <span>
              {t('cv.page.projectedScore')}{' '}
              <strong className={`text-lg ${gain > 0 ? 'text-emerald-600' : 'text-fg'}`}>{projection.score}</strong>
              {gain > 0 && <strong className="text-emerald-600"> (+{gain})</strong>}
            </span>
          </div>
          {/* Thanh tiến độ: phần xám = CV gốc, phần xanh = điểm tăng nhờ sửa CV */}
          <div
            className="relative h-2.5 rounded-full bg-surface-3 overflow-hidden"
            role="img"
            aria-label={t('cv.task.progressAria', { score: projection.score, base: projection.baseScore })}
          >
            <div className="absolute inset-y-0 left-0 bg-emerald-500" style={{ width: `${Math.min(100, projection.score)}%` }} />
            <div className="absolute inset-y-0 left-0 bg-fg-muted" style={{ width: `${Math.min(100, projection.baseScore)}%` }} />
          </div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-fg-muted">{t('cv.task.progress', { done: groups.doneCount, total: groups.add.length })}</span>
            <span className="px-2 py-0.5 rounded-full font-bold bg-primary-500/15 text-primary-700">
              {t(FIT_BAND_LABEL_KEY[projection.band])}
            </span>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void exportDocx()}
            disabled={isExporting}
            className="px-4 py-2.5 rounded-xl text-sm font-bold text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-60"
          >
            {isExporting ? t('cv.page.exporting') : t('cv.page.downloadDocx')}
          </button>
          <button
            type="button"
            onClick={() => void exportPdf()}
            className="px-4 py-2.5 rounded-xl text-sm font-bold text-primary-700 bg-primary-500/15 border border-primary-400/30 hover:bg-primary-500/25"
          >
            {t('cv.page.downloadPdf')}
          </button>
        </div>
      </header>

      {(cv.error || exportError) && (
        <div className="mb-4 p-3 rounded-xl bg-red-500/15 border border-red-400/40 text-sm text-red-700">{exportError ?? cv.error}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-6 print:hidden">
        <aside className="space-y-6 lg:sticky lg:top-56 lg:self-start lg:max-h-[calc(100vh-15rem)] lg:overflow-y-auto pr-1">
          <section className="space-y-3">
            <h2 className="font-bold text-fg">{t('cv.task.title')}</h2>
            <TaskPanel
              groups={groups}
              gapActions={gapActions}
              draft={draft}
              insertedIds={cv.insertedIds}
              statusOf={statusOf}
              busyRequirement={cv.busyRequirement}
              onInsert={handleInsert}
              onAiRewrite={(insert, sourceText) => void cv.aiRewrite(insert, sourceText)}
              onConfirm={(requirementId, answer) => void cv.confirm(requirementId, answer)}
              onLocate={(insert) => insert.target && focusTarget(insert.target)}
              jdPanel={<JdPanel jobProfile={cv.jobProfile} assessment={cv.assessment} appliedIds={appliedIds} />}
              focusRequirementId={searchParams.get('req')}
            />
          </section>

          {/* Chưa điền họ tên thì mở sẵn, để file xuất ra không thiếu phần liên hệ */}
          <details className="p-4 rounded-2xl border border-line bg-surface space-y-2" open={!cv.contact.fullName}>
            <summary className="cursor-pointer select-none font-bold text-fg">{t('cv.page.contactTitle')}</summary>
            {CONTACT_FIELDS.map((field) => (
              <label key={field.key} className="block">
                <span className="text-xs font-semibold text-fg-muted">{t(field.labelKey)}</span>
                <input
                  value={cv.contact[field.key]}
                  onChange={(e) => cv.setContact({ ...cv.contact, [field.key]: e.target.value })}
                  placeholder={t(field.placeholderKey)}
                  className="mt-0.5 w-full px-3 py-2 rounded-xl border border-line bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/25"
                />
              </label>
            ))}
          </details>
        </aside>

        <main className="p-5 sm:p-6 rounded-3xl border border-line bg-surface/80">
          <p className="mb-4 text-xs text-fg-muted">
            {tRich('cv.page.notice', {
              noStore: <strong>{t('cv.page.noticeNoStore')}</strong>,
              experience: <strong>{t('cv.page.noticeExperience')}</strong>,
            })}
          </p>
          {placeholders.length > 0 && (
            <p className="mb-4 text-sm text-primary-700">
              {t('cv.page.placeholdersLeft', { count: placeholders.length, list: placeholders.slice(0, 4).join(', ') })}
              {placeholders.length > 4 ? '...' : ''}
            </p>
          )}
          <CvEditor draft={draft} onChange={cv.setDraft} highlightKey={highlightKey} addedTexts={cv.addedTexts} />
        </main>
      </div>

      <div id="cv-print" className="hidden print:block">
        <CvPreview draft={draft} contact={cv.contact} />
      </div>
    </div>
  );
};
