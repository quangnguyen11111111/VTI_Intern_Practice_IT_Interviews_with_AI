import { useCallback, useEffect, useState } from 'react';
import { intakeApi } from '../../services/api/intakeApi';
import type { CandidateProfile } from '../../types/intake';

export const useCvHub = () => {
  const [profiles, setProfiles] = useState<CandidateProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await intakeApi.listCandidateProfiles();
      setProfiles(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách CV đã lưu.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timeoutId);
  }, [load]);

  const uploadFile = useCallback(
    async (file: File) => {
      setIsUploading(true);
      setError(null);
      try {
        await intakeApi.createCandidateProfile({ file });
        await load();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Không thể tải lên CV.');
      } finally {
        setIsUploading(false);
      }
    },
    [load]
  );

  const uploadText = useCallback(
    async (text: string) => {
      setIsUploading(true);
      setError(null);
      try {
        await intakeApi.createCandidateProfile({ text });
        await load();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Không thể xử lý nội dung CV.');
      } finally {
        setIsUploading(false);
      }
    },
    [load]
  );

  const remove = useCallback(
    async (id: string) => {
      setIsDeleting(id);
      try {
        await intakeApi.deleteCandidateProfile(id);
        setProfiles((prev) => prev.filter((item) => item._id !== id));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Không thể xóa CV.');
      } finally {
        setIsDeleting(null);
      }
    },
    []
  );

  return { profiles, isLoading, isUploading, isDeleting, error, uploadFile, uploadText, remove, reload: load };
};
