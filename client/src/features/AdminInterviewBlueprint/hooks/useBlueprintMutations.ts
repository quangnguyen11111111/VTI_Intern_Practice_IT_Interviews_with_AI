// Tác dụng: Hook tạo/sửa blueprint phỏng vấn.
import { useCallback, useState } from 'react';
import { adminInterviewBlueprintApi } from '../../../services/api/adminInterviewBlueprintApi';
import type { BlueprintFormValues, InterviewBlueprint } from '../types';

export const useBlueprintMutations = () => {
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async (action: () => Promise<InterviewBlueprint | null>, fallbackMessage: string) => {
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
    (payload: BlueprintFormValues) => run(() => adminInterviewBlueprintApi.create(payload), 'Không thể tạo Blueprint.'),
    [run]
  );

  const update = useCallback(
    (id: string, payload: Partial<BlueprintFormValues>) =>
      run(() => adminInterviewBlueprintApi.update(id, payload), 'Không thể cập nhật Blueprint.'),
    [run]
  );

  const publish = useCallback(
    (id: string) => run(() => adminInterviewBlueprintApi.publish(id), 'Không thể publish Blueprint.'),
    [run]
  );

  const archive = useCallback(
    (id: string) => run(() => adminInterviewBlueprintApi.archive(id), 'Không thể lưu trữ Blueprint.'),
    [run]
  );

  return { isMutating, error, create, update, publish, archive };
};
