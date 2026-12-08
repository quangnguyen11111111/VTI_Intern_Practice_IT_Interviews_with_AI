// Tác dụng: Trang admin quản lý system prompt cho AI.
import React, { useEffect, useState } from 'react';
import { useSystemPrompts } from '../features/AdminSystemPrompts/hooks/useSystemPrompts';
import { usePromptMutations } from '../features/AdminSystemPrompts/hooks/usePromptMutations';
import { SystemPromptFilter } from '../features/AdminSystemPrompts/components/SystemPromptFilter';
import { SystemPromptList } from '../features/AdminSystemPrompts/components/SystemPromptList';
import { SystemPromptFormModal } from '../features/AdminSystemPrompts/components/SystemPromptFormModal';
import type { SystemPrompt, CreateSystemPromptDto, PromptType, PromptLanguage, PromptStatus } from '../features/AdminSystemPrompts/types';
import { useT } from '../i18n/translate';

const AdminSystemPromptsPage: React.FC = () => {
  const { t, tRich } = useT();
  const { prompts, loading, error: fetchError, fetchPrompts } = useSystemPrompts();
  const { createDraft, publishPrompt, rollbackPrompt, isMutating, error: mutationError } = usePromptMutations();

  const [filters, setFilters] = useState<{
    type?: PromptType | '';
    language?: PromptLanguage | '';
    status?: PromptStatus | '';
  }>({});

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState<SystemPrompt | null>(null);

  useEffect(() => {
    fetchPrompts({
      type: filters.type || undefined,
      language: filters.language || undefined,
      status: filters.status || undefined,
    });
  }, [fetchPrompts, filters]);

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const handleOpenCreateModal = () => {
    setEditingPrompt(null);
    setIsModalOpen(true);
  };

  const handleViewPrompt = (prompt: SystemPrompt) => {
    setEditingPrompt(prompt);
    setIsModalOpen(true);
  };

  const getCleanFilters = () => {
    return {
      type: filters.type || undefined,
      language: filters.language || undefined,
      status: filters.status || undefined,
    };
  };

  const handlePublish = async (id: string) => {
    if (!window.confirm(t('admin.prompts.confirmPublish'))) {
      return;
    }
    const result = await publishPrompt(id);
    if (result) {
      fetchPrompts(getCleanFilters());
    }
  };

  const handleRollback = async (id: string) => {
    if (!window.confirm(t('admin.prompts.confirmRollback'))) {
      return;
    }
    const result = await rollbackPrompt(id);
    if (result) {
      fetchPrompts(getCleanFilters());
    }
  };

  const handleModalSubmit = async (data: CreateSystemPromptDto) => {
    const result = await createDraft(data);
    if (result) {
      setIsModalOpen(false);
      fetchPrompts(getCleanFilters());
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-fg">{t('admin.prompts.title')}</h1>
          <p className="text-fg-muted mt-1 text-sm">{t('admin.prompts.subtitle')}</p>
        </div>
        <button
          onClick={handleOpenCreateModal}
          className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-md font-medium text-sm transition-colors shadow-sm"
        >
          {t('admin.prompts.newDraft')}
        </button>
      </div>

      {/* M1 (25/11/2026): noi ro cho admin rang prompt o day chua duoc dung khi goi AI (tranh hieu nham). */}
      <div role="note" className="mb-6 rounded-md border-l-4 border-accent-300 bg-accent-300/10 p-4 text-sm text-fg-soft">
        <p className="font-semibold text-fg">{t('admin.prompts.noteTitle')}</p>
        <p className="mt-1">
          {tRich('admin.prompts.noteBody', {
            file: <code>services/ai/*-prompt.ts</code>,
            field: <code>aiPromptVersions</code>,
          })}
        </p>
      </div>

      {(fetchError || mutationError) && (
        <div className="bg-red-500/15 border-l-4 border-red-500 p-4 mb-6 rounded-md">
          <p className="text-red-700 font-medium">{t('admin.errorWithMessage', { message: fetchError || mutationError || '' })}</p>
        </div>
      )}

      <SystemPromptFilter filters={filters} onFilterChange={handleFilterChange} />

      <SystemPromptList
        prompts={prompts}
        loading={loading}
        onViewPrompt={handleViewPrompt}
        onPublishPrompt={handlePublish}
        onRollbackPrompt={handleRollback}
      />

      <SystemPromptFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleModalSubmit}
        initialData={editingPrompt}
        isSubmitting={isMutating}
      />
    </div>
  );
};

export default AdminSystemPromptsPage;
