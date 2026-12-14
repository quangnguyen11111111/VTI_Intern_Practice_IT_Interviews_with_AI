// Tác dụng: ô trả lời cho MỘT lượt (`AnswerComposer`): nháp lưu sessionStorage, hết giờ tự gửi, nút mic (P4-21), mic tự
//   động + đếm ngược tự gửi trong phòng gọi (CALL-1 C5), nút "Hỏi lại người phỏng vấn" (CLARIFY-1), Bỏ qua / Gửi.
import React, { useEffect, useRef, useState } from 'react';
import type { AnswerInputMode, TurnIntent } from '../../../services/api/interviewApi';
import { translate } from '../../../i18n/translate';
import { useVoiceAnswer } from '../voice/useVoiceAnswer';
import { MicButton, VoiceConsentDialog } from '../voice/VoiceControls';
import type { VadHandle } from '../voice/useVad';
import { COUNTDOWN_MS, useTurnTaking, type SubmitMode } from '../voice/useTurnTaking';
import { TurnTakingBar } from '../voice/TurnTakingBar';
import { draftKey, type Lang } from './conversation-utils';

interface ComposerProps {
  sessionId: string;
  questionId: string;
  isClosing: boolean;
  lang: Lang;
  pending: boolean;
  expired: boolean;
  error: string | null;
  onSend: (text: string, skipped: boolean, inputMode: AnswerInputMode, intent?: TurnIntent) => void;
  // CLARIFY-1: con duoc hoi lai cau nay khong (het luot thi an nut, server van tra loi bang cau mau neu tu nhan ra).
  canClarify: boolean;
  voice: ComposerVoiceProps;
  // CALL-1 C5: chi co o phong goi (thay phien noi tu dong).
  turn?: ComposerTurnProps;
}

export interface ComposerTurnProps {
  vad: VadHandle;
  // Lua chon cua nguoi dung (localStorage); chi chay that khi da dong y dung mic.
  autoListen: boolean;
  submitMode: SubmitMode;
  interviewerSpeaking: boolean;
  bargeInAllowed: boolean;
  onBargeIn: () => void;
  // C5b: ung vien ngung mot y -> nguoi phong van gat dau (chi khi co video that)
  onPause?: () => void;
  onAutoListen: (on: boolean) => void;
  onSubmitMode: (mode: SubmitMode) => void;
}

// Khong o phong goi: VAD "tat" (hook useTurnTaking van phai goi vo dieu kien).
const VAD_OFF: VadHandle = { status: 'off', error: null, userSpeaking: false, setListener: () => () => undefined };

// P4-21: phan giong noi cua o nhap (do phong truyen xuong).
export interface ComposerVoiceProps {
  // Hien nut mic (trinh duyet ghi am duoc + server chua bao tat).
  micAvailable: boolean;
  // Trinh duyet khong ho tro ghi am (hien goi y go chu).
  unsupported: boolean;
  consentGiven: boolean;
  onConsent: () => void;
  onBeforeRecord: () => void;
  onUnavailable: () => void;
}

// O nhap cau tra loi cho MOT luot (key theo questionId): nhap nhap luu sessionStorage, het gio tu gui.
// P4-21: co the noi thay vi go; ban chu duoc noi vao o nhap de sua truoc khi gui.
export const AnswerComposer: React.FC<ComposerProps> = ({
  sessionId,
  questionId,
  isClosing,
  lang,
  pending,
  expired,
  error,
  onSend,
  canClarify,
  voice,
  turn,
}) => {
  const [draft, setDraft] = useState(() => sessionStorage.getItem(draftKey(sessionId, questionId)) ?? '');
  const draftRef = useRef(draft);
  useEffect(() => {
    draftRef.current = draft;
  });
  const autoSentRef = useRef(false);
  const usedVoiceRef = useRef(false);
  const typedRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const saveDraft = (value: string) => {
    setDraft(value);
    sessionStorage.setItem(draftKey(sessionId, questionId), value);
  };

  const updateDraft = (value: string) => {
    typedRef.current = true;
    // Gõ phím trong lúc đếm ngược tự gửi: huỷ đếm để sửa thoải mái
    turnTaking.cancelCountdown();
    saveDraft(value);
  };

  const inputMode = (): AnswerInputMode => (usedVoiceRef.current ? (typedRef.current ? 'MIXED' : 'VOICE') : 'TEXT');

  const appendTranscript = (text: string) => {
    usedVoiceRef.current = true;
    setDraft((prev) => {
      const next = prev.trim() ? `${prev.replace(/\s+$/, '')}\n${text}` : text;
      sessionStorage.setItem(draftKey(sessionId, questionId), next);
      return next;
    });
    window.setTimeout(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }, 0);
  };

  const voiceAnswer = useVoiceAnswer({
    sessionId,
    questionId,
    lang,
    consentGiven: voice.consentGiven,
    onConsent: voice.onConsent,
    onBeforeRecord: voice.onBeforeRecord,
    onTranscript: appendTranscript,
    onUnavailable: voice.onUnavailable,
  });

  // CALL-1 C5: mic tu dong (chi phong goi, da dong y dung mic, trinh duyet ghi am duoc)
  const autoActive = !!turn && turn.autoListen && voice.consentGiven && voice.micAvailable;
  const [autoConsentOpen, setAutoConsentOpen] = useState(false);
  const turnTaking = useTurnTaking({
    vad: turn?.vad ?? VAD_OFF,
    active: autoActive && !pending && !expired,
    sessionId,
    questionId,
    lang,
    submitMode: turn?.submitMode ?? 'auto',
    interviewerSpeaking: !!turn?.interviewerSpeaking,
    bargeInAllowed: !!turn?.bargeInAllowed,
    onBargeIn: () => turn?.onBargeIn(),
    onPause: () => turn?.onPause?.(),
    onTranscript: appendTranscript,
    onSubmit: () => {
      const text = draftRef.current.trim();
      if (text) onSend(text, false, inputMode());
    },
    onUnavailable: voice.onUnavailable,
  });
  // VAD khong bat duoc (tu choi micro...): quay ve nut mic bam tay
  const vadFailed = autoActive && turn?.vad.status === 'error';
  const voiceBusy = voiceAnswer.phase !== 'idle' || turnTaking.busy;

  const toggleAuto = () => {
    if (!turn) return;
    if (autoActive) return turn.onAutoListen(false);
    if (!voice.consentGiven) return setAutoConsentOpen(true);
    turn.onAutoListen(true);
  };

  // Het gio: dang ghi am thi dung ghi va cho chuyen chu xong roi moi gui (khong mat cau tra loi).
  useEffect(() => {
    if (!expired || pending || autoSentRef.current) return;
    if (voiceAnswer.phase === 'recording') {
      void voiceAnswer.stopAndTranscribe();
      return;
    }
    if (voiceAnswer.phase !== 'idle' || turnTaking.busy) return;
    autoSentRef.current = true;
    const text = draft.trim();
    // Het gio: chac chan la cau tra loi (khong de server hieu thanh cau hoi lai).
    onSend(text, text.length === 0, inputMode(), 'ANSWER');
  }, [expired, pending, draft, onSend, voiceAnswer, turnTaking.busy]);

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      if (draft.trim() && !voiceBusy) onSend(draft.trim(), false, inputMode());
    }
  };

  const alertText = error ?? voiceAnswer.error ?? turnTaking.error ?? (vadFailed ? translate(lang, 'room.turn.micDenied') : null);

  return (
    <footer className="bg-surface rounded-3xl p-4 shadow-sm flex flex-col gap-3">
      {voiceAnswer.consentOpen && (
        <VoiceConsentDialog lang={lang} onAccept={voiceAnswer.acceptConsent} onCancel={voiceAnswer.cancelConsent} />
      )}
      {autoConsentOpen && (
        <VoiceConsentDialog
          lang={lang}
          onAccept={() => {
            setAutoConsentOpen(false);
            voice.onConsent();
            turn?.onAutoListen(true);
          }}
          onCancel={() => setAutoConsentOpen(false)}
        />
      )}
      {turn && voice.micAvailable && (
        <TurnTakingBar
          lang={lang}
          autoActive={autoActive}
          phase={turnTaking.phase}
          countdownLeft={turnTaking.countdownLeft}
          countdownTotal={COUNTDOWN_MS}
          waitInterviewer={turn.interviewerSpeaking && !turn.bargeInAllowed}
          submitMode={turn.submitMode}
          onToggleAuto={toggleAuto}
          onSubmitMode={turn.onSubmitMode}
          onSendNow={turnTaking.submitNow}
          onEdit={() => {
            turnTaking.cancelCountdown();
            textareaRef.current?.focus();
          }}
        />
      )}
      <textarea
        ref={textareaRef}
        data-testid="answer-input"
        value={draft}
        onChange={(e) => updateDraft(e.target.value)}
        onKeyDown={onKeyDown}
        disabled={pending}
        rows={4}
        maxLength={5000}
        placeholder={
          isClosing
            ? lang === 'vi'
              ? 'Bạn có thể đặt câu hỏi cho nhà tuyển dụng (không tính điểm)...'
              : 'Ask the interviewer anything (not scored)...'
            : lang === 'vi'
              ? 'Trả lời như khi phỏng vấn thật: gõ hoặc bấm "Nói câu trả lời". Câu hỏi chưa rõ? Gõ điều bạn muốn hỏi rồi bấm "Hỏi lại người phỏng vấn"...'
              : 'Answer as you would in a real interview: type or press "Speak". Question unclear? Type what you want to ask and press "Ask the interviewer"...'
        }
        className="w-full bg-surface-2 border border-line rounded-2xl p-4 text-fg-soft resize-none focus:bg-surface focus:outline-none focus:ring-4 focus:ring-primary-500/10 focus:border-primary-400 disabled:opacity-60"
      />
      {alertText && (
        <p role="alert" className="text-sm text-red-700">
          {alertText}
        </p>
      )}
      {voice.unsupported && (
        <p data-testid="voice-unsupported" className="text-xs text-fg-subtle">
          {lang === 'vi'
            ? 'Trình duyệt này chưa hỗ trợ ghi âm, hãy gõ câu trả lời.'
            : 'This browser cannot record audio, please type your answer.'}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {((voice.micAvailable && (!autoActive || vadFailed)) || voiceAnswer.phase !== 'idle') && (
            <MicButton
              phase={voiceAnswer.phase}
              elapsedMs={voiceAnswer.elapsedMs}
              lang={lang}
              disabled={pending}
              onStart={voiceAnswer.onMicClick}
              onStop={() => void voiceAnswer.stopAndTranscribe()}
            />
          )}
          <span className="text-xs text-fg-subtle">
            {draft.length > 0 ? `${translate(lang, 'room.chars', { count: draft.length })} · ` : ''}
            Ctrl + Enter {lang === 'vi' ? 'để gửi' : 'to send'}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {!isClosing && canClarify && (
            <button
              type="button"
              data-testid="clarify-button"
              title={
                lang === 'vi'
                  ? 'Gửi nội dung trong ô như một câu hỏi cho người phỏng vấn (không tính là câu trả lời)'
                  : 'Send the text as a question to the interviewer (not counted as an answer)'
              }
              onClick={() => onSend(draft.trim(), false, inputMode(), 'CLARIFY')}
              disabled={pending || voiceBusy || draft.trim().length === 0}
              className="px-4 py-2.5 rounded-xl font-semibold text-primary-700 bg-primary-500/10 hover:bg-primary-500/20 disabled:opacity-50"
            >
              {lang === 'vi' ? 'Hỏi lại người phỏng vấn' : 'Ask the interviewer'}
            </button>
          )}
          <button
            data-testid="skip-button"
            onClick={() => onSend('', true, 'TEXT')}
            disabled={pending || voiceBusy}
            className="px-4 py-2.5 rounded-xl font-semibold text-fg-muted bg-surface-3 hover:bg-surface-4 disabled:opacity-50"
          >
            {isClosing ? (lang === 'vi' ? 'Không có câu hỏi' : 'No questions') : lang === 'vi' ? 'Bỏ qua' : 'Skip'}
          </button>
          <button
            data-testid="send-button"
            onClick={() => onSend(draft.trim(), false, inputMode())}
            disabled={pending || voiceBusy || draft.trim().length === 0}
            className="px-5 py-2.5 rounded-xl font-bold text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50"
          >
            {isClosing ? (lang === 'vi' ? 'Gửi & kết thúc' : 'Send & finish') : lang === 'vi' ? 'Gửi câu trả lời' : 'Send answer'}
          </button>
        </div>
      </div>
    </footer>
  );
};
