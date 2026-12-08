// Tác dụng: Hook tạo / kích hoạt / sửa system prompt.
import { useState } from 'react';
import { adminSystemPromptApi } from '../../../services/api/adminSystemPromptApi';
import { describeError } from '../../../i18n/errorMessages';
import type { CreateSystemPromptDto, SystemPrompt } from '../types';

export const usePromptMutations = () => {
  const [isMutating, setIsMutating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const createDraft = async (payload: CreateSystemPromptDto): Promise<SystemPrompt | null> => {
    setIsMutating(true);
    setError(null);
    try {
      const result = await adminSystemPromptApi.createDraft(payload);
      return result;
    } catch (err: unknown) {
      setError(describeError(err, 'admin.prompts.error.create'));
      return null;
    } finally {
      setIsMutating(false);
    }
  };

  const publishPrompt = async (id: string): Promise<SystemPrompt | null> => {
    setIsMutating(true);
    setError(null);
    try {
      const result = await adminSystemPromptApi.publishPrompt(id);
      return result;
    } catch (err: unknown) {
      setError(describeError(err, 'admin.prompts.error.publish'));
      return null;
    } finally {
      setIsMutating(false);
    }
  };

  const rollbackPrompt = async (id: string): Promise<SystemPrompt | null> => {
    setIsMutating(true);
    setError(null);
    try {
      const result = await adminSystemPromptApi.rollbackPrompt(id);
      return result;
    } catch (err: unknown) {
      setError(describeError(err, 'admin.prompts.error.rollback'));
      return null;
    } finally {
      setIsMutating(false);
    }
  };

  return {
    isMutating,
    error,
    createDraft,
    publishPrompt,
    rollbackPrompt
  };
};
