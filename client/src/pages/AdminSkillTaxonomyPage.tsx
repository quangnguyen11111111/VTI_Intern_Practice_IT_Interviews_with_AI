// Tác dụng: Trang admin quản lý cây kỹ năng.
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSkillNodes } from '../features/AdminSkillTaxonomy/hooks/useSkillNodes';
import { useSkillNodeMutations } from '../features/AdminSkillTaxonomy/hooks/useSkillNodeMutations';
import { SkillNodeFilter } from '../features/AdminSkillTaxonomy/components/SkillNodeFilter';
import { SkillNodeList } from '../features/AdminSkillTaxonomy/components/SkillNodeList';
import { SkillNodeEditModal } from '../features/AdminSkillTaxonomy/components/SkillNodeEditModal';
import type { SkillNode, SkillNodeKind, SkillNodeStatus, UpdateSkillNodeDto } from '../features/AdminSkillTaxonomy/types';
import { useT } from '../i18n/translate';

const AdminSkillTaxonomyPage: React.FC = () => {
  const { t, tRich } = useT();
  const { skillNodes, pagination, loading, error: fetchError, fetchSkillNodes } = useSkillNodes();
  const { updateSkillNode, approveSkillNode, isMutating, error: mutationError } = useSkillNodeMutations();

  const [filters, setFilters] = useState<{ status?: SkillNodeStatus | ''; kind?: SkillNodeKind | ''; search?: string }>({});
  const [page, setPage] = useState(1);
  const [editingNode, setEditingNode] = useState<SkillNode | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const cleanFilters = () => ({
    page,
    limit: 20,
    status: (filters.status || undefined) as SkillNodeStatus | undefined,
    kind: (filters.kind || undefined) as SkillNodeKind | undefined,
    search: filters.search || undefined,
  });

  useEffect(() => {
    fetchSkillNodes(cleanFilters());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchSkillNodes, filters, page]);

  const handleFilterChange = (key: 'status' | 'kind' | 'search', value: string) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleEdit = (node: SkillNode) => {
    setEditingNode(node);
    setIsModalOpen(true);
  };

  const handleEditSubmit = async (payload: UpdateSkillNodeDto) => {
    if (!editingNode) return;
    const result = await updateSkillNode(editingNode._id, payload);
    if (result) {
      setIsModalOpen(false);
      fetchSkillNodes(cleanFilters());
    }
  };

  const handleApprove = async (node: SkillNode) => {
    if (!window.confirm(t('admin.skills.confirmApprove', { name: node.name.en }))) return;
    const result = await approveSkillNode(node._id);
    if (result) fetchSkillNodes(cleanFilters());
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-fg">{t('admin.skills.title')}</h1>
          <p className="text-fg-muted mt-1 text-sm">
            {t('admin.skills.subtitle')}
          </p>
        </div>
        <Link
          to="/admin/metrics"
          className="px-4 py-2 bg-surface text-primary-600 border border-primary-400/30 rounded-md font-medium text-sm hover:bg-primary-500/15"
        >
          {t('admin.backToDashboard')}
        </Link>
      </div>

      {(fetchError || mutationError) && (
        <div className="bg-red-500/15 border-l-4 border-red-500 p-4 mb-6 rounded-md">
          <p className="text-red-700 font-medium">{t('admin.errorWithMessage', { message: fetchError || mutationError || '' })}</p>
        </div>
      )}

      <SkillNodeFilter filters={filters} onFilterChange={handleFilterChange} />

      <SkillNodeList skillNodes={skillNodes} loading={loading} onEdit={handleEdit} onApprove={handleApprove} />

      {pagination && pagination.totalPages > 1 && (
        <div className="flex justify-center items-center gap-3 mt-4 text-sm text-fg-muted">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 border border-line rounded-md disabled:opacity-40"
          >
            ← {t('common.previous')}
          </button>
          <span>
            {tRich('admin.skills.pageInfo', {
              page: pagination.page,
              totalPages: pagination.totalPages,
              total: pagination.total,
            })}
          </span>
          <button
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 border border-line rounded-md disabled:opacity-40"
          >
            {t('common.next')} →
          </button>
        </div>
      )}

      <SkillNodeEditModal
        isOpen={isModalOpen}
        node={editingNode}
        isSubmitting={isMutating}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleEditSubmit}
      />
    </div>
  );
};

export default AdminSkillTaxonomyPage;
