// Tác dụng: Hook tải danh sách CV, JD và CV theo JD đã lưu cho trang CV Hub.
import { useCallback, useEffect, useState } from 'react';
import { intakeApi } from '../../services/api/intakeApi';
import { fitApi } from '../../services/api/fitApi';
import type { CandidateProfile, TailoredCvListItem } from '../../types/intake';

export const useCvHub = () => {
  const [profiles, setProfiles] = useState<CandidateProfile[]>([]);
  const [tailoredCvs, setTailoredCvs] = useState<TailoredCvListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadTailored = useCallback(async () => {
    try {
      setTailoredCvs(await fitApi.listTailoredCvs());
    } catch {
      // Secondary list: the CV hub stays usable without it.
      setTailoredCvs([]);
    }
  }, []);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [data] = await Promise.all([intakeApi.listCandidateProfiles(), loadTailored()]);
      setProfiles(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách CV đã lưu.');
    } finally {
      setIsLoading(false);
    }
  }, [loadTailored]);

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
        // Deleting a profile cascades to its fit assessments and their tailored CVs.
        await loadTailored();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Không thể xóa CV.');
      } finally {
        setIsDeleting(null);
      }
    },
    [loadTailored]
  );

  return { profiles, tailoredCvs, isLoading, isUploading, isDeleting, error, uploadFile, uploadText, remove, reload: load };
};
