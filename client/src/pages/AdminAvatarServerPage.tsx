// Tác dụng: Trang admin bật / tắt máy GPU L4 người phỏng vấn ảo (AVATAR-1): xem trạng thái máy (đã tắt / đang bật /
//   Ditto đang khởi động / sẵn sàng / đang tắt), nút Bật, nút Tắt (có hỏi lại), giờ tự tắt, số phiên video đang mở.
//   Thay cho việc vào Google Cloud Console hoặc chạy avatar-server.sh. Logic ở features/AdminAvatarServer/.
import { useAdminAvatarServer } from '../features/AdminAvatarServer/useAdminAvatarServer';
import type { AvatarVmPhase } from '../features/AdminAvatarServer/types';
import { useT } from '../i18n/translate';
import type { MessageKey } from '../i18n/translate';

const PHASE_STYLE: Record<AvatarVmPhase, { dot: string; badge: string }> = {
  MISSING: { dot: 'bg-fg-muted', badge: 'bg-surface-2 text-fg-soft border-line' },
  OFF: { dot: 'bg-fg-muted', badge: 'bg-surface-2 text-fg-soft border-line' },
  STARTING: { dot: 'bg-amber-500 animate-pulse', badge: 'bg-amber-500/15 text-amber-700 border-amber-400/40' },
  BOOTING: { dot: 'bg-amber-500 animate-pulse', badge: 'bg-amber-500/15 text-amber-700 border-amber-400/40' },
  READY: { dot: 'bg-accent-500', badge: 'bg-accent-500/15 text-forest-700 border-accent-400/40' },
  STOPPING: { dot: 'bg-amber-500 animate-pulse', badge: 'bg-amber-500/15 text-amber-700 border-amber-400/40' },
};

const formatTime = (iso: string | undefined, lang: string): string | null => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
};

export const AdminAvatarServerPage = () => {
  const { t, lang } = useT();
  const { status, isLoading, pending, error, reload, start, stop } = useAdminAvatarServer();
  const phase = status?.phase;
  const style = phase ? PHASE_STYLE[phase] : PHASE_STYLE.OFF;
  const canStart = !!status?.enabled && phase === 'OFF' && !pending;
  const canStop = !!status?.enabled && (phase === 'READY' || phase === 'BOOTING') && !pending;
  const jobError = status?.job?.error && status.job.finishedAt ? status.job : null;

  const handleStop = () => {
    const sessions = status?.sessions ?? 0;
    const message = sessions > 0 ? t('admin.gpu.confirmStopBusy', { count: sessions }) : t('admin.gpu.confirmStop');
    if (window.confirm(message)) void stop();
  };

  return (
    <div className="min-h-screen bg-canvas">
      <main className="relative z-10 mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-fg">{t('admin.gpu.title')}</h1>
            <p className="mt-2 font-medium text-fg-muted">{t('admin.gpu.subtitle')}</p>
          </div>
          <button
            type="button"
            onClick={() => void reload()}
            className="inline-flex items-center gap-2 rounded-xl bg-surface px-5 py-2.5 text-sm font-semibold text-fg-soft shadow-sm ring-1 ring-inset ring-line transition hover:bg-surface-2 hover:text-primary-600"
          >
            {t('admin.reload')}
          </button>
        </div>

        {error && (
          <div role="alert" className="mb-4 rounded-2xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-sm font-semibold text-red-700">
            {error}
          </div>
        )}

        <section className="overflow-hidden rounded-3xl border border-line bg-surface p-6 shadow-xl shadow-forest-900/10">
          {isLoading && !status ? (
            <p className="text-sm font-semibold text-fg-muted">{t('admin.gpu.loading')}</p>
          ) : status && !status.enabled ? (
            <div className="rounded-2xl border border-dashed border-line px-6 py-8 text-center">
              <p className="font-bold text-fg">{t('admin.gpu.disabled')}</p>
              <p className="mt-2 text-sm text-fg-muted">{t('admin.gpu.disabledHint')}</p>
            </div>
          ) : status && phase ? (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <span className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-bold ${style.badge}`}>
                  <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} />
                  {t(`admin.gpu.phase.${phase}` as MessageKey)}
                </span>
              </div>
              <p className="mt-3 text-sm text-fg-soft">{t(`admin.gpu.phaseHint.${phase}` as MessageKey)}</p>

              {status.vm && (
                <dl className="mt-6 grid gap-4 sm:grid-cols-2">
                  <Detail label={t('admin.gpu.zone')} value={status.vm.zone} />
                  <Detail
                    label={t('admin.gpu.provisioning')}
                    value={status.vm.provisioning === 'STANDARD' ? t('admin.gpu.standard') : t('admin.gpu.spot')}
                  />
                  {phase === 'READY' && <Detail label={t('admin.gpu.sessions')} value={String(status.sessions)} />}
                  {status.autoStopAt && (phase === 'READY' || phase === 'BOOTING') && (
                    <Detail label={t('admin.gpu.autoStopAt')} value={formatTime(status.autoStopAt, lang) ?? ''} />
                  )}
                </dl>
              )}

              {jobError && (
                <div role="alert" className="mt-6 rounded-2xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-sm font-semibold text-red-700">
                  {t(`admin.gpu.jobError.${jobError.error}` as MessageKey)}
                </div>
              )}

              {!status.rendererConfigured && phase !== 'MISSING' && (
                <div className="mt-6 rounded-2xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-700">
                  {t('admin.gpu.rendererNotConfigured')}
                </div>
              )}

              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void start()}
                  disabled={!canStart}
                  className="rounded-xl bg-primary-600 px-6 py-3 text-sm font-bold text-white shadow transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {pending === 'start' ? t('admin.gpu.starting') : t('admin.gpu.start')}
                </button>
                <button
                  type="button"
                  onClick={handleStop}
                  disabled={!canStop}
                  className="rounded-xl border border-red-400/50 bg-surface px-6 py-3 text-sm font-bold text-red-700 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {pending === 'stop' ? t('admin.gpu.stopping') : t('admin.gpu.stop')}
                </button>
              </div>
              <p className="mt-4 text-xs text-fg-muted">{t('admin.gpu.costHint')}</p>
            </>
          ) : null}
        </section>
      </main>
    </div>
  );
};

const Detail = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-2xl border border-line bg-surface-2 px-4 py-3">
    <dt className="text-xs font-bold uppercase tracking-wide text-fg-muted">{label}</dt>
    <dd className="mt-1 font-semibold text-fg">{value}</dd>
  </div>
);
