// Tác dụng: Hook tải sơ đồ luồng chức năng từ API admin (trạng thái tải, lỗi, tải lại).
import { useCallback, useEffect, useState } from 'react';

import { adminProjectMapApi } from '../../services/api/adminProjectMapApi';
import { describeError } from '../../i18n/errorMessages';
import type { ProjectMap } from './types';

const toMessage = (err: unknown) => describeError(err, 'projectMap.error.load');

export const useProjectMap = () => {
  const [map, setMap] = useState<ProjectMap | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMap = useCallback(() => {
    adminProjectMapApi
      .getProjectMap()
      .then((data) => {
        setMap(data);
        setError(null);
      })
      .catch((err: unknown) => setError(toMessage(err)))
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    fetchMap();
  }, [fetchMap]);

  const reload = useCallback(() => {
    setIsLoading(true);
    fetchMap();
  }, [fetchMap]);

  return { map, isLoading, error, reload };
};
