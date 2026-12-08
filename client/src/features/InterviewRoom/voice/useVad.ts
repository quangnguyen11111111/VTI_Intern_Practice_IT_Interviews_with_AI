// Tác dụng: Hook giữ MỘT bộ phát hiện giọng nói (VAD) cho cả buổi gọi (CALL-1 C5): bật micro + Silero VAD khi `enabled`,
//   tắt hẳn (micro dừng) khi không bật; chuyển sự kiện cho ô trả lời của câu đang hỏi qua setListener.
//   Đặt ở cấp phòng để không xin micro / nạp model lại ở mỗi câu.
import { useCallback, useEffect, useRef, useState } from 'react';
import { createMicVad, DEFAULT_SILENCE_MS, type VadEvents, type VadFactory } from './vadEngine';

export type VadStatus = 'off' | 'loading' | 'ready' | 'error';
export type VadError = 'PERMISSION_DENIED' | 'FAILED';

export interface VadHandle {
  status: VadStatus;
  error: VadError | null;
  /** Ứng viên đang nói (để tô sáng ô camera của mình). */
  userSpeaking: boolean;
  /** Gắn bộ nhận sự kiện của câu hiện tại; trả hàm gỡ. */
  setListener: (listener: Partial<VadEvents> | null) => () => void;
}

interface Options {
  factory?: VadFactory;
  silenceMs?: number;
}

const errorOf = (err: unknown): VadError => {
  const name = (err as { name?: string })?.name;
  return name === 'NotAllowedError' || name === 'SecurityError' || name === 'NotFoundError' ? 'PERMISSION_DENIED' : 'FAILED';
};

export function useVad(enabled: boolean, options: Options = {}): VadHandle {
  const factory = options.factory ?? createMicVad;
  const silenceMs = options.silenceMs ?? DEFAULT_SILENCE_MS;
  const [status, setStatus] = useState<VadStatus>('off');
  const [error, setError] = useState<VadError | null>(null);
  const [userSpeaking, setUserSpeaking] = useState(false);
  const listenerRef = useRef<Partial<VadEvents> | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let engine: Awaited<ReturnType<VadFactory>> | null = null;
    const events: VadEvents = {
      onSpeechStart: () => {
        setUserSpeaking(true);
        listenerRef.current?.onSpeechStart?.();
      },
      onSpeechRealStart: () => listenerRef.current?.onSpeechRealStart?.(),
      onSpeechEnd: (audio) => {
        setUserSpeaking(false);
        listenerRef.current?.onSpeechEnd?.(audio);
      },
      onMisfire: () => {
        setUserSpeaking(false);
        listenerRef.current?.onMisfire?.();
      },
    };
    // Trạng thái 'loading' đặt trong promise (không setState đồng bộ trong effect)
    void Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setError(null);
          setStatus('loading');
        }
        return factory(events, { silenceMs });
      })
      .then(async (created) => {
        engine = created;
        if (cancelled) return created.destroy();
        await created.start();
        if (!cancelled) setStatus('ready');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(errorOf(err));
        setStatus('error');
      });
    return () => {
      cancelled = true;
      void engine?.destroy().catch(() => undefined);
      setStatus('off');
      setUserSpeaking(false);
    };
  }, [enabled, factory, silenceMs]);

  const setListener = useCallback((listener: Partial<VadEvents> | null) => {
    listenerRef.current = listener;
    return () => {
      if (listenerRef.current === listener) listenerRef.current = null;
    };
  }, []);

  return { status, error, userSpeaking, setListener };
}
