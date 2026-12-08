// Tác dụng: Kiểm thử thay phiên nói tự động (CALL-1 C5): mã hoá WAV, useVad (bật/tắt VAD, lỗi micro), useTurnTaking
//   (ngừng nói → gật đầu (onPause) + chuyển chữ → đếm ngược → gửi; nói tiếp huỷ đếm; ngắt lời; bỏ qua tiếng loa khi đọc bằng giọng trình duyệt).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { encodeWav, splitSamples } from './wav';
import { useVad, type VadHandle } from './useVad';
import { useTurnTaking, type TurnTakingParams } from './useTurnTaking';
import type { VadEvents, VadFactory } from './vadEngine';

afterEach(() => {
  vi.useRealTimers();
});

describe('wav', () => {
  it('tạo header RIFF/WAVE PCM 16-bit mono 16 kHz đúng kích thước', async () => {
    const blob = encodeWav(new Float32Array([0, 1, -1, 0.5]));
    expect(blob.type).toBe('audio/wav');
    expect(blob.size).toBe(44 + 8);
    // jsdom: Blob không có arrayBuffer(), đọc bằng FileReader
    const buffer = await new Promise<ArrayBuffer>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.readAsArrayBuffer(blob);
    });
    const view = new DataView(buffer);
    const ascii = (o: number) => String.fromCharCode(...[0, 1, 2, 3].map((i) => view.getUint8(o + i)));
    expect(ascii(0)).toBe('RIFF');
    expect(ascii(8)).toBe('WAVE');
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getInt16(46, true)).toBe(0x7fff);
    expect(view.getInt16(48, true)).toBe(-0x8000);
  });

  it('cắt đoạn dài thành các phần ≤ giới hạn', () => {
    const parts = splitSamples(new Float32Array(16000 * 120), 50);
    expect(parts.map((p) => p.length)).toEqual([800000, 800000, 320000]);
  });
});

describe('useVad', () => {
  it('bật thì tạo + start VAD, chuyển sự kiện cho listener; tắt thì destroy', async () => {
    let events: VadEvents | null = null;
    const engine = { start: vi.fn().mockResolvedValue(undefined), pause: vi.fn(), destroy: vi.fn().mockResolvedValue(undefined) };
    const factory: VadFactory = vi.fn(async (e) => {
      events = e;
      return engine;
    });
    const { result, rerender } = renderHook(({ on }) => useVad(on, { factory }), { initialProps: { on: true } });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    const onSpeechStart = vi.fn();
    act(() => {
      result.current.setListener({ onSpeechStart });
    });
    act(() => events!.onSpeechStart());
    expect(onSpeechStart).toHaveBeenCalled();
    expect(result.current.userSpeaking).toBe(true);

    rerender({ on: false });
    expect(engine.destroy).toHaveBeenCalled();
    expect(result.current.status).toBe('off');
  });

  it('người dùng từ chối micro -> status error PERMISSION_DENIED', async () => {
    const factory: VadFactory = vi.fn(async () => {
      throw Object.assign(new Error('denied'), { name: 'NotAllowedError' });
    });
    const { result } = renderHook(() => useVad(true, { factory }));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBe('PERMISSION_DENIED');
  });
});

// VAD giả: đã sẵn sàng, giữ listener để test tự bắn sự kiện.
function fakeVad() {
  const ref: { listener: Partial<VadEvents> | null } = { listener: null };
  const handle: VadHandle = {
    status: 'ready',
    error: null,
    userSpeaking: false,
    setListener: (l) => {
      ref.listener = l;
      return () => {
        if (ref.listener === l) ref.listener = null;
      };
    },
  };
  return { handle, ref };
}

const speech = (seconds = 1) => new Float32Array(16000 * seconds);

function setup(overrides: Partial<TurnTakingParams> = {}) {
  const { handle, ref } = fakeVad();
  const transcribe = vi.fn().mockResolvedValue({ transcript: 'Em dùng Node.js' });
  const params: TurnTakingParams = {
    vad: handle,
    active: true,
    sessionId: 's1',
    questionId: 'q1',
    lang: 'vi',
    submitMode: 'auto',
    interviewerSpeaking: false,
    bargeInAllowed: true,
    onBargeIn: vi.fn(),
    onTranscript: vi.fn(),
    onSubmit: vi.fn(),
    onUnavailable: vi.fn(),
    transcribe: transcribe as unknown as TurnTakingParams['transcribe'],
    countdownMs: 3000,
    ...overrides,
  };
  const hook = renderHook((p: TurnTakingParams) => useTurnTaking(p), { initialProps: params });
  const say = async (audio = speech()) => {
    act(() => {
      ref.listener?.onSpeechStart?.();
      ref.listener?.onSpeechRealStart?.();
    });
    await act(async () => {
      ref.listener?.onSpeechEnd?.(audio);
      await Promise.resolve();
    });
  };
  return { ...hook, ref, params, transcribe, say };
}

describe('useTurnTaking', () => {
  it('ngừng nói -> gửi WAV đi chuyển chữ -> đổ chữ vào ô -> đếm ngược 3 s -> tự gửi', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { result, params, transcribe, say } = setup();
    expect(result.current.phase).toBe('listening');
    await say(speech(2));
    await waitFor(() => expect(params.onTranscript).toHaveBeenCalledWith('Em dùng Node.js'));
    const input = transcribe.mock.calls[0][1];
    expect(input).toMatchObject({ questionId: 'q1', language: 'VI', durationMs: 2000 });
    expect((input.audio as Blob).type).toBe('audio/wav');
    await waitFor(() => expect(result.current.phase).toBe('countdown'));
    expect(params.onSubmit).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(3100);
    });
    expect(params.onSubmit).toHaveBeenCalledTimes(1);
  });

  it('nói tiếp trong lúc đếm ngược thì huỷ đếm; chữ của đoạn sau nối tiếp', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { result, params, ref, transcribe, say } = setup();
    await say();
    await waitFor(() => expect(result.current.phase).toBe('countdown'));
    act(() => {
      ref.listener?.onSpeechStart?.();
      ref.listener?.onSpeechRealStart?.();
    });
    expect(result.current.phase).toBe('hearing');
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(params.onSubmit).not.toHaveBeenCalled();
    transcribe.mockResolvedValueOnce({ transcript: 'và MongoDB' });
    await act(async () => {
      ref.listener?.onSpeechEnd?.(speech());
      await Promise.resolve();
    });
    await waitFor(() => expect(params.onTranscript).toHaveBeenLastCalledWith('và MongoDB'));
    await waitFor(() => expect(result.current.phase).toBe('countdown'));
  });

  it('chế độ "xem lại chữ": chỉ đổ chữ, không tự gửi', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { result, params, say } = setup({ submitMode: 'review' });
    await say();
    await waitFor(() => expect(params.onTranscript).toHaveBeenCalled());
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current.phase).toBe('listening');
    expect(params.onSubmit).not.toHaveBeenCalled();
  });

  it('"Gửi ngay" gửi luôn; "Sửa" (cancelCountdown) không gửi', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { result, params, say } = setup();
    await say();
    await waitFor(() => expect(result.current.phase).toBe('countdown'));
    act(() => result.current.cancelCountdown());
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(params.onSubmit).not.toHaveBeenCalled();
    act(() => result.current.submitNow());
    expect(params.onSubmit).toHaveBeenCalledTimes(1);
  });

  it('nói chen khi người phỏng vấn ảo đang đọc (WebRTC) -> ngắt lời', async () => {
    const { params, say } = setup({ interviewerSpeaking: true, bargeInAllowed: true });
    await say();
    expect(params.onBargeIn).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(params.onTranscript).toHaveBeenCalled());
  });

  it('giọng trình duyệt đang đọc -> bỏ qua đoạn thu được (có thể là tiếng loa), không ngắt lời', async () => {
    const { params, transcribe, say } = setup({ interviewerSpeaking: true, bargeInAllowed: false });
    await say();
    expect(params.onBargeIn).not.toHaveBeenCalled();
    expect(transcribe).not.toHaveBeenCalled();
  });

  it('không nghe rõ (STT_EMPTY) -> báo lỗi, không gửi', async () => {
    const transcribe = vi.fn().mockRejectedValue(Object.assign(new Error('empty'), { code: 'STT_EMPTY' }));
    const { result, params, say } = setup({ transcribe: transcribe as unknown as TurnTakingParams['transcribe'] });
    await say();
    await waitFor(() => expect(result.current.error).toMatch(/Không nghe rõ/));
    expect(params.onSubmit).not.toHaveBeenCalled();
    expect(result.current.phase).toBe('listening');
  });

  it('STT lỗi 1 lần (Gemini quá giờ) chỉ báo lỗi; lỗi 2 lần liền mới báo onUnavailable', async () => {
    const transcribe = vi.fn().mockRejectedValue(Object.assign(new Error('off'), { code: 'STT_UNAVAILABLE' }));
    const { result, params, say } = setup({ transcribe: transcribe as unknown as TurnTakingParams['transcribe'] });
    await say();
    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(params.onUnavailable).not.toHaveBeenCalled();
    await say();
    await waitFor(() => expect(params.onUnavailable).toHaveBeenCalledTimes(1));
  });

  it('lỗi rồi thành công thì đếm lại từ đầu', async () => {
    const transcribe = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('off'), { code: 'STT_UNAVAILABLE' }))
      .mockResolvedValueOnce({ transcript: 'ok' })
      .mockRejectedValueOnce(Object.assign(new Error('off'), { code: 'STT_UNAVAILABLE' }));
    const { params, say } = setup({ transcribe: transcribe as unknown as TurnTakingParams['transcribe'] });
    await say();
    await say();
    await say();
    await waitFor(() => expect(transcribe).toHaveBeenCalledTimes(3));
    await new Promise((r) => setTimeout(r, 20));
    expect(params.onUnavailable).not.toHaveBeenCalled();
  });

  it('C5b: ngừng một ý (đoạn ≥ 1 s) thì gọi onPause để gật đầu; đoạn ngắn hoặc người phỏng vấn đang nói thì không', async () => {
    const onPause = vi.fn();
    const { say, rerender, params } = setup({ onPause });
    await say(new Float32Array(8000)); // 0,5 s: "dạ" / tiếng ho
    expect(onPause).not.toHaveBeenCalled();
    await say(speech(2));
    expect(onPause).toHaveBeenCalledTimes(1);
    rerender({ ...params, onPause, interviewerSpeaking: true });
    await say(speech(2));
    expect(onPause).toHaveBeenCalledTimes(1);
  });

  it('không active (đã gửi / hết giờ) thì không nghe', async () => {
    const { ref, result } = setup({ active: false });
    expect(ref.listener).toBeNull();
    expect(result.current.phase).toBe('off');
  });
});
