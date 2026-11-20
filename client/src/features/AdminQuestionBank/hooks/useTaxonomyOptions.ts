// Tác dụng: Hook tải danh sách vị trí, cấp độ, công nghệ, kỹ năng để chọn trong form câu hỏi.
import { useEffect, useState } from 'react';
import { adminRoleLevelTechApi } from '../../../services/api/adminRoleLevelTechApi';
import { adminSkillNodeApi } from '../../../services/api/adminSkillNodeApi';

export interface TaxonomyOption {
  _id: string;
  code: string;
  name: string;
}

// Options lists for the question bank's role/level/technology/skill pickers. Fetched once —
// these taxonomies change rarely compared to question bank content — and reused across the
// filter bar and the create/edit form.
export const useTaxonomyOptions = () => {
  const [roles, setRoles] = useState<TaxonomyOption[]>([]);
  const [levels, setLevels] = useState<TaxonomyOption[]>([]);
  const [technologies, setTechnologies] = useState<TaxonomyOption[]>([]);
  const [skills, setSkills] = useState<TaxonomyOption[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const [roleResult, levelResult, techResult, skillResult] = await Promise.all([
          adminRoleLevelTechApi.list('roles', { limit: 200, status: 'ACTIVE' }),
          adminRoleLevelTechApi.list('levels', { limit: 200, status: 'ACTIVE' }),
          adminRoleLevelTechApi.list('technologies', { limit: 200, status: 'ACTIVE' }),
          adminSkillNodeApi.getSkillNodes({ limit: 500, status: 'ACTIVE' }),
        ]);
        if (cancelled) return;
        setRoles(roleResult.items.map((r) => ({ _id: r._id, code: r.code, name: r.name })));
        setLevels(levelResult.items.map((l) => ({ _id: l._id, code: l.code, name: l.name })));
        setTechnologies(techResult.items.map((t) => ({ _id: t._id, code: t.code, name: t.name })));
        setSkills(skillResult.skillNodes.map((s) => ({ _id: s._id, code: s.code, name: s.name.en })));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return { roles, levels, technologies, skills, loading };
};
