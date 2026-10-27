import { useEffect, useState } from 'react';
import { adminTaxonomyApi } from '../../../services/api/adminTaxonomyApi';

export interface RoleLevelOption {
  _id: string;
  code: string;
  name: string;
}

export const useRoleLevelOptions = () => {
  const [roles, setRoles] = useState<RoleLevelOption[]>([]);
  const [levels, setLevels] = useState<RoleLevelOption[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const [roleResult, levelResult] = await Promise.all([
          adminTaxonomyApi.list('roles', { limit: 200, status: 'ACTIVE' }),
          adminTaxonomyApi.list('levels', { limit: 200, status: 'ACTIVE' }),
        ]);
        if (cancelled) return;
        setRoles(roleResult.items.map((r) => ({ _id: r._id, code: r.code, name: r.name })));
        setLevels(levelResult.items.map((l) => ({ _id: l._id, code: l.code, name: l.name })));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return { roles, levels, loading };
};
