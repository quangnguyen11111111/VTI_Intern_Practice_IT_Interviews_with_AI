// Tác dụng: Hook tải danh sách system prompt theo bộ lọc.
import { useState, useCallback } from 'react';
import { adminSystemPromptApi } from '../../../services/api/adminSystemPromptApi';
import { describeError } from '../../../i18n/errorMessages';
import type { SystemPrompt, GetSystemPromptsParams } from '../types';

export const useSystemPrompts = () => {
  const [prompts, setPrompts] = useState<SystemPrompt[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPrompts = useCallback(async (params?: GetSystemPromptsParams) => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminSystemPromptApi.getPrompts(params);
      setPrompts(data);
    } catch (err: unknown) {
      setError(describeError(err, 'admin.prompts.error.load'));
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    prompts,
    loading,
    error,
    fetchPrompts
  };
};
