// Tác dụng: Kiểm thử các hook và hàm xử lý giọng nói.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { splitSentences } from './speechText';
import { canRecord, canSpeak, fileNameForMime, MAX_RECORDING_MS, pickRecordingMimeType } from './voiceSupport';
import { useSpeechSynthesis } from './useSpeechSynthesis';
import { useAudioRecorder } from './useAudioRecorder';
import { readVoicePrefs, useVoicePrefs } from './useVoicePrefs';
import {
  FakeMediaRecorder,
  installFakeRecorder,
  installFakeSpeech,
  uninstallFakeRecorder,
  uninstallFakeSpeech,
  voice,
} from './testFakes';

afterEach(() => {
  uninstallFakeSpeech();
  uninstallFakeRecorder();
  localStorage.clear();
  vi.useRealTimers();
});

describe('splitSentences', () => {
  it('cat theo dau cau, bo doan rong, giu cau cuoi khong co dau', () => {
    expect(splitSentences('Chào bạn. Bạn khoẻ không?  Hãy kể về dự án… Cảm ơn')).toEqual([
      'Chào bạn.',
      'Bạn khoẻ không?',
      'Hãy kể về dự án…',
      'Cảm ơn',
    ]);
    expect(splitSentences('   ')).toEqual([]);
  });

  it('cat tiep cau qua dai (> 200 ky tu) theo dau phay hoac khoang trang', () => {
    const long = Array.from({ length: 60 }, (_, i) => `từ${i}`).join(' ') + ', ' + 'phần sau rất dài '.repeat(10);
    const parts = splitSentences(long);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.every((p) => p.length <= 200)).toBe(true);
    expect(parts.join(' ').replace(/\s+/g, ' ')).toBe(long.trim().replace(/\s+/g, ' '));
  });
});

describe('voiceSupport', () => {
  it('phat hien ho tro va chon mimetype ghi am', () => {
    expect(canSpeak()).toBe(false);
    expect(canRecord()).toBe(false);
    expect(pickRecordingMimeType()).toBeNull();
    installFakeSpeech([]);
    installFakeRecorder();
    expect(canSpeak()).toBe(true);
    expect(canRecord()).toBe(true);
    expect(pickRecordingMimeType()).toBe('audio/webm;codecs=opus');
    expect(MAX_RECORDING_MS).toBe(180_000);
  });

  it('dat ten file theo mimetype', () => {
    expect(fileNameForMime('audio/webm;codecs=opus')).toBe('answer.webm');
    expect(fileNameForMime('audio/ogg')).toBe('answer.ogg');
    expect(fileNameForMime('audio/mp4')).toBe('answer.m4a');
  });
});

describe('useSpeechSynthesis', () => {
  it('uu tien giong chay tren may cho dung ngon ngu, doc tung cau', async () => {
    const { spoken } = installFakeSpeech([
      voice('vi-VN', 'Online Natural vi', false),
      voice('vi-VN', 'Microsoft An'),
      voice('en-US', 'Microsoft Zira'),
    ]);
    const { result } = renderHook(() => useSpeechSynthesis('vi', { allowOnlineVoice: false, rate: 1 }));
    expect(result.current.available).toBe(true);
    await act(async () => {
      result.current.speak('Chào bạn. Hãy giới thiệu bản thân.');
    });
    expect(spoken.map((u) => u.text)).toEqual(['Chào bạn.', 'Hãy giới thiệu bản thân.']);
    expect(spoken[0].voice?.name).toBe('Microsoft An');
    expect(spoken[0].lang).toBe('vi-VN');
  });

  it('cho phep giong online khi nguoi dung bat', () => {
    const { spoken } = installFakeSpeech([voice('vi-VN', 'Microsoft An'), voice('vi-VN', 'Online Natural vi', false)]);
    const { result } = renderHook(() => useSpeechSynthesis('vi', { allowOnlineVoice: true, rate: 1 }));
    act(() => result.current.speak('Xin chào.'));
    expect(spoken[0].voice?.name).toBe('Online Natural vi');
  });

  it('khong co giong cho ngon ngu thi available = false, rieng tung ngon ngu', () => {
    installFakeSpeech([voice('en-GB', 'Daniel')]);
    const vi = renderHook(() => useSpeechSynthesis('vi', { allowOnlineVoice: false, rate: 1 }));
    const en = renderHook(() => useSpeechSynthesis('en', { allowOnlineVoice: false, rate: 1 }));
    expect(vi.result.current.available).toBe(false);
    expect(en.result.current.available).toBe(true);
  });

  it('nap giong bat dong bo qua su kien voiceschanged', () => {
    const voices: ReturnType<typeof voice>[] = [];
    const fake = installFakeSpeech(voices);
    const { result } = renderHook(() => useSpeechSynthesis('vi', { allowOnlineVoice: false, rate: 1 }));
    expect(result.current.available).toBe(false);
    voices.push(voice('vi-VN', 'Microsoft An'));
    act(() => fake.fireVoicesChanged());
    expect(result.current.available).toBe(true);
  });

  it('liet ke giong cua ngon ngu hien tai (danh dau online), chon theo voiceURI va ap dung toc do', () => {
    const { spoken } = installFakeSpeech([
      voice('vi-VN', 'Microsoft An'),
      voice('vi-VN', 'Online Natural vi', false),
      voice('en-US', 'Zira'),
    ]);
    const { result } = renderHook(() =>
      useSpeechSynthesis('vi', { allowOnlineVoice: false, rate: 1.5, voiceURI: 'Online Natural vi-vi-VN' })
    );
    expect(result.current.voices).toEqual([
      { voiceURI: 'Microsoft An-vi-VN', name: 'Microsoft An', online: false },
      { voiceURI: 'Online Natural vi-vi-VN', name: 'Online Natural vi', online: true },
    ]);
    expect(result.current.currentVoiceURI).toBe('Online Natural vi-vi-VN');
    act(() => result.current.speak('Xin chào.'));
    expect(spoken[0].voice?.name).toBe('Online Natural vi');
    expect(spoken[0].rate).toBe(1.5);
  });

  it('stop() va unmount deu huy doc', () => {
    const { synth } = installFakeSpeech([voice('vi-VN', 'Microsoft An')]);
    const { result, unmount } = renderHook(() => useSpeechSynthesis('vi', { allowOnlineVoice: false, rate: 1 }));
    act(() => result.current.stop());
    expect(synth.cancel).toHaveBeenCalledTimes(1);
    unmount();
    expect(synth.cancel).toHaveBeenCalledTimes(2);
  });
});

describe('useAudioRecorder', () => {
  it('ghi am -> dung -> tra blob, thoi luong va tat mic', async () => {
    const { getUserMedia, track } = installFakeRecorder();
    const { result } = renderHook(() => useAudioRecorder());
    await act(async () => {
      await result.current.start();
    });
    expect(result.current.state).toBe('recording');
    expect(getUserMedia).toHaveBeenCalledWith({ audio: { echoCancellation: true, noiseSuppression: true } });

    let recording: Awaited<ReturnType<typeof result.current.stop>> = null;
    await act(async () => {
      recording = await result.current.stop();
    });
    expect(recording).not.toBeNull();
    expect(recording!.blob.size).toBeGreaterThan(0);
    expect(recording!.mimeType).toBe('audio/webm;codecs=opus');
    expect(recording!.durationMs).toBeGreaterThanOrEqual(0);
    expect(track.stop).toHaveBeenCalled();
    expect(result.current.state).toBe('idle');
  });

  it('tu choi quyen mic -> state error, ma PERMISSION_DENIED', async () => {
    installFakeRecorder({ deny: true });
    const { result } = renderHook(() => useAudioRecorder());
    await act(async () => {
      await result.current.start();
    });
    expect(result.current.state).toBe('error');
    expect(result.current.error).toBe('PERMISSION_DENIED');
  });

  it('tu dung khi cham gioi han thoi luong va goi onAutoStop', async () => {
    vi.useFakeTimers();
    installFakeRecorder();
    const onAutoStop = vi.fn();
    const { result } = renderHook(() => useAudioRecorder({ maxMs: 5_000, onAutoStop }));
    await act(async () => {
      await result.current.start();
    });
    await act(async () => {
      vi.advanceTimersByTime(5_100);
    });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(FakeMediaRecorder.instances[0].state).toBe('inactive');
    expect(onAutoStop).toHaveBeenCalledTimes(1);
    expect(onAutoStop.mock.calls[0][0].blob).toBeInstanceOf(Blob);
  });
});

describe('useVoicePrefs', () => {
  it('mac dinh loa bat, chua dong y; luu va doc lai tu localStorage', () => {
    const { result } = renderHook(() => useVoicePrefs());
    expect(result.current.prefs).toMatchObject({ speakerOn: true, rate: 1, allowOnlineVoice: false });
    expect(result.current.prefs.consentAt).toBeUndefined();
    act(() => result.current.update({ speakerOn: false }));
    act(() => result.current.update({ consentAt: '2026-11-19T00:00:00.000Z' }));
    expect(readVoicePrefs()).toMatchObject({ speakerOn: false, consentAt: '2026-11-19T00:00:00.000Z' });
  });

  it('localStorage hong hoac nem loi thi dung mac dinh', () => {
    localStorage.setItem('interviewVoice:v1', '{not json');
    expect(readVoicePrefs().speakerOn).toBe(true);
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(readVoicePrefs().speakerOn).toBe(true);
    spy.mockRestore();
  });
});
