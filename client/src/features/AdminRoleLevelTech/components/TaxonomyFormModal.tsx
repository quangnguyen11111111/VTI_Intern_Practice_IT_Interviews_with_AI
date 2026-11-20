// Tác dụng: Hộp thoại thêm/sửa một vị trí / cấp độ / công nghệ.
import React, { useEffect, useState } from 'react';
import { adminRoleLevelTechApi } from '../../../services/api/adminRoleLevelTechApi';
import type { RoleRef, TaxonomyFormValues, TaxonomyItem, TaxonomyResource } from '../types';
import { TAXONOMY_RESOURCE_LABEL } from '../types';

interface TaxonomyFormModalProps {
  resource: TaxonomyResource;
  isOpen: boolean;
  item: TaxonomyItem | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: TaxonomyFormValues) => Promise<void>;
}

export const TaxonomyFormModal: React.FC<TaxonomyFormModalProps> = ({
  resource,
  isOpen,
  item,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [icon, setIcon] = useState('');
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [availableRoles, setAvailableRoles] = useState<RoleRef[]>([]);

  const isEditing = Boolean(item);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCode(item?.code ?? '');
    setName(item?.name ?? '');
    setDescription(item?.description ?? '');
    setStatus(item?.status ?? 'ACTIVE');
    setIcon(item?.icon ?? '');
    setSelectedRoleIds((item?.roles ?? []).map((role) => role._id));
  }, [item]);

  useEffect(() => {
    if (resource !== 'technologies' || !isOpen) return;
    adminRoleLevelTechApi
      .list('roles', { limit: 1000, status: 'ACTIVE' })
      .then((data) => setAvailableRoles(data.items as unknown as RoleRef[]))
      .catch(() => setAvailableRoles([]));
  }, [resource, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: TaxonomyFormValues = {
      code: code.trim().toUpperCase(),
      name: name.trim(),
      description: description.trim() || undefined,
      ...(isEditing ? { status } : {}),
      ...(resource === 'technologies'
        ? { icon: icon.trim() || undefined, roles: selectedRoleIds }
        : {}),
    };
    await onSubmit(payload);
  };

  const toggleRole = (roleId: string) => {
    setSelectedRoleIds((prev) =>
      prev.includes(roleId) ? prev.filter((id) => id !== roleId) : [...prev, roleId]
    );
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
      <div className="bg-surface rounded-lg shadow-xl w-full max-w-lg p-6">
        <h2 className="text-lg font-semibold text-fg mb-4">
          {isEditing ? `Sửa ${TAXONOMY_RESOURCE_LABEL[resource].singular}` : `Thêm ${TAXONOMY_RESOURCE_LABEL[resource].singular}`}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-fg-muted mb-1">Mã (code)</label>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                disabled={isEditing}
                className="w-full px-3 py-2 border border-line rounded-md text-sm disabled:bg-surface-2"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-fg-muted mb-1">Tên</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 border border-line rounded-md text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg-muted mb-1">Mô tả</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 border border-line rounded-md text-sm"
            />
          </div>

          {resource === 'technologies' && (
            <>
              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1">Icon (URL)</label>
                <input
                  value={icon}
                  onChange={(e) => setIcon(e.target.value)}
                  className="w-full px-3 py-2 border border-line rounded-md text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1">Role liên quan</label>
                <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto border border-line rounded-md p-2">
                  {availableRoles.map((role) => (
                    <label key={role._id} className="flex items-center gap-1 text-xs text-fg-muted">
                      <input
                        type="checkbox"
                        checked={selectedRoleIds.includes(role._id)}
                        onChange={() => toggleRole(role._id)}
                      />
                      {role.name}
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}

          {isEditing && (
            <div>
              <label className="block text-xs font-medium text-fg-muted mb-1">Trạng thái</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
                className="w-full px-3 py-2 border border-line rounded-md text-sm"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-fg-muted border border-line rounded-md hover:bg-surface-2"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700 disabled:opacity-60"
            >
              {isSubmitting ? 'Đang lưu...' : 'Lưu'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
