// Tác dụng: Hook thêm/sửa/xoá vị trí / cấp độ / công nghệ.
import { useState } from 'react';
import { adminRoleLevelTechApi } from '../../../services/api/adminRoleLevelTechApi';
import type { TaxonomyFormValues, TaxonomyItem, TaxonomyResource } from '../types';

export const useTaxonomyMutations = (resource: TaxonomyResource) => {
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async <T>(action: () => Promise<T>, fallbackMessage: string): Promise<T | null> => {
    setIsMutating(true);
    setError(null);
    try {
      return await action();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : fallbackMessage);
      return null;
    } finally {
      setIsMutating(false);
    }
  };

  const createItem = (payload: TaxonomyFormValues): Promise<TaxonomyItem | null> =>
    run(() => adminRoleLevelTechApi.create(resource, payload), 'Không tạo được bản ghi mới');

  const updateItem = (id: string, payload: Partial<TaxonomyFormValues>): Promise<TaxonomyItem | null> =>
    run(() => adminRoleLevelTechApi.update(resource, id, payload), 'Không cập nhật được bản ghi');

  const deleteItem = (id: string): Promise<boolean> =>
    run(async () => {
      await adminRoleLevelTechApi.remove(resource, id);
      return true;
    }, 'Không xoá được bản ghi').then((value) => value ?? false);

  return { isMutating, error, createItem, updateItem, deleteItem };
};
