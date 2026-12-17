// Tác dụng: Màn hình đối chiếu CV ↔ JD một trang (route /fit/:id, MATCH-2), thay cho báo cáo /fit/:id + trang soạn
//   /fit/:id/cv cũ. Trên: độ khớp + mục tiêu + tải CV + luyện phỏng vấn (MatchHeader). Trái: yêu cầu JD 3 màu, làm việc
//   ngay trong dòng (RequirementList) + mục phụ (WorkspaceExtras). Phải: CV của bạn, sửa trực tiếp (CvEditor); câu gợi ý
//   vừa áp dụng nằm tại chỗ chờ Giữ / Bỏ. Bấm dòng → CV cuộn tới; bấm "Đề xuất cho …" trong CV → mở dòng đó.
//   "✨ Gợi ý sửa tất cả" (SuggestAllBar): AI viết lại một lần cho mọi dòng "Có gợi ý sửa", câu AI vào CV chờ duyệt.
import React, { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { CvContactInfo, TailoredCvInsert } from '../types/intake';
import { fitApi } from '../services/api/fitApi';
import { useTailoredCv } from '../features/TailoredCv/useTailoredCv';
import { CvEditor, type SuggestionHandlers } from '../features/TailoredCv/CvEditor';
import { applySuggestion, countPending } from '../features/TailoredCv/pendingSuggestions';
import { CvPreview } from '../features/TailoredCv/CvPreview';
import { cvFileName, findPlaceholders, sectionKey } from '../features/TailoredCv/draftOps';
import { buildCvDocx, downloadBlob } from '../features/TailoredCv/exportDocx';
import { MatchHeader } from '../features/CvJdWorkspace/MatchHeader';
import { RequirementList } from '../features/CvJdWorkspace/RequirementList';
import { WorkspaceExtras } from '../features/CvJdWorkspace/WorkspaceExtras';
import { SuggestAllBar, type SuggestAllNotice } from '../features/CvJdWorkspace/SuggestAllBar';
import { buildRequirementRows, defaultOpenId, type RequirementRow } from '../features/CvJdWorkspace/requirementRows';
import { useT, type MessageKey } from '../i18n/translate';
import { describeError } from '../i18n/errorMessages';

// "Tải PDF" chỉ in phần CV.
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

type Target = NonNullable<TailoredCvInsert['target']>;

export const CvJdWorkspacePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  // ?req=<id yêu cầu>: mở sẵn đúng dòng (link cũ / link chia sẻ).
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const cv = useTailoredCv(id);
  const { t, tRich, lang } = useT();
  const [highlightKey, setHighlightKey] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isStartingPractice, setIsStartingPractice] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  // Dòng yêu cầu đang mở; undefined = chưa chọn, lấy mặc định một lần khi có dữ liệu (rồi giữ nguyên dù thứ tự dòng đổi).
  const [openId, setOpenId] = useState<string | null | undefined>(undefined);
  const [suggestNotice, setSuggestNotice] = useState<SuggestAllNotice | null>(null);

  if (cv.isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <div className="w-12 h-12 rounded-full border-4 border-primary-400/30 border-t-primary-600 animate-spin" />
        <p className="text-fg-muted font-medium mt-4">{t('fit.page.loading')}</p>
      </div>
    );
  }
  if (!cv.draft || !cv.projection || !cv.assessment) {
    return (
      <div className="max-w-3xl mx-auto py-16 px-4">
        <div className="p-5 bg-red-500/15 border border-red-400/40 rounded-2xl text-red-700 font-medium text-center">
          {cv.error ?? t('cv.page.notFound')}
        </div>
      </div>
    );
  }

  const { draft, projection, assessment } = cv;
  const placeholders = findPlaceholders(draft);
  const { rows, doneCount, totalCount } = buildRequirementRows({
    assessment,
    jobProfile: cv.jobProfile,
    inserts: cv.inserts,
    appliedIds: new Set(projection.appliedRequirementIds),
    draft,
    saving: cv.saveStatus === 'dirty' || cv.saveStatus === 'saving',
    insertedIds: cv.insertedIds,
  });
  if (openId === undefined) setOpenId(defaultOpenId(rows, searchParams.get('req')));
  const pendingCount = countPending(cv.pending, draft);

  // Cuộn tới mục CV (kinh nghiệm / dự án) và tô sáng 2,5 s. Cuộn ở khung hình sau (requestAnimationFrame): khi vừa chèn
  // câu, React đang vẽ lại CV, gọi cuộn mượt ngay lúc đó thì trình duyệt huỷ giữa chừng (thử ở MATCH-2 bước 1).
  const focusTarget = (target: Target) => {
    const key = `${sectionKey(target.kind)}-${target.index}`;
    setHighlightKey(key);
    window.setTimeout(() => setHighlightKey((current) => (current === key ? null : current)), 2500);
    window.requestAnimationFrame(() =>
      document.getElementById(`cv-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    );
  };

  const locateRow = (row: RequirementRow) => {
    const fromInsert = row.insert?.target ?? row.extra?.target ?? null;
    const location = row.action?.locations.find((l) => l.kind !== 'SKILL_SECTION');
    const target: Target | null =
      fromInsert ?? (location && location.kind !== 'SKILL_SECTION' ? { kind: location.kind, index: location.index } : null);
    if (target) focusTarget(target);
  };

  // Đưa câu gợi ý vào CV thành câu đề xuất chờ duyệt. Câu AI viết lại một câu có sẵn (`replaces`) thì thay đúng chỗ câu đó.
  // Dựng trên bản nháp MỚI NHẤT (setDraft của hook chạy hàm cập nhật ngay): người dùng có thể gõ tiếp trong lúc chờ AI.
  const placeAll = (list: TailoredCvInsert[]) => {
    const placed: Array<[TailoredCvInsert, string | undefined]> = [];
    if (!list.some((i) => i.target)) return;
    cv.setDraft((prev) => {
      let next = prev;
      placed.length = 0;
      for (const insert of list) {
        if (!insert.target) continue;
        const result = applySuggestion(next, insert.target, insert.text, insert.replaces);
        next = result.draft;
        placed.push([insert, result.replaced]);
      }
      return next;
    });
    placed.forEach(([insert, replaced]) => cv.markInserted(insert, insert.text, replaced));
    focusTarget(placed[0][0].target!);
  };

  const apply = (insert: TailoredCvInsert) => placeAll([insert]);

  // Dòng "Có gợi ý sửa" chưa áp dụng: đúng những câu "Gợi ý sửa tất cả" sẽ nhờ AI viết lại.
  const suggestRows = rows.filter((r) => r.step === 'SUGGEST' && r.insert && r.insert.actionType !== 'CONFIRM');
  const suggestAll = async () => {
    setSuggestNotice(null);
    const items = suggestRows.map((r) => ({
      requirementId: r.id,
      actionType: r.insert!.actionType as Exclude<TailoredCvInsert['actionType'], 'CONFIRM'>,
    }));
    const result = await cv.suggestAll(items);
    if (!result) return;
    const fresh = new Set(result.summary.aiKeys);
    const toPlace = result.inserts.filter((i) => fresh.has(`${i.requirementId}:${i.actionType}`));
    placeAll(toPlace);
    setSuggestNotice({ added: toPlace.length, template: result.summary.requested - toPlace.length });
  };

  // Từ câu đề xuất trong CV: mở dòng yêu cầu của nó ở cột trái và cuộn danh sách tới dòng đó.
  const openRequirement = (requirementId: string) => {
    setOpenId(requirementId);
    window.requestAnimationFrame(() =>
      document
        .querySelector(`[data-testid="requirement-list"] > li[data-req="${CSS.escape(requirementId)}"]`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    );
  };

  const suggestions: SuggestionHandlers = {
    list: cv.pending,
    labelOf: (requirementId) => rows.find((r) => r.id === requirementId)?.label ?? requirementId,
    onEdit: cv.editPending,
    onKeep: cv.keepPending,
    onDrop: cv.dropPending,
    onOpen: openRequirement,
  };

  // Hỏi lại trước khi tải nếu còn chỗ [...] chưa điền, hoặc còn câu đề xuất chưa duyệt (file vẫn có các câu đó).
  const confirmExport = () => {
    if (placeholders.length > 0) {
      return window.confirm(t('cv.page.confirmExport', { count: placeholders.length, list: placeholders.slice(0, 3).join(', ') }));
    }
    return pendingCount === 0 || window.confirm(t('cv.page.confirmPending', { count: pendingCount }));
  };

  const exportDocx = async () => {
    if (!confirmExport()) return;
    setIsExporting(true);
    setPageError(null);
    try {
      await cv.saveNow();
      downloadBlob(await buildCvDocx(draft, cv.contact, lang), cvFileName(cv.contact, cv.jobTitle, 'docx'));
    } catch (err) {
      setPageError(describeError(err, 'cv.page.docxFailed'));
    } finally {
      setIsExporting(false);
    }
  };

  const exportPdf = async () => {
    if (!confirmExport()) return;
    await cv.saveNow();
    const previousTitle = document.title;
    // Trình duyệt lấy tiêu đề trang làm tên file PDF mặc định.
    document.title = cvFileName(cv.contact, cv.jobTitle, 'pdf').replace(/\.pdf$/, '');
    window.print();
    document.title = previousTitle;
  };

  // Sang "Trải nghiệm phỏng vấn" với đúng JD + CV này (bước chọn chế độ): ghi acknowledgedAt (đã xem đối chiếu) và lưu nốt
  // bản nháp đang chờ tự lưu trước khi rời trang. Buổi phỏng vấn hỏi theo CV đã sửa (MATCH-4), gồm cả câu đề xuất chưa
  // duyệt, nên hỏi lại trước.
  const practice = async () => {
    if (pendingCount > 0 && !window.confirm(t('cv.page.confirmPendingPractice', { count: pendingCount }))) return;
    setIsStartingPractice(true);
    try {
      if (!assessment.acknowledgedAt) await fitApi.acknowledge(assessment._id);
      if (cv.saveStatus === 'dirty') await cv.saveNow();
      navigate(`/setup?fit=${encodeURIComponent(assessment._id)}`);
    } catch (err) {
      setPageError(describeError(err, 'fit.error.acknowledge'));
      setIsStartingPractice(false);
    }
  };

  return (
    <div className="w-full flex-grow py-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <style>{PRINT_CSS}</style>

      <nav className="flex mb-4 text-sm font-medium text-fg-muted print:hidden" aria-label="Breadcrumb">
        <Link to="/fit" className="hover:text-primary-600">
          {t('match.page.title')}
        </Link>
        <span className="mx-2 text-fg-subtle">/</span>
        <span className="text-fg-soft font-semibold">{t('fit.ws.breadcrumb')}</span>
      </nav>

      {/* sticky đặt ở thẻ bọc: đặt trong MatchHeader thì thẻ bọc cao đúng bằng nó, thanh điểm không bám được khi cuộn */}
      <div className="sticky top-16 z-20 print:hidden">
        <MatchHeader
          jobTitle={cv.jobTitle}
          projection={projection}
          doneCount={doneCount}
          totalCount={totalCount}
          saveStatus={cv.saveStatus}
          isExporting={isExporting}
          isStartingPractice={isStartingPractice}
          onDownloadDocx={() => void exportDocx()}
          onDownloadPdf={() => void exportPdf()}
          onPractice={() => void practice()}
        />
      </div>

      {assessment.degradedInputs && (
        <div className="mt-4 p-3 rounded-2xl border border-amber-400/40 bg-amber-500/15 text-sm text-amber-700 print:hidden" role="alert">
          <span className="font-semibold">{t('fit.view.degradedTitle')}</span> {t('fit.view.degradedBody')}
        </div>
      )}
      {(cv.error || pageError) && (
        <div className="mt-4 p-3 rounded-xl bg-red-500/15 border border-red-400/40 text-sm text-red-700 print:hidden">
          {pageError ?? cv.error}
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-6 print:hidden">
        <aside className="space-y-4 lg:sticky lg:top-48 lg:self-start lg:max-h-[calc(100vh-13rem)] lg:overflow-y-auto pr-1">
          <div>
            <h2 className="font-bold text-fg">{t('fit.ws.listTitle')}</h2>
            <p className="text-xs text-fg-subtle">{t('fit.ws.listHint')}</p>
          </div>
          <SuggestAllBar
            count={suggestRows.length}
            busy={cv.isSuggestingAll}
            notice={suggestNotice}
            onRun={() => void suggestAll()}
          />
          <RequirementList
            rows={rows}
            draft={draft}
            busyRequirement={cv.busyRequirement}
            openId={openId ?? null}
            onOpenChange={setOpenId}
            onApply={apply}
            onAiRewrite={(insert, sourceText) => void cv.aiRewrite(insert, sourceText)}
            onConfirm={(requirementId, answer) => void cv.confirm(requirementId, answer)}
            onLocate={locateRow}
          />
          <WorkspaceExtras assessment={assessment} jobProfile={cv.jobProfile} rows={rows} />
        </aside>

        <main className="p-5 sm:p-6 rounded-3xl border border-line bg-surface/80 space-y-4">
          <div>
            <h2 className="font-bold text-fg">{t('fit.ws.cvTitle')}</h2>
            <p className="text-xs text-fg-muted">
              {tRich('cv.page.notice', {
                noStore: <strong>{t('cv.page.noticeNoStore')}</strong>,
              })}
            </p>
          </div>
          {/* Đóng sẵn để CV hiện ngay đầu cột; chưa điền họ tên thì tiêu đề nhắc, vì file xuất ra cần phần liên hệ */}
          <details className="p-4 rounded-2xl border border-line bg-surface space-y-2">
            <summary className="cursor-pointer select-none font-bold text-fg">
              {t('cv.page.contactTitle')}
              {!cv.contact.fullName && (
                <span className="ml-2 text-xs font-normal text-primary-700">· {t('cv.page.contactMissing')}</span>
              )}
            </summary>
            <p className="text-xs text-fg-subtle">{t('cv.page.contactLocalOnly')}</p>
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
          {placeholders.length > 0 && (
            <p className="text-sm text-primary-700">
              {t('cv.page.placeholdersLeft', { count: placeholders.length, list: placeholders.slice(0, 4).join(', ') })}
              {placeholders.length > 4 ? '...' : ''}
            </p>
          )}
          <CvEditor draft={draft} onChange={cv.setDraft} highlightKey={highlightKey} suggestions={suggestions} />
        </main>
      </div>

      <div id="cv-print" className="hidden print:block">
        <CvPreview draft={draft} contact={cv.contact} />
      </div>
    </div>
  );
};
