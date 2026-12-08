// Tác dụng: Trang admin quản lý người dùng.
import { useState } from 'react';

import {
  AdminUserFilters,
  AdminUserTable,
  ConfirmActionModal,
  useAdminUsers
} from '../features/AdminUsers';

import type {
  AdminUser,
  UserAction
} from '../features/AdminUsers';
import { useT } from '../i18n/translate';


export const AdminUsersPage = () => {
  const {
    users,
    pagination,
    search,
    status,
    isLoading,
    actionLoadingId,
    error,
    successMessage,
    handleSearchChange,
    handleStatusChange,
    handlePageChange,
    handleUserAction
  } = useAdminUsers();

  const { t, tRich } = useT();

  const [selectedUser, setSelectedUser] =
    useState<AdminUser | null>(null);

  const [selectedAction, setSelectedAction] =
    useState<UserAction | null>(null);

  const handleRequestAction = (
    user: AdminUser,
    action: UserAction
  ) => {
    setSelectedUser(user);
    setSelectedAction(action);
  };

  const handleConfirmAction = async () => {
    if (!selectedUser || !selectedAction) {
      return;
    }

    await handleUserAction(
      selectedUser,
      selectedAction
    );

    setSelectedUser(null);
    setSelectedAction(null);
  };

  const handleCancelAction = () => {
    if (actionLoadingId) {
      return;
    }

    setSelectedUser(null);
    setSelectedAction(null);
  };

  return (
    <div className="min-h-screen bg-canvas">
      {/* Decorative background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-32 top-20 h-96 w-96 rounded-full bg-accent-300 opacity-30 blur-3xl" />

        <div className="absolute -right-32 top-40 h-96 w-96 rounded-full bg-primary-500/25 opacity-30 blur-3xl" />

        <div className="absolute bottom-0 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-primary-300 opacity-20 blur-3xl" />
      </div>

      <main className="relative z-10 mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary-500/15 px-3 py-1 text-sm font-bold text-primary-700">
            <span className="h-2 w-2 rounded-full bg-primary-600" />

            {t('admin.badge')}
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-fg sm:text-4xl">
            {t('admin.users.title')}
          </h1>

          <p className="mt-2 max-w-2xl text-fg-muted">
            {t('admin.users.subtitle')}
          </p>
        </div>

        {/* Main card */}
        <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-xl shadow-forest-900/10">
          {/* Card header */}
          <div className="border-b border-line p-6">
            <AdminUserFilters
              search={search}
              status={status}
              onSearchChange={handleSearchChange}
              onStatusChange={handleStatusChange}
            />
          </div>

          {/* Feedback */}
          <div className="px-6 pt-6">
            {successMessage && (
              <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-sm font-semibold text-emerald-700">
                {successMessage}
              </div>
            )}

            {error && (
              <div className="rounded-2xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-sm font-semibold text-red-700">
                {error}
              </div>
            )}
          </div>

          {/* Table */}
          <div className="p-6">
            <AdminUserTable
              users={users}
              isLoading={isLoading}
              actionLoadingId={actionLoadingId}
              onLock={(user) =>
                handleRequestAction(user, 'LOCK')
              }
              onUnlock={(user) =>
                handleRequestAction(user, 'UNLOCK')
              }
            />
          </div>

          {/* Pagination */}
          <div className="flex flex-col gap-4 border-t border-line px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-medium text-fg-muted">
              {tRich('admin.users.pageInfo', {
                page: <span className="font-bold text-fg-soft">{pagination.page}</span>,
                totalPages: <span className="font-bold text-fg-soft">{pagination.totalPages}</span>,
                total: pagination.total,
              })}
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={
                  pagination.page <= 1 ||
                  isLoading
                }
                onClick={() =>
                  handlePageChange(
                    pagination.page - 1
                  )
                }
                className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-bold text-fg-soft transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {t('common.previous')}
              </button>

              <div className="flex h-10 min-w-10 items-center justify-center rounded-xl bg-primary-600 px-3 text-sm font-bold text-white">
                {pagination.page}
              </div>

              <button
                type="button"
                disabled={
                  pagination.page >=
                    pagination.totalPages ||
                  isLoading
                }
                onClick={() =>
                  handlePageChange(
                    pagination.page + 1
                  )
                }
                className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-bold text-fg-soft transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {t('common.next')}
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Confirmation modal */}
      <ConfirmActionModal
        user={selectedUser}
        action={selectedAction}
        isLoading={
          selectedUser
            ? actionLoadingId ===
              selectedUser._id
            : false
        }
        onConfirm={handleConfirmAction}
        onCancel={handleCancelAction}
      />
    </div>
  );
};