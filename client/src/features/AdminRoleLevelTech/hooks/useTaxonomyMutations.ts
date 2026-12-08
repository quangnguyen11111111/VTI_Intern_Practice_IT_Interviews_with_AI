// Tác dụng: Hook thêm/sửa/xoá vị trí / cấp độ / công nghệ.
import { useState } from 'react';
import { adminRoleLevelTechApi } from '../../../services/api/adminRoleLevelTechApi';
import { describeError } from '../../../i18n/errorMessages';
import type { MessageKey } from '../../../i18n/messages/vi';
import type { TaxonomyFormValues, TaxonomyItem, TaxonomyResource } from '../types';

export const useTaxonomyMutations = (resource: TaxonomyResource) => {
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async <T>(action: () => Promise<T>, fallbackKey: MessageKey): Promise<T | null> => {
    setIsMutating(true);
    setError(null);
    try {
      return await action();
    } catch (err: unknown) {
      setError(describeError(err, fallbackKey));
      return null;
    } finally {
      setIsMutating(false);
    }
  };

  const createItem = (payload: TaxonomyFormValues): Promise<TaxonomyItem | null> =>
    run(() => adminRoleLevelTechApi.create(resource, payload), 'admin.catalog.error.create');

  const updateItem = (id: string, payload: Partial<TaxonomyFormValues>): Promise<TaxonomyItem | null> =>
    run(() => adminRoleLevelTechApi.update(resource, id, payload), 'admin.catalog.error.update');

  const deleteItem = (id: string): Promise<boolean> =>
    run(async () => {
      await adminRoleLevelTechApi.remove(resource, id);
      return true;
    }, 'admin.catalog.error.delete').then((value) => value ?? false);

  return { isMutating, error, createItem, updateItem, deleteItem };
};
