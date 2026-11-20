// Tác dụng: Trang admin quản lý danh mục vị trí / cấp độ / công nghệ.
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTaxonomyList } from '../features/AdminRoleLevelTech/hooks/useTaxonomyList';
import { useTaxonomyMutations } from '../features/AdminRoleLevelTech/hooks/useTaxonomyMutations';
import { TaxonomyTable } from '../features/AdminRoleLevelTech/components/TaxonomyTable';
import { TaxonomyFormModal } from '../features/AdminRoleLevelTech/components/TaxonomyFormModal';
import type { TaxonomyFormValues, TaxonomyItem, TaxonomyResource } from '../features/AdminRoleLevelTech/types';
import { TAXONOMY_RESOURCE_LABEL } from '../features/AdminRoleLevelTech/types';

const RESOURCES: TaxonomyResource[] = ['roles', 'levels', 'technologies'];

const AdminRoleLevelTechPage: React.FC = () => {
  const [resource, setResource] = useState<TaxonomyResource>('roles');
  const { items, pagination, loading, error: fetchError, fetchItems } = useTaxonomyList(resource);
  const { createItem, updateItem, deleteItem, isMutating, error: mutationError } = useTaxonomyMutations(resource);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<TaxonomyItem | null>(null);

  useEffect(() => {
    fetchItems({ page: 1, limit: 50 });
  }, [fetchItems]);

  const handleCreate = () => {
    setEditingItem(null);
    setIsModalOpen(true);
  };

  const handleEdit = (item: TaxonomyItem) => {
    setEditingItem(item);
    setIsModalOpen(true);
  };

  const handleDelete = async (item: TaxonomyItem) => {
    if (!window.confirm(`Xoá (vô hiệu hoá) "${item.name}"?`)) return;
    const success = await deleteItem(item._id);
    if (success) fetchItems({ page: 1, limit: 50 });
  };

  const handleSubmit = async (payload: TaxonomyFormValues) => {
    const result = editingItem ? await updateItem(editingItem._id, payload) : await createItem(payload);
    if (result) {
      setIsModalOpen(false);
      fetchItems({ page: 1, limit: 50 });
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-fg">Quản trị danh mục Taxonomy</h1>
          <p className="text-fg-muted mt-1 text-sm">Quản lý Role, Level và Technology dùng trong thiết lập phỏng vấn.</p>
        </div>
        <Link
          to="/admin/metrics"
          className="px-4 py-2 bg-surface text-primary-600 border border-primary-400/30 rounded-md font-medium text-sm hover:bg-primary-500/15"
        >
          ← Về Dashboard
        </Link>
      </div>

      <div className="flex gap-2 mb-4 border-b border-line">
        {RESOURCES.map((r) => (
          <button
            key={r}
            onClick={() => setResource(r)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
              resource === r ? 'border-primary-600 text-primary-600' : 'border-transparent text-fg-muted hover:text-fg-soft'
            }`}
          >
            {TAXONOMY_RESOURCE_LABEL[r].plural}
          </button>
        ))}
      </div>

      <div className="flex justify-end mb-4">
        <button
          onClick={handleCreate}
          className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-md font-medium text-sm transition-colors shadow-sm"
        >
          + Thêm {TAXONOMY_RESOURCE_LABEL[resource].singular}
        </button>
      </div>

      {(fetchError || mutationError) && (
        <div className="bg-red-500/15 border-l-4 border-red-500 p-4 mb-6 rounded-md">
          <p className="text-red-700 font-medium">Lỗi: {fetchError || mutationError}</p>
        </div>
      )}

      <TaxonomyTable resource={resource} items={items} loading={loading} onEdit={handleEdit} onDelete={handleDelete} />

      {pagination && (
        <p className="text-xs text-fg-subtle mt-3 text-right">Tổng {pagination.total} bản ghi</p>
      )}

      <TaxonomyFormModal
        resource={resource}
        isOpen={isModalOpen}
        item={editingItem}
        isSubmitting={isMutating}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleSubmit}
      />
    </div>
  );
};

export default AdminRoleLevelTechPage;
