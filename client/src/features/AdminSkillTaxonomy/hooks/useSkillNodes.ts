// Tác dụng: Hook tải danh sách kỹ năng theo bộ lọc.
import { useCallback, useState } from 'react';
import { adminSkillNodeApi } from '../../../services/api/adminSkillNodeApi';
import { describeError } from '../../../i18n/errorMessages';
import type { GetSkillNodesParams, SkillNode, SkillNodePagination } from '../types';

export const useSkillNodes = () => {
  const [skillNodes, setSkillNodes] = useState<SkillNode[]>([]);
  const [pagination, setPagination] = useState<SkillNodePagination | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSkillNodes = useCallback(async (params?: GetSkillNodesParams) => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminSkillNodeApi.getSkillNodes(params);
      setSkillNodes(data.skillNodes);
      setPagination(data.pagination);
    } catch (err: unknown) {
      setError(describeError(err, 'admin.skills.error.load'));
    } finally {
      setLoading(false);
    }
  }, []);

  return { skillNodes, pagination, loading, error, fetchSkillNodes };
};
