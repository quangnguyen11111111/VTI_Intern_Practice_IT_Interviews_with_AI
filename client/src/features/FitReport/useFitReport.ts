// Tác dụng: Hook tải báo cáo độ phù hợp và xử lý xác nhận kỹ năng.
import { useCallback, useEffect, useState } from 'react';
import { fitApi } from '../../services/api/fitApi';
import { intakeApi } from '../../services/api/intakeApi';
import type { FitAssessment, JobRequirementProfile } from '../../types/intake';

export const useFitReport = (id: string | undefined) => {
  const [assessment, setAssessment] = useState<FitAssessment | null>(null);
  const [jobProfile, setJobProfile] = useState<JobRequirementProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAcknowledging, setIsAcknowledging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    try {
      const [fetchedAssessment, jobProfiles] = await Promise.all([fitApi.getById(id), intakeApi.listJobProfiles()]);
      setAssessment(fetchedAssessment);
      setJobProfile(jobProfiles.find((item) => item._id === fetchedAssessment.jobProfileId) ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải báo cáo độ phù hợp.');
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timeoutId);
  }, [load]);

  const acknowledge = useCallback(async () => {
    if (!assessment) return;
    setIsAcknowledging(true);
    try {
      const updated = await fitApi.acknowledge(assessment._id);
      setAssessment(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xác nhận báo cáo.');
    } finally {
      setIsAcknowledging(false);
    }
  }, [assessment]);

  return { assessment, setAssessment, jobProfile, isLoading, isAcknowledging, error, acknowledge, reload: load };
};
