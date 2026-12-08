// Tác dụng: Trang admin sửa bộ trọng số độ phù hợp (route /admin/fit-policy).
import React from 'react';
import { Link } from 'react-router-dom';
import { useAdminFitPolicy } from '../features/AdminFitPolicy/useAdminFitPolicy';
import { FitPolicyEditor } from '../features/AdminFitPolicy/FitPolicyEditor';
import { useT } from '../i18n/translate';
import { localeOf } from '../i18n/languageStore';

const STATUS_BADGE: Record<string, string> = {
  DRAFT: 'bg-amber-500/15 text-amber-700',
  PUBLISHED: 'bg-emerald-500/15 text-emerald-700',
  ARCHIVED: 'bg-surface-3 text-fg-muted',
};

const AdminFitPolicyPage: React.FC = () => {
  const { t, lang } = useT();
  const { policies, isLoading, isMutating, error, createDraft, update, publish } = useAdminFitPolicy();

  const draft = policies.find((policy) => policy.status === 'DRAFT');
  const others = policies.filter((policy) => policy.status !== 'DRAFT');

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-fg">{t('admin.fitPolicy.title')}</h1>
          <p className="text-fg-muted mt-1 text-sm">{t('admin.fitPolicy.subtitle')}</p>
        </div>
        <Link to="/admin/metrics" className="px-4 py-2 bg-surface text-primary-600 border border-primary-400/30 rounded-md font-medium text-sm hover:bg-primary-500/15">
          {t('admin.backToDashboard')}
        </Link>
      </div>

      {error && (
        <div className="bg-red-500/15 border-l-4 border-red-500 p-4 mb-6 rounded-md">
          <p className="text-red-700 font-medium">{t('admin.errorWithMessage', { message: error })}</p>
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-16">
          <div className="w-10 h-10 rounded-full border-4 border-primary-400/30 border-t-primary-600 animate-spin" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-surface rounded-2xl border border-line shadow-sm p-6">
            {draft ? (
              <>
                <div className="flex items-center gap-2 mb-4">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${STATUS_BADGE.DRAFT}`}>DRAFT</span>
                  <h2 className="font-bold text-fg">{t('admin.fitPolicy.editingVersion', { version: draft.version })}</h2>
                </div>
                <FitPolicyEditor policy={draft} isMutating={isMutating} onSave={(patch) => update(draft._id, patch)} onPublish={() => void publish(draft._id)} />
              </>
            ) : (
              <div className="text-center py-8">
                <p className="text-fg-muted mb-4">{t('admin.fitPolicy.noDraft')}</p>
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => void createDraft()}
                  className="px-5 py-3 rounded-xl text-sm font-bold text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50"
                >
                  {t('admin.fitPolicy.createDraft')}
                </button>
              </div>
            )}
          </div>

          <div>
            <h2 className="font-bold text-fg mb-3">{t('admin.fitPolicy.history')}</h2>
            <div className="space-y-2">
              {others.map((policy) => (
                <div key={policy._id} className="flex items-center justify-between p-4 bg-surface rounded-xl border border-line">
                  <div className="flex items-center gap-3">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${STATUS_BADGE[policy.status]}`}>{policy.status}</span>
                    <span className="font-semibold text-fg-soft">v{policy.version}</span>
                  </div>
                  <span className="text-xs text-fg-subtle">
                    {policy.publishedAt
                      ? t('admin.fitPolicy.publishedAt', { time: new Date(policy.publishedAt).toLocaleString(localeOf(lang)) })
                      : t('admin.fitPolicy.notPublished')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminFitPolicyPage;
