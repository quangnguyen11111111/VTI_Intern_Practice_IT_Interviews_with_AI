// Tác dụng: Trang soạn CV theo JD và xuất DOCX/PDF (route /fit/:id/cv).
import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FIT_BAND_LABEL } from '../types/intake';
import type { CvContactInfo, TailoredCvInsert } from '../types/intake';
import { useTailoredCv } from '../features/TailoredCv/useTailoredCv';
import type { SaveStatus } from '../features/TailoredCv/useTailoredCv';
import { CvEditor } from '../features/TailoredCv/CvEditor';
import { CvPreview } from '../features/TailoredCv/CvPreview';
import { SuggestionList } from '../features/TailoredCv/SuggestionList';
import { cvFileName, findPlaceholders, insertBullet, sectionKey } from '../features/TailoredCv/draftOps';
import { buildCvDocx, downloadBlob } from '../features/TailoredCv/exportDocx';

const SAVE_LABEL: Record<SaveStatus, string> = {
  idle: 'Bản nháp chưa lưu',
  dirty: 'Đang chờ lưu...',
  saving: 'Đang lưu...',
  saved: 'Đã lưu',
  error: 'Lưu thất bại',
};

// Only the CV document is printed when the user picks "Tải PDF".
const PRINT_CSS = `
@media print {
  @page { size: A4; margin: 14mm; }
  body * { visibility: hidden !important; }
  #cv-print, #cv-print * { visibility: visible !important; }
  #cv-print { position: absolute; left: 0; top: 0; width: 100%; }
}`;

const CONTACT_FIELDS: Array<{ key: keyof CvContactInfo; label: string; placeholder: string }> = [
  { key: 'fullName', label: 'Họ và tên', placeholder: 'Nguyễn Văn A' },
  { key: 'email', label: 'Email', placeholder: 'ban@email.com' },
  { key: 'phone', label: 'Số điện thoại', placeholder: '09xx xxx xxx' },
  { key: 'location', label: 'Địa chỉ', placeholder: 'Hà Nội' },
  { key: 'links', label: 'GitHub / LinkedIn / Portfolio', placeholder: 'github.com/ten-ban' },
];

export const TailoredCvPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const cv = useTailoredCv(id);
  const [highlightKey, setHighlightKey] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  if (cv.isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <div className="w-12 h-12 rounded-full border-4 border-primary-400/30 border-t-primary-600 animate-spin" />
        <p className="text-fg-muted font-medium mt-4">Đang dựng bản CV theo JD...</p>
      </div>
    );
  }
  if (!cv.draft || !cv.projection) {
    return (
      <div className="max-w-3xl mx-auto py-16 px-4">
        <div className="p-5 bg-red-500/15 border border-red-400/40 rounded-2xl text-red-700 font-medium text-center">
          {cv.error ?? 'Không tìm thấy báo cáo.'}
        </div>
      </div>
    );
  }

  const { draft, projection } = cv;
  const gain = projection.score - projection.baseScore;
  const placeholders = findPlaceholders(draft);

  const handleInsert = (insert: TailoredCvInsert) => {
    if (!insert.target) return;
    const target = insert.target;
    cv.setDraft((prev) => insertBullet(prev, target, insert.text));
    cv.markInserted(`${insert.requirementId}:${insert.actionType}`, insert.text);
    const key = `${sectionKey(target.kind)}-${target.index}`;
    setHighlightKey(key);
    window.setTimeout(() => setHighlightKey((current) => (current === key ? null : current)), 2500);
    document.getElementById(`cv-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const confirmExport = () =>
    placeholders.length === 0 ||
    window.confirm(`CV còn ${placeholders.length} chỗ chưa điền (${placeholders.slice(0, 3).join(', ')}...). Vẫn xuất file?`);

  const exportDocx = async () => {
    if (!confirmExport()) return;
    setIsExporting(true);
    setExportError(null);
    try {
      await cv.saveNow();
      downloadBlob(await buildCvDocx(draft, cv.contact), cvFileName(cv.contact, cv.jobTitle, 'docx'));
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Không thể tạo file DOCX.');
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
        <Link to="/cv" className="hover:text-primary-600">
          CV của tôi
        </Link>
        <span className="mx-2 text-fg-subtle">/</span>
        <Link to={`/fit/${id}`} className="hover:text-primary-600">
          Báo cáo độ phù hợp
        </Link>
        <span className="mx-2 text-fg-subtle">/</span>
        <span className="text-fg-soft font-semibold">CV theo JD</span>
      </nav>

      {/* Thanh điểm + xuất file */}
      <header className="sticky top-16 z-20 mb-6 p-4 sm:p-5 rounded-3xl border border-line bg-surface/95 backdrop-blur shadow-sm flex flex-col lg:flex-row lg:items-center gap-4">
        <div className="flex-1 min-w-0">
          <h1 className="text-xl sm:text-2xl font-extrabold text-fg truncate">CV theo JD: {cv.jobTitle}</h1>
          <p className="text-xs text-fg-subtle">
            {SAVE_LABEL[cv.saveStatus]} · Thông tin liên hệ chỉ lưu trên trình duyệt này
          </p>
        </div>
        <div className="flex items-center gap-3" data-testid="tailored-score">
          <div className="text-center">
            <p className="text-xs text-fg-subtle">CV gốc</p>
            <p className="text-2xl font-extrabold text-fg-muted">{projection.baseScore}</p>
          </div>
          <span className="text-fg-subtle text-xl">→</span>
          <div className="text-center">
            <p className="text-xs text-fg-subtle">CV này (ước tính)</p>
            <p className={`text-2xl font-extrabold ${gain > 0 ? 'text-emerald-600' : 'text-fg'}`}>
              {projection.score}
              {gain > 0 && <span className="text-sm font-bold"> (+{gain})</span>}
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-primary-500/15 text-primary-700">
            {FIT_BAND_LABEL[projection.band].title}
          </span>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void exportDocx()}
            disabled={isExporting}
            className="px-4 py-2.5 rounded-xl text-sm font-bold text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-60"
          >
            {isExporting ? 'Đang tạo...' : 'Tải DOCX'}
          </button>
          <button
            type="button"
            onClick={() => void exportPdf()}
            className="px-4 py-2.5 rounded-xl text-sm font-bold text-primary-700 bg-primary-500/15 border border-primary-400/30 hover:bg-primary-500/25"
          >
            Tải PDF
          </button>
        </div>
      </header>

      {(cv.error || exportError) && (
        <div className="mb-4 p-3 rounded-xl bg-red-500/15 border border-red-400/40 text-sm text-red-700">{exportError ?? cv.error}</div>
      )}

      <div className="mb-6 p-4 rounded-2xl border border-amber-400/40 bg-amber-500/10 text-sm text-amber-800">
        Bản nháp được dựng từ dữ liệu đã phân tích trong CV của bạn. Hệ thống <strong>không lưu nội dung CV gốc</strong>, nên
        phần <strong>Kinh nghiệm</strong> cần bạn dán lại các gạch đầu dòng hoặc dùng gợi ý bên trái. Điểm chỉ tăng khi câu do bạn
        viết thật sự thể hiện yêu cầu của JD.
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-6 print:hidden">
        <aside className="space-y-6 lg:sticky lg:top-56 lg:self-start lg:max-h-[calc(100vh-15rem)] lg:overflow-y-auto pr-1">
          <section className="space-y-3">
            <h2 className="font-bold text-fg">Gợi ý theo JD ({cv.inserts.length})</h2>
            <SuggestionList
              inserts={cv.inserts}
              draft={draft}
              insertedIds={cv.insertedIds}
              appliedIds={projection.appliedRequirementIds}
              busyRequirement={cv.busyRequirement}
              onInsert={handleInsert}
              onAiRewrite={(insert) => void cv.aiRewrite(insert)}
              onConfirm={(requirementId, answer) => void cv.confirm(requirementId, answer)}
            />
          </section>

          <section className="p-4 rounded-2xl border border-line bg-surface space-y-2">
            <h2 className="font-bold text-fg">Thông tin liên hệ (chỉ dùng khi xuất file)</h2>
            {CONTACT_FIELDS.map((field) => (
              <label key={field.key} className="block">
                <span className="text-xs font-semibold text-fg-muted">{field.label}</span>
                <input
                  value={cv.contact[field.key]}
                  onChange={(e) => cv.setContact({ ...cv.contact, [field.key]: e.target.value })}
                  placeholder={field.placeholder}
                  className="mt-0.5 w-full px-3 py-2 rounded-xl border border-line bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/25"
                />
              </label>
            ))}
          </section>
        </aside>

        <main className="p-5 sm:p-6 rounded-3xl border border-line bg-surface/80">
          {placeholders.length > 0 && (
            <p className="mb-4 text-sm text-primary-700">
              Còn {placeholders.length} chỗ cần điền: {placeholders.slice(0, 4).join(', ')}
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
