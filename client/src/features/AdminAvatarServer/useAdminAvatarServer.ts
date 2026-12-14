// Tác dụng: Hook trang admin bật/tắt máy GPU (AVATAR-1): tải trạng thái, tự hỏi lại mỗi 10 giây khi máy đang
//   bật / đang tắt / Ditto đang khởi động (30 giây khi đứng yên), gọi Bật / Tắt rồi tải lại ngay.
import { useCallback, useEffect, useRef, useState } from 'react';
import { adminAvatarServerApi } from '../../services/api/adminAvatarServerApi';
import { describeError } from '../../i18n/errorMessages';
import type { AvatarVmPhase, AvatarVmStatus } from './types';

const BUSY_PHASES: AvatarVmPhase[] = ['STARTING', 'BOOTING', 'STOPPING'];
export const FAST_POLL_MS = 10_000;
export const SLOW_POLL_MS = 30_000;

export const useAdminAvatarServer = () => {
  const [status, setStatus] = useState<AvatarVmStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pending, setPending] = useState<'start' | 'stop' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // keepError: tải lại ngay sau Bật / Tắt lỗi thì giữ thông báo lỗi đó
  const load = useCallback(async (keepError = false) => {
    try {
      setStatus(await adminAvatarServerApi.getStatus());
      if (!keepError) setError(null);
    } catch (err) {
      setError(describeError(err, 'admin.gpu.error.load'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const initial = async () => {
      await load();
    };
    void initial();
  }, [load]);

  // Hỏi lại định kỳ; nhanh khi máy đang chuyển trạng thái
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    const fast = status ? BUSY_PHASES.includes(status.phase) : false;
    timer.current = setTimeout(() => void load(), fast ? FAST_POLL_MS : SLOW_POLL_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [status, load]);

  const run = useCallback(async (action: 'start' | 'stop') => {
    setPending(action);
    setError(null);
    let failed = false;
    try {
      await adminAvatarServerApi[action]();
    } catch (err) {
      failed = true;
      setError(describeError(err, action === 'start' ? 'admin.gpu.error.start' : 'admin.gpu.error.stop'));
    } finally {
      await load(failed);
      setPending(null);
    }
  }, [load]);

  return {
    status,
    isLoading,
    pending,
    error,
    reload: () => load(),
    start: () => run('start'),
    stop: () => run('stop'),
  };
};
