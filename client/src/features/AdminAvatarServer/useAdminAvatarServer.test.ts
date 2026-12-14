// Tác dụng: Kiểm thử hook useAdminAvatarServer (AVATAR-1): tải trạng thái, Bật gọi API rồi tải lại, lỗi API hiện thông báo.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useAdminAvatarServer } from './useAdminAvatarServer';
import { adminAvatarServerApi } from '../../services/api/adminAvatarServerApi';
import type { AvatarVmStatus } from './types';

const status = (phase: AvatarVmStatus['phase']): AvatarVmStatus => ({
  enabled: true,
  phase,
  vm: { zone: 'asia-southeast1-b', status: phase === 'OFF' ? 'TERMINATED' : 'RUNNING', provisioning: 'SPOT' },
  rendererConfigured: true,
  rendererReady: phase === 'READY',
  sessions: 0,
  job: null,
});

afterEach(() => vi.restoreAllMocks());

describe('useAdminAvatarServer', () => {
  it('tải trạng thái lúc mở trang', async () => {
    vi.spyOn(adminAvatarServerApi, 'getStatus').mockResolvedValue(status('OFF'));
    const { result } = renderHook(() => useAdminAvatarServer());
    await waitFor(() => expect(result.current.status?.phase).toBe('OFF'));
    expect(result.current.isLoading).toBe(false);
  });

  it('Bật: gọi API start rồi tải lại trạng thái', async () => {
    const getStatus = vi.spyOn(adminAvatarServerApi, 'getStatus')
      .mockResolvedValueOnce(status('OFF'))
      .mockResolvedValue(status('STARTING'));
    const start = vi.spyOn(adminAvatarServerApi, 'start').mockResolvedValue({ job: { kind: 'START', startedAt: '2026-12-08T00:00:00Z' } });
    const { result } = renderHook(() => useAdminAvatarServer());
    await waitFor(() => expect(result.current.status?.phase).toBe('OFF'));
    await act(async () => { await result.current.start(); });
    expect(start).toHaveBeenCalledTimes(1);
    expect(getStatus).toHaveBeenCalledTimes(2);
    expect(result.current.status?.phase).toBe('STARTING');
    expect(result.current.pending).toBeNull();
  });

  it('Tắt bị từ chối: hiện thông báo lỗi theo mã', async () => {
    vi.spyOn(adminAvatarServerApi, 'getStatus').mockResolvedValue(status('READY'));
    vi.spyOn(adminAvatarServerApi, 'stop').mockRejectedValue({ code: 'AVATAR_VM_BUSY', serverMessage: 'Máy GPU đang bật/tắt, chờ xong rồi thử lại' });
    const { result } = renderHook(() => useAdminAvatarServer());
    await waitFor(() => expect(result.current.status?.phase).toBe('READY'));
    await act(async () => { await result.current.stop(); });
    expect(result.current.error).toBeTruthy();
  });
});
