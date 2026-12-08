// Tác dụng: Thay phiên nói tự động cho MỘT câu hỏi (CALL-1 C5): nhận sự kiện VAD → ứng viên ngừng nói ≥ 1,5 s thì gửi
//   đoạn âm thanh (WAV) đi chuyển thành chữ → nối vào ô trả lời → đếm ngược 3 s rồi tự gửi (hoặc chỉ đổ chữ khi chọn
//   "xem lại chữ"). Nói tiếp hoặc gõ phím trong lúc đếm ngược thì huỷ đếm. Ứng viên nói chen khi người phỏng vấn đang đọc
//   thì ngắt lời (chỉ khi giọng người phỏng vấn đi qua WebRTC, trình duyệt khử được tiếng vọng; giọng của trình duyệt thì
//   bỏ qua tiếng thu được lúc đang đọc).
/*
 * ĐỌC THEO LUỒNG
 * ← Được dùng bởi: ConversationRoom → AnswerComposer (chế độ gọi, mic tự động bật).
 * useVad (cấp phòng) --setListener--> onSpeechStart / onSpeechRealStart / onSpeechEnd(audio 16 kHz)
 *   → wav.encodeWav (cắt ≤ 50 s) → interviewApi.transcribe (POST /interviews/:id/transcribe, tuần tự theo thứ tự nói)
 *   (cùng lúc: onPause() -> người phỏng vấn gật đầu, C5b)
 *   → onTranscript(chữ) → [submitMode 'auto'] đếm ngược COUNTDOWN_MS → onSubmit() = gửi lượt như bấm "Gửi câu trả lời".
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { interviewApi } from '../../../services/api/interviewApi';
import { localizeThrownError } from '../../../i18n/errorMessages';
import { translate } from '../../../i18n/translate';
import type { VadHandle } from './useVad';
import { durationMsOf, encodeWav, splitSamples } from './wav';

export type SubmitMode = 'auto' | 'review';
export type TurnPhase = 'off' | 'loading' | 'listening' | 'hearing' | 'transcribing' | 'countdown';

export const COUNTDOWN_MS = 3000;
// Server trả STT_UNAVAILABLE cho MỌI lỗi nhà cung cấp (kể cả quá giờ một lần): chỉ tắt mic tự động sau ngần này lần liền
export const UNAVAILABLE_AFTER_FAILURES = 2;
const TICK_MS = 100;
// Đoạn nói ngắn hơn (vd. "dạ", tiếng ho) thì không gật
export const PAUSE_MIN_SPEECH_MS = 1000;

type Transcribe = typeof interviewApi.transcribe;

export interface TurnTakingParams {
  vad: VadHandle;
  /** Câu này đang nhận trả lời (chưa gửi, chưa hết giờ). */
  active: boolean;
  sessionId: string;
  questionId: string;
  lang: 'vi' | 'en';
  submitMode: SubmitMode;
  interviewerSpeaking: boolean;
  /** true = giọng người phỏng vấn qua WebRTC (trình duyệt khử tiếng vọng) nên cho ngắt lời. */
  bargeInAllowed: boolean;
  onBargeIn: () => void;
  onTranscript: (text: string) => void;
  onSubmit: () => void;
  onUnavailable: () => void;
  /** C5b: ứng viên vừa ngừng một ý (đoạn nói ≥ PAUSE_MIN_SPEECH_MS, người phỏng vấn không nói) -> gật đầu. */
  onPause?: () => void;
  transcribe?: Transcribe;
  countdownMs?: number;
}

const codeOf = (error: unknown): string | undefined =>
  error && typeof error === 'object' && typeof (error as { code?: unknown }).code === 'string'
    ? (error as { code: string }).code
    : undefined;

export function useTurnTaking(params: TurnTakingParams) {
  const [hearing, setHearing] = useState(false);
  const [transcribing, setTranscribing] = useState(0);
  const [countdownLeft, setCountdownLeft] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const paramsRef = useRef(params);
  useEffect(() => {
    paramsRef.current = params;
  });
  const hearingRef = useRef(false);
  const ignoredRef = useRef(false);
  const pendingRef = useRef(0);
  const chainRef = useRef<Promise<void>>(Promise.resolve());
  const timerRef = useRef<number | undefined>(undefined);
  const aliveRef = useRef(true);
  // Câu này đã có chữ từ giọng nói (để đếm ngược lại sau một tiếng động ngắn)
  const hadTextRef = useRef(false);
  // Lỗi STT liên tiếp: 1 lần (Gemini chậm / quá giờ) chỉ báo để nói lại; 2 lần liền mới coi là tắt hẳn
  const failuresRef = useRef(0);

  const cancelCountdown = useCallback(() => {
    window.clearInterval(timerRef.current);
    timerRef.current = undefined;
    setCountdownLeft(null);
  }, []);

  const submitNow = useCallback(() => {
    cancelCountdown();
    paramsRef.current.onSubmit();
  }, [cancelCountdown]);

  const startCountdown = useCallback(() => {
    const total = paramsRef.current.countdownMs ?? COUNTDOWN_MS;
    window.clearInterval(timerRef.current);
    const endAt = Date.now() + total;
    setCountdownLeft(total);
    timerRef.current = window.setInterval(() => {
      const left = endAt - Date.now();
      if (left <= 0) {
        window.clearInterval(timerRef.current);
        timerRef.current = undefined;
        setCountdownLeft(null);
        if (aliveRef.current && paramsRef.current.active) paramsRef.current.onSubmit();
      } else {
        setCountdownLeft(left);
      }
    }, TICK_MS);
  }, []);

  const transcribeSegment = useCallback(async (audio: Float32Array) => {
    const p = paramsRef.current;
    const transcribe = p.transcribe ?? interviewApi.transcribe;
    const texts: string[] = [];
    for (const part of splitSamples(audio)) {
      const result = await transcribe(p.sessionId, {
        audio: encodeWav(part),
        questionId: p.questionId,
        language: p.lang === 'vi' ? 'VI' : 'EN',
        durationMs: Math.max(300, durationMsOf(part)),
      });
      if (result.transcript) texts.push(result.transcript);
    }
    return texts.join(' ').trim();
  }, []);

  const handleSegment = useCallback(
    (audio: Float32Array) => {
      pendingRef.current += 1;
      setTranscribing((n) => n + 1);
      // Tuần tự: chữ của đoạn nói trước luôn đứng trước
      chainRef.current = chainRef.current.then(async () => {
        try {
          const text = await transcribeSegment(audio);
          if (!aliveRef.current) return;
          failuresRef.current = 0;
          if (text) {
            hadTextRef.current = true;
            setError(null);
            paramsRef.current.onTranscript(text);
          }
        } catch (err) {
          if (!aliveRef.current) return;
          const p = paramsRef.current;
          const code = codeOf(err);
          if (code === 'STT_UNAVAILABLE' && ++failuresRef.current >= UNAVAILABLE_AFTER_FAILURES) p.onUnavailable();
          setError(
            code === 'STT_EMPTY'
              ? translate(p.lang, 'room.turn.empty')
              : (localizeThrownError(err, p.lang) ?? translate(p.lang, 'room.turn.failed'))
          );
        } finally {
          pendingRef.current -= 1;
          if (aliveRef.current) {
            setTranscribing((n) => n - 1);
            const p = paramsRef.current;
            // Đếm ngược khi đã nói xong hết và câu này đã có chữ (kể cả khi đoạn cuối không nghe rõ)
            if (pendingRef.current === 0 && !hearingRef.current && p.active && p.submitMode === 'auto' && hadTextRef.current) {
              startCountdown();
            }
          }
        }
      });
    },
    [transcribeSegment, startCountdown]
  );

  const { vad, active } = params;
  const listening = active && vad.status === 'ready';
  useEffect(() => {
    if (!listening) return;
    return vad.setListener({
      onSpeechStart: () => {
        // Giọng trình duyệt đang đọc: micro có thể thu lại tiếng loa, bỏ qua cả đoạn này
        const p = paramsRef.current;
        ignoredRef.current = p.interviewerSpeaking && !p.bargeInAllowed;
        if (ignoredRef.current) return;
        hearingRef.current = true;
        setHearing(true);
      },
      onSpeechRealStart: () => {
        if (ignoredRef.current) return;
        // Nói tiếp trong lúc đếm ngược: huỷ đếm, chờ đoạn mới
        cancelCountdown();
        const p = paramsRef.current;
        if (p.interviewerSpeaking && p.bargeInAllowed) p.onBargeIn();
      },
      onSpeechEnd: (audio) => {
        hearingRef.current = false;
        setHearing(false);
        if (ignoredRef.current) {
          ignoredRef.current = false;
          return;
        }
        const p = paramsRef.current;
        if (!p.interviewerSpeaking && durationMsOf(audio) >= PAUSE_MIN_SPEECH_MS) p.onPause?.();
        handleSegment(audio);
      },
      onMisfire: () => {
        ignoredRef.current = false;
        hearingRef.current = false;
        setHearing(false);
      },
    });
  }, [listening, vad, cancelCountdown, handleSegment, startCountdown]);

  // Câu không còn nhận trả lời (đã gửi / hết giờ / tắt mic tự động): dừng đếm ngược
  useEffect(() => {
    if (!active) return;
    return () => cancelCountdown();
  }, [active, cancelCountdown]);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      window.clearInterval(timerRef.current);
    };
  }, []);

  const phase: TurnPhase = !active
    ? 'off'
    : vad.status === 'loading'
      ? 'loading'
      : vad.status !== 'ready'
        ? 'off'
        : countdownLeft !== null
          ? 'countdown'
          : hearing
            ? 'hearing'
            : transcribing > 0
              ? 'transcribing'
              : 'listening';

  return { phase, countdownLeft, error, cancelCountdown, submitNow, busy: hearing || transcribing > 0 };
}
