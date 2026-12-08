// Tác dụng: Hook tải danh sách blueprint phỏng vấn.
import { useCallback, useState } from 'react';
import { adminInterviewBlueprintApi } from '../../../services/api/adminInterviewBlueprintApi';
import { describeError } from '../../../i18n/errorMessages';
import type { BlueprintPagination, GetBlueprintParams, InterviewBlueprint } from '../types';

export const useBlueprintList = () => {
  const [items, setItems] = useState<InterviewBlueprint[]>([]);
  const [pagination, setPagination] = useState<BlueprintPagination | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchItems = useCallback(async (params: GetBlueprintParams) => {
    setLoading(true);
    setError(null);
    try {
      const result = await adminInterviewBlueprintApi.list(params);
      setItems(result.blueprints);
      setPagination(result.pagination);
    } catch (err) {
      setError(describeError(err, 'admin.bp.error.load'));
    } finally {
      setLoading(false);
    }
  }, []);

  return { items, pagination, loading, error, fetchItems };
};
