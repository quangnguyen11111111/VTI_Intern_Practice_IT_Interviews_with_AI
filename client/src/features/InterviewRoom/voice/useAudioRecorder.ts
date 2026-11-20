// Tác dụng: Hook ghi âm từ micro bằng MediaRecorder.
import { useCallback, useEffect, useRef, useState } from 'react';
import { canRecord, MAX_RECORDING_MS, pickRecordingMimeType } from './voiceSupport';

// P4-21: ghi am cau tra loi bang MediaRecorder. Audio chi nam trong bo nho cho toi khi gui di chuyen chu.
export type RecorderState = 'idle' | 'requesting' | 'recording' | 'error';
export type RecorderError = 'PERMISSION_DENIED' | 'NO_MIC' | 'UNSUPPORTED' | 'FAILED';

export interface Recording {
  blob: Blob;
  durationMs: number;
  mimeType: string;
}

interface Options {
  maxMs?: number;
  // Goi khi tu dung vi cham gioi han thoi luong.
  onAutoStop?: (recording: Recording) => void;
}

const mapError = (error: unknown): RecorderError => {
  const name = (error as { name?: string })?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'PERMISSION_DENIED';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'NO_MIC';
  return 'FAILED';
};

export function useAudioRecorder(options: Options = {}) {
  const maxMs = options.maxMs ?? MAX_RECORDING_MS;
  const [state, setState] = useState<RecorderState>('idle');
  const [error, setError] = useState<RecorderError | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const tickRef = useRef<number | null>(null);
  const limitRef = useRef<number | null>(null);
  const onAutoStopRef = useRef(options.onAutoStop);
  useEffect(() => {
    onAutoStopRef.current = options.onAutoStop;
  });

  const clearTimers = () => {
    if (tickRef.current !== null) window.clearInterval(tickRef.current);
    if (limitRef.current !== null) window.clearTimeout(limitRef.current);
    tickRef.current = null;
    limitRef.current = null;
  };

  const releaseStream = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  const stop = useCallback((): Promise<Recording | null> => {
    const recorder = recorderRef.current;
    clearTimers();
    if (!recorder || recorder.state === 'inactive') {
      releaseStream();
      recorderRef.current = null;
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      recorder.onstop = () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];
        releaseStream();
        recorderRef.current = null;
        setState('idle');
        resolve({ blob, durationMs: Date.now() - startedAtRef.current, mimeType });
      };
      recorder.stop();
    });
  }, []);

  const start = useCallback(async (): Promise<RecorderError | null> => {
    if (recorderRef.current) return null;
    if (!canRecord()) {
      setError('UNSUPPORTED');
      setState('error');
      return 'UNSUPPORTED';
    }
    setError(null);
    setState('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      streamRef.current = stream;
      const mimeType = pickRecordingMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorderRef.current = recorder;
      recorder.start();
      startedAtRef.current = Date.now();
      setElapsedMs(0);
      setState('recording');
      tickRef.current = window.setInterval(() => setElapsedMs(Date.now() - startedAtRef.current), 250);
      limitRef.current = window.setTimeout(() => {
        void stop().then((recording) => {
          if (recording) onAutoStopRef.current?.(recording);
        });
      }, maxMs);
      return null;
    } catch (err) {
      releaseStream();
      recorderRef.current = null;
      const code = mapError(err);
      setError(code);
      setState('error');
      return code;
    }
  }, [maxMs, stop]);

  useEffect(
    () => () => {
      clearTimers();
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = null;
        recorder.stop();
      }
      releaseStream();
    },
    []
  );

  return { state, error, elapsedMs, start, stop };
}
