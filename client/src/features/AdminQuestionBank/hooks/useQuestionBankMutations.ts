// Tác dụng: Hook thêm/sửa/duyệt/xoá câu hỏi, gọi AI soạn nháp và rà soát.
import { useCallback, useState } from 'react';
import { adminQuestionBankApi } from '../../../services/api/adminQuestionBankApi';
import { describeError } from '../../../i18n/errorMessages';
import type { MessageKey } from '../../../i18n/messages/vi';
import type {
  AiDraftRequest,
  QuestionBankFormValues,
  QuestionBankItem,
  QuestionReviewReport,
} from '../types';

export const useQuestionBankMutations = () => {
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async <T,>(action: () => Promise<T>, fallbackKey: MessageKey): Promise<T | null> => {
    setIsMutating(true);
    setError(null);
    try {
      return await action();
    } catch (err) {
      setError(describeError(err, fallbackKey));
      return null;
    } finally {
      setIsMutating(false);
    }
  }, []);

  const create = useCallback(
    (payload: QuestionBankFormValues) => run(() => adminQuestionBankApi.create(payload), 'admin.qb.error.create'),
    [run]
  );

  const update = useCallback(
    (id: string, payload: Partial<QuestionBankFormValues>) =>
      run(() => adminQuestionBankApi.update(id, payload), 'admin.qb.error.update'),
    [run]
  );

  const aiDraft = useCallback(
    (payload: AiDraftRequest) => run(() => adminQuestionBankApi.aiDraft(payload), 'admin.qb.error.aiDraft'),
    [run]
  );

  const review = useCallback(
    (id: string) => run(() => adminQuestionBankApi.review(id), 'admin.qb.error.review'),
    [run]
  );

  const publish = useCallback(
    (id: string) => run(() => adminQuestionBankApi.publish(id), 'admin.qb.error.publish'),
    [run]
  );

  const retire = useCallback(
    (id: string) => run(() => adminQuestionBankApi.retire(id), 'admin.qb.error.retire'),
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
