// Tác dụng: Kiểm thử hook useAvatarCall (CALL-1 C4): không có WebRTC / máy dựng hình tắt -> dự phòng, kết nối thành công
//   với peer giả, đọc câu lỗi -> dự phòng, unmount -> báo backend đóng phiên (keepalive), gật đầu (C5b).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useAvatarCall, webrtcSupported } from './useAvatarCall';
import type { AvatarApi } from '../../../services/api/avatarApi';

// Peer WebRTC giả: đủ các hàm hook dùng; test tự đổi connectionState.
class FakePeer {
  iceGatheringState: RTCIceGatheringState = 'complete';
  connectionState: RTCPeerConnectionState = 'new';
  localDescription: { sdp: string; type: 'offer' } | null = null;
  remote: unknown = null;
  ontrack: ((e: { streams: unknown[] }) => void) | null = null;
  onconnectionstatechange: (() => void) | null = null;
  transceivers: string[] = [];
  closed = false;
  addTransceiver(kind: string) {
    this.transceivers.push(kind);
  }
  addEventListener() {}
  async createOffer() {
    return { sdp: 'offer-sdp', type: 'offer' as const };
  }
  async setLocalDescription(d: { sdp: string; type: 'offer' }) {
    this.localDescription = d;
  }
  async setRemoteDescription(d: unknown) {
    this.remote = d;
  }
  close() {
    this.closed = true;
  }
  setState(state: RTCPeerConnectionState) {
    this.connectionState = state;
    this.onconnectionstatechange?.();
  }
}

const makeApi = (overrides: Partial<AvatarApi> = {}): AvatarApi => ({
  status: vi.fn().mockResolvedValue({ provider: 'livetalking', available: true, connected: false, iceServers: [] }),
  open: vi.fn().mockResolvedValue({ answer: { sdp: 'answer-sdp', type: 'answer' } }),
  close: vi.fn().mockResolvedValue(undefined),
  speak: vi.fn().mockResolvedValue({ durationMs: 1000 }),
  interrupt: vi.fn().mockResolvedValue({ interrupted: true }),
  nod: vi.fn().mockResolvedValue({ nodded: true }),
  ...overrides,
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useAvatarCall', () => {
  it('jsdom không có RTCPeerConnection -> check false, connect chuyển dự phòng "unsupported"', async () => {
    expect(webrtcSupported()).toBe(false);
    const api = makeApi();
    const { result } = renderHook(() => useAvatarCall('s1', { api }));
    expect(await result.current.check()).toBe(false);
    await act(() => result.current.connect());
    expect(result.current.phase).toBe('fallback');
    expect(result.current.reason).toBe('unsupported');
    expect(api.status).not.toHaveBeenCalled();
  });

  it('máy dựng hình tắt -> dự phòng "unavailable", không mở phiên', async () => {
    const api = makeApi({
      status: vi.fn().mockResolvedValue({ provider: 'livetalking', available: false, connected: false, iceServers: [] }),
    });
    const createPeer = vi.fn(() => new FakePeer() as unknown as RTCPeerConnection);
    const { result } = renderHook(() => useAvatarCall('s1', { api, createPeer }));
    expect(await result.current.check()).toBe(false);
    await act(() => result.current.connect());
    expect(result.current.phase).toBe('fallback');
    expect(result.current.reason).toBe('unavailable');
    expect(createPeer).not.toHaveBeenCalled();
    expect(api.open).not.toHaveBeenCalled();
  });

  it('kết nối thành công: offer recvonly -> answer -> connected = live; đọc câu bật "đang nói"', async () => {
    const api = makeApi();
    const peer = new FakePeer();
    const { result } = renderHook(() => useAvatarCall('s1', { api, createPeer: () => peer as unknown as RTCPeerConnection }));
    expect(await result.current.check()).toBe(true);
    await act(() => result.current.connect());
    expect(result.current.phase).toBe('connecting');
    expect(peer.transceivers).toEqual(['video', 'audio']);
    expect(api.open).toHaveBeenCalledWith('s1', { sdp: 'offer-sdp', type: 'offer' });
    expect(peer.remote).toEqual({ sdp: 'answer-sdp', type: 'answer' });

    const stream = { id: 'remote' } as unknown as MediaStream;
    act(() => {
      peer.ontrack?.({ streams: [stream] });
      peer.setState('connected');
    });
    expect(result.current.phase).toBe('live');
    expect(result.current.stream).toBe(stream);

    let ok = false;
    await act(async () => {
      ok = await result.current.speak('q1', 'en');
    });
    expect(ok).toBe(true);
    expect(api.speak).toHaveBeenCalledWith('s1', 'q1', 'EN');
    expect(result.current.speaking).toBe(true);

    act(() => result.current.interrupt());
    expect(result.current.speaking).toBe(false);
    expect(api.interrupt).toHaveBeenCalledWith('s1');
  });

  it('đọc câu lỗi (máy GPU mất phiên) -> trả false, chuyển dự phòng và đóng kết nối', async () => {
    const api = makeApi({ speak: vi.fn().mockRejectedValue(new Error('AVATAR_SESSION_NOT_OPEN')) });
    const peer = new FakePeer();
    const { result } = renderHook(() => useAvatarCall('s1', { api, createPeer: () => peer as unknown as RTCPeerConnection }));
    await act(() => result.current.connect());
    act(() => peer.setState('connected'));

    let ok = true;
    await act(async () => {
      ok = await result.current.speak('q1', 'vi');
    });
    expect(ok).toBe(false);
    expect(result.current.phase).toBe('fallback');
    expect(result.current.reason).toBe('dropped');
    expect(peer.closed).toBe(true);
    expect(api.close).toHaveBeenCalledWith('s1', false);
  });

  it('nod (C5b): chỉ khi live và người phỏng vấn không nói; cách nhau ≥ 4 s; lỗi không chuyển dự phòng', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const api = makeApi({ nod: vi.fn().mockRejectedValue(new Error('down')) });
    const peer = new FakePeer();
    const { result } = renderHook(() => useAvatarCall('s1', { api, createPeer: () => peer as unknown as RTCPeerConnection }));
    act(() => result.current.nod());
    expect(api.nod).not.toHaveBeenCalled(); // chưa live
    await act(() => result.current.connect());
    act(() => peer.setState('connected'));

    await act(async () => {
      await result.current.speak('q1', 'vi');
    });
    act(() => result.current.nod());
    expect(api.nod).not.toHaveBeenCalled(); // đang nói
    act(() => result.current.interrupt());

    act(() => result.current.nod());
    act(() => result.current.nod());
    expect(api.nod).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(4100);
    });
    act(() => result.current.nod());
    expect(api.nod).toHaveBeenCalledTimes(2);
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.phase).toBe('live');
  });

  it('chưa live thì speak trả false, không gọi backend', async () => {
    const api = makeApi();
    const { result } = renderHook(() => useAvatarCall('s1', { api }));
    expect(await result.current.speak('q1', 'vi')).toBe(false);
    expect(api.speak).not.toHaveBeenCalled();
  });

  it('quá thời gian kết nối -> dự phòng "connect-failed"', async () => {
    vi.useFakeTimers();
    const api = makeApi();
    const peer = new FakePeer();
    const { result } = renderHook(() =>
      useAvatarCall('s1', { api, createPeer: () => peer as unknown as RTCPeerConnection, connectTimeoutMs: 500 })
    );
    await act(() => result.current.connect());
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(result.current.phase).toBe('fallback');
    expect(result.current.reason).toBe('connect-failed');
  });

  it('unmount khi đang gọi -> đóng peer, báo backend bằng keepalive', async () => {
    const api = makeApi();
    const peer = new FakePeer();
    const { result, unmount } = renderHook(() => useAvatarCall('s1', { api, createPeer: () => peer as unknown as RTCPeerConnection }));
    await act(() => result.current.connect());
    act(() => peer.setState('connected'));
    unmount();
    expect(peer.closed).toBe(true);
    expect(api.close).toHaveBeenCalledWith('s1', true);
  });

  it('hangup đưa về idle; chưa mở phiên thì không gọi close', async () => {
    const api = makeApi();
    const { result } = renderHook(() => useAvatarCall('s1', { api }));
    act(() => result.current.hangup());
    await waitFor(() => expect(result.current.phase).toBe('idle'));
    expect(api.close).not.toHaveBeenCalled();
  });
});
