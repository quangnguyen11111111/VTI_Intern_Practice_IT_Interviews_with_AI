// Tác dụng: Hook tải và lưu bộ trọng số Fit policy cho trang admin.
import { useCallback, useEffect, useState } from 'react';
import { adminFitPolicyApi, type UpdateFitPolicyPayload } from '../../services/api/adminFitPolicyApi';
import type { FitPolicy } from '../../types/intake';

export const useAdminFitPolicy = () => {
  const [policies, setPolicies] = useState<FitPolicy[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setPolicies(await adminFitPolicyApi.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách FitPolicy.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timeoutId);
  }, [load]);

  const createDraft = useCallback(async () => {
    setIsMutating(true);
    setError(null);
    try {
      await adminFitPolicyApi.createDraft();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo bản DRAFT mới.');
    } finally {
      setIsMutating(false);
    }
  }, [load]);

  const update = useCallback(
    async (id: string, patch: UpdateFitPolicyPayload) => {
      setIsMutating(true);
      setError(null);
      try {
        await adminFitPolicyApi.update(id, patch);
        await load();
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Không thể lưu FitPolicy.');
        return false;
      } finally {
        setIsMutating(false);
      }
    },
    [load]
  );

  const publish = useCallback(
    async (id: string) => {
      if (!window.confirm('Publish bản FitPolicy này? Phiên bản đang PUBLISHED hiện tại sẽ chuyển sang ARCHIVED.')) return false;
      setIsMutating(true);
      setError(null);
      try {
        await adminFitPolicyApi.publish(id);
        await load();
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Không thể publish FitPolicy.');
        return false;
      } finally {
        setIsMutating(false);
      }
    },
    [load]
  );

  return { policies, isLoading, isMutating, error, createDraft, update, publish };
};
