// Tác dụng: Hook xử lý form chuẩn bị phỏng vấn thủ công: tải danh mục, tạo phiên.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { interviewApi, type BaseEntity } from '../../services/api/interviewApi';
import { useT } from '../../i18n/translate';
import { describeError } from '../../i18n/errorMessages';
import { SetupMode, type ManualSetupFormData, type JDUploadFormData, type UseInterviewSetupReturn } from './types';

export const useInterviewSetup = (): UseInterviewSetupReturn => {
  const navigate = useNavigate();
  const { t } = useT();
  const [activeMode, setActiveMode] = useState<SetupMode>(SetupMode.MANUAL);

  const manualForm = useForm<ManualSetupFormData>({
    defaultValues: {
      jobPosition: '',
      level: '',
      techStacks: [],
    }
  });

  const jdForm = useForm<JDUploadFormData>({
    defaultValues: {
      jdFile: null,
    }
  });

  // States for dynamic data
  const [roles, setRoles] = useState<BaseEntity[]>([]);
  const [levels, setLevels] = useState<BaseEntity[]>([]);
  const [technologies, setTechnologies] = useState<BaseEntity[]>([]);
  const [isFetchingData, setIsFetchingData] = useState<boolean>(true);

  // States for form submission
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch initial data (Roles & Levels)
  useEffect(() => {
    const fetchInitialData = async () => {
      setIsFetchingData(true);
      try {
        const [fetchedRoles, fetchedLevels] = await Promise.all([
          interviewApi.fetchRoles(),
          interviewApi.fetchLevels(),
        ]);
        setRoles(fetchedRoles);
        setLevels(fetchedLevels);
      } catch (err) {
        console.error('Lỗi khi lấy dữ liệu cấu hình:', err);
        setError(describeError(err, 'setup.error.loadConfig'));
      } finally {
        setIsFetchingData(false);
      }
    };

    fetchInitialData();
  }, []);

  // Watch jobPosition to fetch related technologies
  // eslint-disable-next-line react-hooks/incompatible-library
  const jobPosition = manualForm.watch('jobPosition');

  useEffect(() => {
    const fetchTechsByRole = async () => {
      if (!jobPosition) {
        setTechnologies([]);
        manualForm.setValue('techStacks', []);
        return;
      }
      
      try {
        const fetchedTechs = await interviewApi.fetchTechnologies(jobPosition);
        setTechnologies(fetchedTechs);
        // Clear selected tech stacks that are no longer in the new list
        const currentTechs = manualForm.getValues('techStacks');
        const validTechIds = fetchedTechs.map(t => t._id);
        const newTechs = currentTechs.filter(id => validTechIds.includes(id));
        manualForm.setValue('techStacks', newTechs);
      } catch (err) {
        console.error('Lỗi khi lấy công nghệ:', err);
      }
    };

    fetchTechsByRole();
  }, [jobPosition, manualForm]);


  const onSubmitManual = async (data: ManualSetupFormData) => {
    // Validate manually for techStacks since it's a custom field
    if (data.techStacks.length === 0) {
      setError(t('setup.error.techRequired'));
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const session = await interviewApi.setupInterview(data);
      
      const id = (session as any)._id || (session as any).id;
      if (id) {
        navigate(`/interview/${id}`);
      } else {
        throw new Error(t('setup.error.noSessionId'));
      }
    } catch (err) {
      console.error('Lỗi thiết lập phỏng vấn:', err);
      setError(describeError(err, 'setup.error.createFailed'));
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmitJd = async (data: JDUploadFormData) => {
    if (!data.jdFile || data.jdFile.length === 0) {
      setError(t('setup.error.jdFileRequired'));
      return;
    }



    setIsLoading(true);
    setError(null);

    try {
      // Create FormData to upload file
      const formData = new FormData();
      formData.append('jdFile', data.jdFile[0]);

      const session = await interviewApi.uploadJdInterview(formData);
      
      const id = (session as any)._id || (session as any).id;
      if (id) {
        navigate(`/interview/${id}`);
      } else {
        throw new Error(t('setup.error.noSessionId'));
      }
    } catch (err) {
      console.error('Lỗi tải lên JD:', err);
      setError(describeError(err, 'setup.error.jdUploadFailed'));
    } finally {
      setIsLoading(false);
    }
  };

  return {
    manualForm,
    jdForm,
    activeMode,
    setActiveMode,
    isLoading,
    isFetchingData,
    error,
    roles,
    levels,
    technologies,
    onSubmitManual,
    onSubmitJd,
  };
};

