// Tác dụng: Hook tải danh sách câu hỏi theo bộ lọc và phân trang.
import { useCallback, useState } from 'react';
import { adminQuestionBankApi } from '../../../services/api/adminQuestionBankApi';
import { describeError } from '../../../i18n/errorMessages';
import type { GetQuestionBankParams, QuestionBankItem, QuestionBankPagination } from '../types';

export const useQuestionBankList = () => {
  const [items, setItems] = useState<QuestionBankItem[]>([]);
  const [pagination, setPagination] = useState<QuestionBankPagination | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchItems = useCallback(async (params: GetQuestionBankParams) => {
    setLoading(true);
    setError(null);
    try {
      const result = await adminQuestionBankApi.list(params);
      setItems(result.items);
      setPagination(result.pagination);
    } catch (err) {
      setError(describeError(err, 'admin.qb.error.load'));
    } finally {
      setLoading(false);
    }
  }, []);

  return { items, pagination, loading, error, fetchItems };
};
