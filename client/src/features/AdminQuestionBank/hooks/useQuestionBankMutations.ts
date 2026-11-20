// Tác dụng: Hook thêm/sửa/duyệt/xoá câu hỏi, gọi AI soạn nháp và rà soát.
import { useCallback, useState } from 'react';
import { adminQuestionBankApi } from '../../../services/api/adminQuestionBankApi';
import type {
  AiDraftRequest,
  QuestionBankFormValues,
  QuestionBankItem,
  QuestionReviewReport,
} from '../types';

export const useQuestionBankMutations = () => {
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async <T,>(action: () => Promise<T>, fallbackMessage: string): Promise<T | null> => {
    setIsMutating(true);
    setError(null);
    try {
      return await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : fallbackMessage);
      return null;
    } finally {
      setIsMutating(false);
    }
  }, []);

  const create = useCallback(
    (payload: QuestionBankFormValues) => run(() => adminQuestionBankApi.create(payload), 'Không thể tạo câu hỏi.'),
    [run]
  );

  const update = useCallback(
    (id: string, payload: Partial<QuestionBankFormValues>) =>
      run(() => adminQuestionBankApi.update(id, payload), 'Không thể cập nhật câu hỏi.'),
    [run]
  );

  const aiDraft = useCallback(
    (payload: AiDraftRequest) => run(() => adminQuestionBankApi.aiDraft(payload), 'Không thể soạn câu hỏi bằng AI.'),
    [run]
  );

  const review = useCallback(
    (id: string) => run(() => adminQuestionBankApi.review(id), 'Không thể chạy kiểm duyệt gợi ý.'),
    [run]
  );

  const publish = useCallback(
    (id: string) => run(() => adminQuestionBankApi.publish(id), 'Không thể publish câu hỏi.'),
    [run]
  );

  const retire = useCallback(
    (id: string) => run(() => adminQuestionBankApi.retire(id), 'Không thể retire câu hỏi.'),
    [run]
  );

  return {
    isMutating,
    error,
    create: create as (payload: QuestionBankFormValues) => Promise<QuestionBankItem | null>,
    update: update as (id: string, payload: Partial<QuestionBankFormValues>) => Promise<QuestionBankItem | null>,
    aiDraft: aiDraft as (payload: AiDraftRequest) => Promise<QuestionBankItem[] | null>,
    review: review as (id: string) => Promise<QuestionReviewReport | null>,
    publish: publish as (id: string) => Promise<QuestionBankItem | null>,
    retire: retire as (id: string) => Promise<QuestionBankItem | null>,
  };
};
