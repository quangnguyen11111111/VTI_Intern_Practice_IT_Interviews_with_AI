// Tác dụng: Hook tạo/sửa blueprint phỏng vấn.
import { useCallback, useState } from 'react';
import { adminInterviewBlueprintApi } from '../../../services/api/adminInterviewBlueprintApi';
import { describeError } from '../../../i18n/errorMessages';
import type { MessageKey } from '../../../i18n/messages/vi';
import type { BlueprintFormValues, InterviewBlueprint } from '../types';

export const useBlueprintMutations = () => {
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async (action: () => Promise<InterviewBlueprint | null>, fallbackKey: MessageKey) => {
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
    (payload: BlueprintFormValues) => run(() => adminInterviewBlueprintApi.create(payload), 'admin.bp.error.create'),
    [run]
  );

  const update = useCallback(
    (id: string, payload: Partial<BlueprintFormValues>) =>
      run(() => adminInterviewBlueprintApi.update(id, payload), 'admin.bp.error.update'),
    [run]
  );

  const publish = useCallback(
    (id: string) => run(() => adminInterviewBlueprintApi.publish(id), 'admin.bp.error.publish'),
    [run]
  );

  const archive = useCallback(
    (id: string) => run(() => adminInterviewBlueprintApi.archive(id), 'admin.bp.error.archive'),
    [run]
  );

  return { isMutating, error, create, update, publish, archive };
};
