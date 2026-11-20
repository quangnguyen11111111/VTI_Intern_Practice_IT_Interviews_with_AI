// Tác dụng: Trang admin quản lý blueprint phỏng vấn.
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useBlueprintList } from '../features/AdminInterviewBlueprint/hooks/useBlueprintList';
import { useBlueprintMutations } from '../features/AdminInterviewBlueprint/hooks/useBlueprintMutations';
import { useRoleLevelOptions } from '../features/AdminInterviewBlueprint/hooks/useRoleLevelOptions';
import { BlueprintTable } from '../features/AdminInterviewBlueprint/components/BlueprintTable';
import { BlueprintFormModal } from '../features/AdminInterviewBlueprint/components/BlueprintFormModal';
import type { GetBlueprintParams, InterviewBlueprint } from '../features/AdminInterviewBlueprint/types';

const AdminInterviewBlueprintPage: React.FC = () => {
  const { items, pagination, loading, error: fetchError, fetchItems } = useBlueprintList();
  const { roles, levels } = useRoleLevelOptions();
  const { isMutating, error: mutationError, create, update, publish, archive } = useBlueprintMutations();

  const [filters, setFilters] = useState<GetBlueprintParams>({ page: 1, limit: 20 });
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InterviewBlueprint | null>(null);

  const reload = () => void fetchItems(filters);

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const handleCreate = () => {
    setEditingItem(null);
    setIsFormOpen(true);
  };

  const handleEdit = (item: InterviewBlueprint) => {
    setEditingItem(item);
    setIsFormOpen(true);
  };

  const handleSubmit = async (values: Parameters<typeof create>[0]) => {
    const result = editingItem ? await update(editingItem._id, values) : await create(values);
    if (result) {
      setIsFormOpen(false);
      reload();
    }
  };

  const handlePublish = async (item: InterviewBlueprint) => {
    if (!window.confirm(`Publish Blueprint "${item.name}"? Bản PUBLISHED khác cùng role/level sẽ bị thay thế.`)) return;
    if (await publish(item._id)) reload();
  };

  const handleArchive = async (item: InterviewBlueprint) => {
    if (!window.confirm(`Lưu trữ (archive) Blueprint "${item.name}"?`)) return;
    if (await archive(item._id)) reload();
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-fg">Quản trị Blueprint phỏng vấn</h1>
          <p className="text-fg-muted mt-1 text-sm">
            Cấu hình số câu hỏi, phân phối độ khó và tỉ lệ nguồn câu hỏi cho từng cặp role/level.
          </p>
        </div>
        <Link
          to="/admin/question-bank"
          className="px-4 py-2 bg-surface text-primary-600 border border-primary-400/30 rounded-md font-medium text-sm hover:bg-primary-500/15"
        >
          ← Ngân hàng câu hỏi
        </Link>
      </div>

      <div className="flex flex-wrap gap-2 justify-between items-center mb-4">
        <div className="flex flex-wrap gap-2">
          <select
            value={filters.roleId ?? ''}
            onChange={(e) => setFilters((f) => ({ ...f, roleId: e.target.value || undefined, page: 1 }))}
            className="border border-line rounded-md px-3 py-2 text-sm text-fg-soft bg-surface"
          >
            <option value="">Mọi role</option>
            {roles.map((role) => (
              <option key={role._id} value={role._id}>
                {role.name}
              </option>
            ))}
          </select>
          <select
            value={filters.levelId ?? ''}
            onChange={(e) => setFilters((f) => ({ ...f, levelId: e.target.value || undefined, page: 1 }))}
            className="border border-line rounded-md px-3 py-2 text-sm text-fg-soft bg-surface"
          >
            <option value="">Mọi level</option>
            {levels.map((level) => (
              <option key={level._id} value={level._id}>
                {level.name}
              </option>
            ))}
          </select>
          <select
            value={filters.status ?? ''}
            onChange={(e) =>
              setFilters((f) => ({ ...f, status: (e.target.value || undefined) as GetBlueprintParams['status'], page: 1 }))
            }
            className="border border-line rounded-md px-3 py-2 text-sm text-fg-soft bg-surface"
          >
            <option value="">Mọi trạng thái</option>
            <option value="DRAFT">DRAFT</option>
            <option value="PUBLISHED">PUBLISHED</option>
            <option value="ARCHIVED">ARCHIVED</option>
          </select>
        </div>
        <button
          onClick={handleCreate}
          className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-md font-medium text-sm shadow-sm"
        >
          + Tạo Blueprint
        </button>
      </div>

      {(fetchError || mutationError) && (
        <div className="bg-red-500/15 border-l-4 border-red-500 p-4 mb-6 rounded-md">
          <p className="text-red-700 font-medium">Lỗi: {fetchError || mutationError}</p>
        </div>
      )}

      <BlueprintTable
        items={items}
        roles={roles}
        levels={levels}
        loading={loading}
        onEdit={handleEdit}
        onPublish={handlePublish}
        onArchive={handleArchive}
      />

      {pagination && (
        <div className="flex justify-between items-center mt-3">
          <p className="text-xs text-fg-subtle">Tổng {pagination.total} Blueprint</p>
          <div className="flex gap-2">
            <button
              disabled={pagination.page <= 1}
              onClick={() => setFilters((f) => ({ ...f, page: (f.page ?? 1) - 1 }))}
              className="px-3 py-1.5 text-xs font-medium text-fg-muted border border-line rounded-md disabled:opacity-40"
            >
              ← Trước
            </button>
            <span className="text-xs text-fg-muted py-1.5">
              Trang {pagination.page}/{pagination.totalPages || 1}
            </span>
            <button
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setFilters((f) => ({ ...f, page: (f.page ?? 1) + 1 }))}
              className="px-3 py-1.5 text-xs font-medium text-fg-muted border border-line rounded-md disabled:opacity-40"
            >
              Sau →
            </button>
          </div>
        </div>
      )}

      <BlueprintFormModal
        key={isFormOpen ? (editingItem?._id ?? 'new') : 'closed'}
        isOpen={isFormOpen}
        item={editingItem}
        roles={roles}
        levels={levels}
        isSubmitting={isMutating}
        onClose={() => setIsFormOpen(false)}
        onSubmit={handleSubmit}
      />
    </div>
  );
};

export default AdminInterviewBlueprintPage;
