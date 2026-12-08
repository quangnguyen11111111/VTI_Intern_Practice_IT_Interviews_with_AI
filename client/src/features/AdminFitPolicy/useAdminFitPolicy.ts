// Tác dụng: Hook tải và lưu bộ trọng số Fit policy cho trang admin.
import { useCallback, useEffect, useState } from 'react';
import { adminFitPolicyApi, type UpdateFitPolicyPayload } from '../../services/api/adminFitPolicyApi';
import type { FitPolicy } from '../../types/intake';
import { translate } from '../../i18n/translate';
import { getLanguage } from '../../i18n/languageStore';
import { describeError } from '../../i18n/errorMessages';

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
      setError(describeError(err, 'admin.fitPolicy.error.load'));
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
      setError(describeError(err, 'admin.fitPolicy.error.create'));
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
        setError(describeError(err, 'admin.fitPolicy.error.save'));
        return false;
      } finally {
        setIsMutating(false);
      }
    },
    [load]
  );

  const publish = useCallback(
    async (id: string) => {
      if (!window.confirm(translate(getLanguage(), 'admin.fitPolicy.confirmPublish'))) return false;
      setIsMutating(true);
      setError(null);
      try {
        await adminFitPolicyApi.publish(id);
        await load();
        return true;
      } catch (err) {
        setError(describeError(err, 'admin.fitPolicy.error.publish'));
        return false;
      } finally {
        setIsMutating(false);
      }
    },
    [load]
  );

  return { policies, isLoading, isMutating, error, createDraft, update, publish };
};
