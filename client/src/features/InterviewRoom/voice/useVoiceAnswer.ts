// Tác dụng: Hook ghép các bước: ghi âm → gửi lên server chuyển thành chữ → đổ chữ vào ô trả lời.
import { useCallback, useEffect, useRef, useState } from 'react';
import { interviewApi } from '../../../services/api/interviewApi';
import { localizeThrownError } from '../../../i18n/errorMessages';
import { useAudioRecorder, type Recording, type RecorderError } from './useAudioRecorder';

// P4-21: dieu phoi mot lan tra loi bang giong noi: xin dong y -> ghi am -> chuyen chu -> dua vao o nhap.
export type VoicePhase = 'idle' | 'requesting' | 'recording' | 'transcribing';
type Lang = 'vi' | 'en';

interface Params {
  sessionId: string;
  questionId: string;
  lang: Lang;
  consentGiven: boolean;
  onConsent: () => void;
  // Dung giong doc truoc khi bat mic (tranh mic thu lai tieng loa).
  onBeforeRecord: () => void;
  onTranscript: (text: string) => void;
  // Server bao tinh nang khong dung duoc (tat / provider loi): an mic cho het phien.
  onUnavailable: () => void;
}

const RECORDER_MESSAGES: Record<RecorderError, { vi: string; en: string }> = {
  PERMISSION_DENIED: {
    vi: 'Trình duyệt chưa được cấp quyền dùng micro. Hãy cho phép quyền micro ở thanh địa chỉ rồi thử lại, hoặc gõ câu trả lời.',
    en: 'Microphone permission was denied. Allow microphone access in the address bar and try again, or type your answer.',
  },
  NO_MIC: {
    vi: 'Không tìm thấy micro. Hãy kiểm tra thiết bị hoặc gõ câu trả lời.',
    en: 'No microphone found. Check your device or type your answer.',
  },
  UNSUPPORTED: {
    vi: 'Trình duyệt chưa hỗ trợ ghi âm, hãy gõ câu trả lời.',
    en: 'This browser cannot record audio. Please type your answer.',
  },
  FAILED: {
    vi: 'Không bật được micro. Hãy thử lại hoặc gõ câu trả lời.',
    en: 'Could not start the microphone. Try again or type your answer.',
  },
};

const codeOf = (error: unknown): string | undefined =>
  error && typeof error === 'object' && typeof (error as { code?: unknown }).code === 'string'
    ? (error as { code: string }).code
    : undefined;

export function useVoiceAnswer(params: Params) {
  const [transcribing, setTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [consentOpen, setConsentOpen] = useState(false);
  const paramsRef = useRef(params);
  useEffect(() => {
    paramsRef.current = params;
  });
  const busyRef = useRef(false);

  const transcribeRecording = useCallback(async (recording: Recording) => {
    const p = paramsRef.current;
    if (recording.blob.size === 0) return;
    setTranscribing(true);
    try {
      const result = await interviewApi.transcribe(p.sessionId, {
        audio: recording.blob,
        questionId: p.questionId,
        language: p.lang === 'vi' ? 'VI' : 'EN',
        // Backend yeu cau >= 300ms.
        durationMs: Math.max(300, recording.durationMs),
      });
      if (result.transcript) p.onTranscript(result.transcript);
    } catch (err) {
      const code = codeOf(err);
      if (code === 'STT_UNAVAILABLE') paramsRef.current.onUnavailable();
      if (code === 'STT_EMPTY') {
        setError(p.lang === 'vi' ? 'Không nghe rõ lời nói, bạn thử nói lại gần micro hơn.' : 'Could not hear any speech. Try again closer to the mic.');
      } else {
        setError(localizeThrownError(err, p.lang) ?? (p.lang === 'vi' ? 'Không chuyển được giọng nói thành chữ.' : 'Transcription failed.'));
      }
    } finally {
      setTranscribing(false);
    }
  }, []);

  const recorder = useAudioRecorder({ onAutoStop: (recording) => void transcribeRecording(recording) });

  const beginRecording = useCallback(async () => {
    setError(null);
    paramsRef.current.onBeforeRecord();
    const failure = await recorder.start();
    if (failure) setError(RECORDER_MESSAGES[failure][paramsRef.current.lang]);
  }, [recorder]);

  const onMicClick = useCallback(() => {
    if (!paramsRef.current.consentGiven) {
      setConsentOpen(true);
      return;
    }
    void beginRecording();
  }, [beginRecording]);

  const acceptConsent = useCallback(() => {
    setConsentOpen(false);
    paramsRef.current.onConsent();
    void beginRecording();
  }, [beginRecording]);

  const cancelConsent = useCallback(() => setConsentOpen(false), []);

  const stopAndTranscribe = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      const recording = await recorder.stop();
      if (recording) await transcribeRecording(recording);
    } finally {
      busyRef.current = false;
    }
  }, [recorder, transcribeRecording]);

  const phase: VoicePhase = transcribing
    ? 'transcribing'
    : recorder.state === 'recording'
      ? 'recording'
      : recorder.state === 'requesting'
        ? 'requesting'
        : 'idle';

  return { phase, elapsedMs: recorder.elapsedMs, error, consentOpen, onMicClick, acceptConsent, cancelConsent, stopAndTranscribe };
}
