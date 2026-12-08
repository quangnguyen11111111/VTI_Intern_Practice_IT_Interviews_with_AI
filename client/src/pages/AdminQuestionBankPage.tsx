// Tác dụng: Trang admin quản lý ngân hàng câu hỏi.
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuestionBankList } from '../features/AdminQuestionBank/hooks/useQuestionBankList';
import { useQuestionBankMutations } from '../features/AdminQuestionBank/hooks/useQuestionBankMutations';
import { useTaxonomyOptions } from '../features/AdminQuestionBank/hooks/useTaxonomyOptions';
import { QuestionBankFilterBar } from '../features/AdminQuestionBank/components/QuestionBankFilterBar';
import { QuestionBankTable } from '../features/AdminQuestionBank/components/QuestionBankTable';
import { QuestionBankFormModal } from '../features/AdminQuestionBank/components/QuestionBankFormModal';
import { AiDraftModal } from '../features/AdminQuestionBank/components/AiDraftModal';
import { ReviewReportModal } from '../features/AdminQuestionBank/components/ReviewReportModal';
import type { GetQuestionBankParams, QuestionBankItem, QuestionReviewReport } from '../features/AdminQuestionBank/types';
import { useT } from '../i18n/translate';

const AdminQuestionBankPage: React.FC = () => {
  const { t } = useT();
  const { items, pagination, loading, error: fetchError, fetchItems } = useQuestionBankList();
  const { roles, levels, technologies, skills } = useTaxonomyOptions();
  const { isMutating, error: mutationError, create, update, aiDraft, review, publish, retire } =
    useQuestionBankMutations();

  const [filters, setFilters] = useState<GetQuestionBankParams>({ page: 1, limit: 20 });
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<QuestionBankItem | null>(null);
  const [isAiDraftOpen, setIsAiDraftOpen] = useState(false);
  const [reviewReport, setReviewReport] = useState<QuestionReviewReport | null>(null);

  const reload = () => void fetchItems(filters);

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const handleCreate = () => {
    setEditingItem(null);
    setIsFormOpen(true);
  };

  const handleEdit = (item: QuestionBankItem) => {
    setEditingItem(item);
    setIsFormOpen(true);
  };

  const handleSubmit = async (values: Parameters<typeof create>[0]) => {
    const result = editingItem ? await update(editingItem._id, values) : await create(values);
    if (result) {
      setIsFormOpen(false);
      reload();
    }
  };

  const handleAiDraft = async (payload: Parameters<typeof aiDraft>[0]) => {
    const result = await aiDraft(payload);
    if (result) {
      setIsAiDraftOpen(false);
      reload();
    }
  };

  const handleReview = async (item: QuestionBankItem) => {
    const result = await review(item._id);
    if (result) setReviewReport(result);
  };

  const handlePublish = async (item: QuestionBankItem) => {
    if (!window.confirm(t('admin.qb.confirmPublish', { code: item.code }))) return;
    if (await publish(item._id)) reload();
  };

  const handleRetire = async (item: QuestionBankItem) => {
    if (!window.confirm(t('admin.qb.confirmRetire', { code: item.code }))) return;
    if (await retire(item._id)) reload();
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-fg">{t('admin.qb.title')}</h1>
          <p className="text-fg-muted mt-1 text-sm">{t('admin.qb.subtitle')}</p>
        </div>
        <Link
          to="/admin/metrics"
          className="px-4 py-2 bg-surface text-primary-600 border border-primary-400/30 rounded-md font-medium text-sm hover:bg-primary-500/15"
        >
          {t('admin.backToDashboard')}
        </Link>
      </div>

      <QuestionBankFilterBar filters={filters} roles={roles} levels={levels} technologies={technologies} onChange={setFilters} />

      <div className="flex justify-end gap-2 mb-4">
        <button
          onClick={() => setIsAiDraftOpen(true)}
          className="bg-surface text-primary-600 border border-primary-400/30 px-4 py-2 rounded-md font-medium text-sm hover:bg-primary-500/15"
        >
          {t('admin.qb.aiDraft')}
        </button>
        <button
          onClick={handleCreate}
          className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-md font-medium text-sm shadow-sm"
        >
          {t('admin.qb.add')}
        </button>
      </div>

      {(fetchError || mutationError) && (
        <div className="bg-red-500/15 border-l-4 border-red-500 p-4 mb-6 rounded-md">
          <p className="text-red-700 font-medium">{t('admin.errorWithMessage', { message: fetchError || mutationError || '' })}</p>
        </div>
      )}

      <QuestionBankTable
        items={items}
        loading={loading}
        onEdit={handleEdit}
        onReview={handleReview}
        onPublish={handlePublish}
        onRetire={handleRetire}
      />

      {pagination && (
        <div className="flex justify-between items-center mt-3">
          <p className="text-xs text-fg-subtle">{t('admin.qb.total', { total: pagination.total })}</p>
          <div className="flex gap-2">
            <button
              disabled={pagination.page <= 1}
              onClick={() => setFilters((f) => ({ ...f, page: (f.page ?? 1) - 1 }))}
              className="px-3 py-1.5 text-xs font-medium text-fg-muted border border-line rounded-md disabled:opacity-40"
            >
              ← {t('common.previous')}
            </button>
            <span className="text-xs text-fg-muted py-1.5">
              {t('admin.page', { page: pagination.page, totalPages: pagination.totalPages || 1 })}
            </span>
            <button
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setFilters((f) => ({ ...f, page: (f.page ?? 1) + 1 }))}
              className="px-3 py-1.5 text-xs font-medium text-fg-muted border border-line rounded-md disabled:opacity-40"
            >
              {t('common.next')} →
            </button>
          </div>
        </div>
      )}

      <QuestionBankFormModal
        key={isFormOpen ? (editingItem?._id ?? 'new') : 'closed'}
        isOpen={isFormOpen}
        item={editingItem}
        roles={roles}
        levels={levels}
        technologies={technologies}
        skills={skills}
        isSubmitting={isMutating}
        onClose={() => setIsFormOpen(false)}
        onSubmit={handleSubmit}
      />

      <AiDraftModal
        isOpen={isAiDraftOpen}
        roles={roles}
        levels={levels}
        skills={skills}
        isSubmitting={isMutating}
        onClose={() => setIsAiDraftOpen(false)}
        onSubmit={handleAiDraft}
      />

      <ReviewReportModal report={reviewReport} onClose={() => setReviewReport(null)} />
    </div>
  );
};

export default AdminQuestionBankPage;
