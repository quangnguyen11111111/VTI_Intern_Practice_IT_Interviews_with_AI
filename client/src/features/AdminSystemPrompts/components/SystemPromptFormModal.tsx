// Tác dụng: Hộp thoại tạo/sửa system prompt cho AI.
import React, { useState, useEffect } from 'react';
import type { SystemPrompt, CreateSystemPromptDto, PromptType, PromptLanguage } from '../types';
import { useT } from '../../../i18n/translate';

interface SystemPromptFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateSystemPromptDto) => void;
  initialData: SystemPrompt | null;
  isSubmitting: boolean;
}

export const SystemPromptFormModal: React.FC<SystemPromptFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  isSubmitting
}) => {
  const { t } = useT();
  const [formData, setFormData] = useState<CreateSystemPromptDto>({
    promptKey: '',
    type: 'GENERATION',
    language: 'EN',
    content: ''
  });

  useEffect(() => {
     
    if (initialData) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFormData({
        promptKey: initialData.promptKey,
        type: initialData.type,
        language: initialData.language,
        content: initialData.content
      });
    } else {
       
      setFormData({
        promptKey: '',
        type: 'GENERATION',
        language: 'EN',
        content: ''
      });
    }
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-surface rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        <div className="p-6 border-b border-line flex justify-between items-center">
          <h2 className="text-xl font-semibold text-fg">
            {initialData
              ? t('admin.prompts.editTitle', { key: initialData.promptKey, version: initialData.version })
              : t('admin.prompts.createTitle')}
          </h2>
          <button 
            onClick={onClose}
            className="text-fg-subtle hover:text-fg-muted transition-colors text-2xl font-bold leading-none"
          >
            &times;
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          <form id="prompt-form" onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="flex flex-col">
                <label className="text-sm font-medium text-fg-soft mb-1">{t('admin.prompts.keyLabel')}</label>
                <input
                  type="text"
                  required
                  readOnly={!!initialData}
                  value={formData.promptKey}
                  onChange={(e) => setFormData({...formData, promptKey: e.target.value})}
                  className={`border border-line-strong rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 ${initialData ? 'bg-surface-3 text-fg-muted cursor-not-allowed' : ''}`}
                  placeholder={t('admin.prompts.keyPlaceholder')}
                />
              </div>

              <div className="flex flex-col">
                <label className="text-sm font-medium text-fg-soft mb-1">{t('admin.prompts.typeLabel')}</label>
                <select
                  required
                  disabled={!!initialData}
                  value={formData.type}
                  onChange={(e) => setFormData({...formData, type: e.target.value as PromptType})}
                  className={`border border-line-strong rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 ${initialData ? 'bg-surface-3 text-fg-muted cursor-not-allowed' : ''}`}
                >
                  <option value="GENERATION">GENERATION</option>
                  <option value="EVALUATION">EVALUATION</option>
                  <option value="LEARNING_PATH">LEARNING_PATH</option>
                </select>
              </div>

              <div className="flex flex-col">
                <label className="text-sm font-medium text-fg-soft mb-1">{t('admin.prompts.languageLabel')}</label>
                <select
                  required
                  disabled={!!initialData}
                  value={formData.language}
                  onChange={(e) => setFormData({...formData, language: e.target.value as PromptLanguage})}
                  className={`border border-line-strong rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 ${initialData ? 'bg-surface-3 text-fg-muted cursor-not-allowed' : ''}`}
                >
                  <option value="EN">{t('admin.prompts.langEn')}</option>
                  <option value="VI">{t('admin.prompts.langVi')}</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col h-96">
              <label className="text-sm font-medium text-fg-soft mb-1 flex justify-between">
                <span>{t('admin.prompts.contentLabel')}</span>
                <span className="text-xs text-fg-muted">{t('admin.prompts.variableHint', { example: '{{variable}}' })}</span>
              </label>
              <textarea
                required
                value={formData.content}
                onChange={(e) => setFormData({...formData, content: e.target.value})}
                className="w-full h-full p-4 border border-line-strong rounded-md text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary-500 bg-surface-2"
                placeholder={t('admin.prompts.contentPlaceholder')}
              ></textarea>
            </div>
          </form>
        </div>

        <div className="p-6 border-t border-line flex justify-end gap-3 bg-surface-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-line-strong rounded-md text-sm font-medium text-fg-soft hover:bg-surface-3 transition-colors"
          >
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            form="prompt-form"
            disabled={isSubmitting}
            className="px-4 py-2 bg-primary-600 border border-transparent rounded-md text-sm font-medium text-white hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:bg-primary-400 transition-colors shadow-sm"
          >
            {isSubmitting ? t('admin.prompts.savingDraft') : t('admin.prompts.saveDraft')}
          </button>
        </div>
      </div>
    </div>
  );
};
