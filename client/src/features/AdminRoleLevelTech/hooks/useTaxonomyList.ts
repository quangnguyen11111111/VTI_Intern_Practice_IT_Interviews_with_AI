// Tác dụng: Hook tải danh sách vị trí / cấp độ / công nghệ.
import { useCallback, useState } from 'react';
import { adminRoleLevelTechApi } from '../../../services/api/adminRoleLevelTechApi';
import { describeError } from '../../../i18n/errorMessages';
import type { GetTaxonomyParams, TaxonomyItem, TaxonomyPagination, TaxonomyResource } from '../types';

export const useTaxonomyList = (resource: TaxonomyResource) => {
  const [items, setItems] = useState<TaxonomyItem[]>([]);
  const [pagination, setPagination] = useState<TaxonomyPagination | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchItems = useCallback(
    async (params?: GetTaxonomyParams) => {
      setLoading(true);
      setError(null);
      try {
        const data = await adminRoleLevelTechApi.list(resource, params);
        setItems(data.items);
        setPagination(data.pagination);
      } catch (err: unknown) {
        setError(describeError(err, 'admin.catalog.error.load'));
      } finally {
        setLoading(false);
      }
    },
    [resource]
  );

  return { items, pagination, loading, error, fetchItems };
};
