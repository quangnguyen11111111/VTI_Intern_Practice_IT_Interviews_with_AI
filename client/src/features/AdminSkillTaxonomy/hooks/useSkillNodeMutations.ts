// Tác dụng: Hook sửa / duyệt kỹ năng.
import { useState } from 'react';
import { adminSkillNodeApi } from '../../../services/api/adminSkillNodeApi';
import type { SkillNode, UpdateSkillNodeDto } from '../types';

export const useSkillNodeMutations = () => {
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateSkillNode = async (id: string, payload: UpdateSkillNodeDto): Promise<SkillNode | null> => {
    setIsMutating(true);
    setError(null);
    try {
      return await adminSkillNodeApi.updateSkillNode(id, payload);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Không cập nhật được SkillNode');
      return null;
    } finally {
      setIsMutating(false);
    }
  };

  const approveSkillNode = async (id: string): Promise<SkillNode | null> => {
    setIsMutating(true);
    setError(null);
    try {
      return await adminSkillNodeApi.approveSkillNode(id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Không duyệt được SkillNode');
      return null;
    } finally {
      setIsMutating(false);
    }
  };

  return { isMutating, error, updateSkillNode, approveSkillNode };
};
