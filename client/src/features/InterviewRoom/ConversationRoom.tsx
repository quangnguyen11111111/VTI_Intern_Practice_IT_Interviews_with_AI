// Tác dụng: Phòng phỏng vấn dạng chat cho phiên ADAPTIVE: ô trả lời theo lượt (lưu nháp
//   sessionStorage, hết giờ tự gửi), tích hợp giọng nói (P4-21), chế độ gọi video với người phỏng vấn ảo (CALL-1 C4).
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được dùng bởi: InterviewRoom khi phiên có `conversation` (strategy ADAPTIVE).
 * Mỗi lượt: người dùng gõ (hoặc nói, qua voice/useVoiceAnswer) → interviewApi.answerTurn (POST /interviews/:id/turns,
 * Idempotency-Key theo questionId) → server trả câu hỏi kế tiếp ngay trong response → thêm vào khung chat.
 * action FINISH → phiên sang EVALUATING, màn hình chờ chấm điểm rồi tự sang trang kết quả.
 * → Server tương ứng: backend/src/services/conversation/ConversationService.ts answerTurn (mục 3.8).
 * CALL-1 C4 (callEnabled): màn hình chờ (call/CallPreJoin) → "Vào phòng gọi" = call/useAvatarCall kết nối video; mỗi câu
 * mới người phỏng vấn ảo đọc (POST /avatar/speak), không được thì giọng trình duyệt. Lượt trả lời / chấm điểm KHÔNG đổi.
 * CALL-1 C5 (phòng gọi, mic tự động): voice/useVad (một VAD cho cả buổi) → AnswerComposer/voice/useTurnTaking: ngừng nói
 * ≥ 1,5 s → /transcribe → chữ vào ô trả lời → đếm ngược 3 s → gửi lượt như bấm nút; nói chen khi người phỏng vấn đọc → ngắt lời.
 * CLARIFY-1 (hỏi lại về câu hỏi): nút "Hỏi lại người phỏng vấn" gửi lượt với intent CLARIFY; gửi bình thường thì server tự
 * nhận ra câu hỏi lại (kể cả lời nói). Server trả action CLARIFY + chính câu đang hỏi (kèm `clarifications`) → hiện cặp
 * hỏi lại / lời làm rõ dưới câu hỏi, đọc lời làm rõ, ô trả lời làm mới, đồng hồ tính lại từ lần làm rõ cuối. Server đoán
 * nhầm (trigger AUTO) → nút "Gửi lại như câu trả lời" gửi đúng nội dung đó với intent ANSWER.
 * CLOSE-1 (câu kết): server trả action FINISH kèm `closingReply` (trả lời câu hỏi của ứng viên + chào kết) → phòng GIỮ
 * NGUYÊN thêm một nhịp (farewell): hiện lời cuối, đọc bằng người phỏng vấn ảo (part FAREWELL) / giọng trình duyệt, đọc
 * xong (hoặc bấm "Xem kết quả", hoặc hết thời gian đọc ước tính khi tắt loa) mới báo phiên EVALUATING lên trang cha.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { interviewApi, type AnswerInputMode, type ClarificationView, type TurnIntent } from '../../services/api/interviewApi';
import type { InterviewSession, Question } from './types';
import { canRecord, canSpeak, voiceFeatureEnabled } from './voice/voiceSupport';
import { useVoicePrefs } from './voice/useVoicePrefs';
import { useSpeechSynthesis } from './voice/useSpeechSynthesis';
import { useVoiceAnswer } from './voice/useVoiceAnswer';
import { MicButton, SpeakerToggle, VoiceConsentDialog, VoiceSettings } from './voice/VoiceControls';
import { DEFAULT_SECONDS_PER_QUESTION, PHASE_LABEL, TURN_WARNING_SECONDS } from './constants';
import { useBeforeUnload } from './hooks/useBeforeUnload';
import { AbandonSessionControl } from './components/AbandonSessionControl';
import { localizeThrownError } from '../../i18n/errorMessages';
import { translate } from '../../i18n/translate';
import { useAvatarCall } from './call/useAvatarCall';
import { CallStage } from './call/CallStage';
import { CallPreJoin } from './call/CallPreJoin';
import { useVad, type VadHandle } from './voice/useVad';
import { vadSupported } from './voice/vadEngine';
import { COUNTDOWN_MS, useTurnTaking, type SubmitMode } from './voice/useTurnTaking';
import { TurnTakingBar } from './voice/TurnTakingBar';

interface ConversationRoomProps {
  sessionId: string;
  session: InterviewSession;
  // Cap nhat session cuc bo sau moi luot.
  onSessionChange: (next: InterviewSession) => void;
  // Tai lai session tu server (khi xung dot phien ban / gui lap).
  onReload: () => Promise<void> | void;
  // M2: goi sau khi nguoi dung bo phien (khong cham) -> roi phong.
  onAbandoned?: () => void;
  // CALL-1 C4: cho chon phong goi video (trinh duyet co WebRTC). Tat thi phong chat nhu cu.
  callEnabled?: boolean;
}

type Lang = 'vi' | 'en';

const qid = (q: Question): string => q.id || q._id || '';

const draftKey = (sessionId: string, questionId: string) => `conversation_${sessionId}_${questionId}_draft`;

const errorCode = (error: unknown): string | undefined => {
  if (error && typeof error === 'object') {
    const cause = (error as { cause?: unknown }).cause;
    if (cause && typeof cause === 'object' && typeof (cause as { code?: unknown }).code === 'string') {
      return (cause as { code: string }).code;
    }
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  return undefined;
};

const RELOAD_CODES = new Set(['STATE_CONFLICT', 'VERSION_CONFLICT', 'IDEMPOTENCY_CONFLICT']);

// Hieu ung go chu cho cau hoi moi cua nguoi phong van (P4-12, 0 token). Toi da ~1.5s moi cau.
function useTypewriter(text: string, active: boolean): string {
  const [count, setCount] = useState(active ? 0 : Number.POSITIVE_INFINITY);
  useEffect(() => {
    if (!active) return;
    const step = Math.max(1, Math.ceil(text.length / 75));
    const timer = window.setInterval(() => {
      setCount((value) => {
        const next = value + step;
        if (next >= text.length) window.clearInterval(timer);
        return next;
      });
    }, 20);
    return () => window.clearInterval(timer);
  }, [text.length, active]);
  // Khong con la cau moi nhat (vd ung vien tra loi rat nhanh) -> hien du noi dung.
  return active ? text.slice(0, count) : text;
}

function formatSeconds(total: number): string {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const InterviewerBubble: React.FC<{
  question: Question;
  lang: Lang;
  animate: boolean;
  topicNumber: number | null;
  // P4-21: nut "Nghe lai" (chi cau hien tai, khi co giong doc).
  onReplay?: () => void;
}> = ({ question, lang, animate, topicNumber, onReplay }) => {
  const content = useTypewriter(question.content[lang], animate);
  const isFollowUp = question.kind === 'FOLLOW_UP';
  return (
    <div className={`flex gap-3 items-start ${isFollowUp ? 'pl-6' : ''}`} data-testid="interviewer-message">
      <div className="w-9 h-9 shrink-0 rounded-full bg-primary-600 text-white flex items-center justify-center text-xs font-bold">PV</div>
      <div className="max-w-[85%] bg-surface border border-line rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 mb-1.5">
          {topicNumber !== null && (
            <span className="text-[11px] font-bold uppercase tracking-wider text-fg-subtle">
              {lang === 'vi' ? `Chủ đề ${topicNumber}` : `Topic ${topicNumber}`}
            </span>
          )}
          {isFollowUp && (
            <span data-testid="follow-up-badge" className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-500/15 text-amber-700">
              {lang === 'vi' ? 'Câu hỏi nối tiếp' : 'Follow-up'}
            </span>
          )}
          {!isFollowUp && question.phase && PHASE_LABEL[question.phase] && (
            <span data-testid="question-phase" className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-primary-500/15 text-primary-700">
              {PHASE_LABEL[question.phase][lang]}
            </span>
          )}
          {!isFollowUp && question.contextLabel?.[lang] && (
            <span data-testid="question-context" className="text-xs text-fg-muted">
              {question.contextLabel[lang]}
            </span>
          )}
          {onReplay && (
            <button
              type="button"
              data-testid="replay-button"
              onClick={onReplay}
              className="ml-auto text-xs font-semibold text-primary-700 hover:underline"
            >
              {lang === 'vi' ? 'Nghe lại' : 'Replay'}
            </button>
          )}
        </div>
        {question.interviewerLead?.[lang] && <p className="text-sm text-fg-muted mb-1.5">{question.interviewerLead[lang]}</p>}
        <p className="text-fg font-medium leading-relaxed whitespace-pre-line">{content}</p>
      </div>
    </div>
  );
};

const CandidateBubble: React.FC<{ answer: string | undefined; lang: Lang }> = ({ answer, lang }) => (
  <div className="flex justify-end" data-testid="candidate-message">
    <div className="max-w-[85%] bg-primary-600 text-white rounded-2xl rounded-tr-sm px-4 py-3 shadow-sm">
      {answer ? (
        <p className="whitespace-pre-line leading-relaxed">{answer}</p>
      ) : (
        <p className="italic opacity-80">{lang === 'vi' ? '(Bỏ qua câu này)' : '(Skipped)'}</p>
      )}
    </div>
  </div>
);

// CLARIFY-1: mot lan ung vien hoi lai + loi lam ro cua nguoi phong van (nam duoi cau hoi tuong ung).
// REDIRECT-1: outcome REDIRECTED = cau tra loi lac de + loi keo lai ve cau hoi (nhan rieng, nut giu nguyen cau tra loi).
const ClarificationExchange: React.FC<{
  item: ClarificationView;
  lang: Lang;
  // Chi lan hoi lai cuoi cung cua cau dang hoi, do server tu nhan ra (AUTO): cho gui lai nhu cau tra loi.
  onSendAsAnswer?: () => void;
  disabled?: boolean;
}> = ({ item, lang, onSendAsAnswer, disabled }) => (
  <>
    <div className="flex justify-end" data-testid="clarification-ask">
      <div className="max-w-[85%] bg-primary-500/15 text-fg rounded-2xl rounded-tr-sm px-4 py-3 border border-primary-400/30">
        <p className="text-[11px] font-bold uppercase tracking-wider text-primary-700 mb-1">
          {item.outcome === 'REDIRECTED'
            ? lang === 'vi'
              ? 'Câu trả lời của bạn'
              : 'Your answer'
            : lang === 'vi'
              ? 'Bạn hỏi lại'
              : 'You asked'}
        </p>
        <p className="whitespace-pre-line leading-relaxed">{item.ask}</p>
        {onSendAsAnswer && (
          <button
            type="button"
            data-testid="send-as-answer"
            disabled={disabled}
            onClick={onSendAsAnswer}
            className="mt-2 text-xs font-semibold text-primary-700 hover:underline disabled:opacity-50"
          >
            {item.outcome === 'REDIRECTED'
              ? lang === 'vi'
                ? 'Giữ nguyên câu trả lời này'
                : 'Keep this answer as it is'
              : lang === 'vi'
                ? 'Đây là câu trả lời của tôi, gửi như câu trả lời'
                : 'This was my answer, send it as an answer'}
          </button>
        )}
      </div>
    </div>
    <div className="flex gap-3 items-start pl-6" data-testid="clarification-reply">
      <div className="w-9 h-9 shrink-0 rounded-full bg-primary-600 text-white flex items-center justify-center text-xs font-bold">PV</div>
      <div className="max-w-[85%] bg-surface border border-line rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
        <p className="text-[11px] font-bold uppercase tracking-wider text-fg-subtle mb-1">
          {item.outcome === 'REDIRECTED'
            ? lang === 'vi'
              ? 'Quay lại câu hỏi'
              : 'Back to the question'
            : item.outcome === 'DECLINED'
            ? lang === 'vi'
              ? 'Không gợi ý đáp án'
              : 'No hints'
            : lang === 'vi'
              ? 'Làm rõ câu hỏi'
              : 'Clarification'}
        </p>
        <p className="text-fg leading-relaxed whitespace-pre-line">{item.reply[lang]}</p>
      </div>
    </div>
  </>
);

// CLOSE-1: loi cuoi cua nguoi phong van sau cau ket (tra loi cau hoi cua ung vien neu co + chao ket).
const InterviewerReplyBubble: React.FC<{ text: string; lang: Lang }> = ({ text, lang }) => (
  <div className="flex gap-3 items-start" data-testid="interviewer-farewell">
    <div className="w-9 h-9 shrink-0 rounded-full bg-primary-600 text-white flex items-center justify-center text-xs font-bold">PV</div>
    <div className="max-w-[85%] bg-surface border border-line rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
      <p className="text-[11px] font-bold uppercase tracking-wider text-fg-subtle mb-1">
        {lang === 'vi' ? 'Kết thúc buổi phỏng vấn' : 'End of the interview'}
      </p>
      <p className="text-fg leading-relaxed whitespace-pre-line">{text}</p>
    </div>
  </div>
);

// CLOSE-1: thoi gian doc uoc tinh loi chao khi khong co giong doc (tat loa): ~60 ms / ky tu, 6-20 s.
const farewellReadMs = (text: string) => Math.min(20000, Math.max(6000, text.length * 60));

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

interface ComposerTurnProps {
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
interface ComposerVoiceProps {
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
const AnswerComposer: React.FC<ComposerProps> = ({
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

// Phong phong van hoi thoai: nguoi phong van hoi tung cau, cau tiep theo do cau tra loi truoc quyet dinh.
export const ConversationRoom: React.FC<ConversationRoomProps> = ({
  sessionId,
  session,
  onSessionChange,
  onReload,
  onAbandoned,
  callEnabled = false,
}) => {
  const [lang, setLang] = useState<Lang>(session.setupData?.language === 'EN' ? 'en' : 'vi');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Chi cau hoi vua nhan trong lan lam viec nay moi co hieu ung go chu (tai lai trang thi hien ngay).
  const [animatedId, setAnimatedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  // CLOSE-1: luot cau ket xong, dang chao ket: phien that da EVALUATING (next) nhung phong giu lai den khi doc xong.
  const [farewell, setFarewell] = useState<{ next: InterviewSession; questionId: string; reply: { vi: string; en: string } } | null>(
    null
  );
  const shown = farewell?.next ?? session;

  const questions = useMemo(() => [...(shown.questions ?? [])].sort((a, b) => a.order - b.order), [shown.questions]);
  const topicNumbers = useMemo(() => {
    const map = new Map<string, number>();
    let count = 0;
    for (const q of questions) {
      if (q.kind === 'MAIN') {
        count += 1;
        map.set(qid(q), count);
      }
    }
    return map;
  }, [questions]);

  // M2: so cau CHINH da tra loi (co noi dung) -> du nguong thi duoc "cham phan da tra loi" khi ket thuc som.
  const mainAnswered = useMemo(
    () => questions.filter((q) => q.kind === 'MAIN' && !!q.answeredAt && !!q.candidateAnswer?.trim()).length,
    [questions]
  );

  const conversation = shown.conversation;
  const currentId = conversation?.currentQuestionId ?? null;
  const current = questions.find((q) => qid(q) === currentId) ?? null;

  useBeforeUnload(session.status === 'IN_PROGRESS' && !farewell);

  // P4-21: giong noi. Doc cau hoi bang giong cua trinh duyet; ngon ngu theo nut vi/en cua phong.
  const { prefs, update: updatePrefs } = useVoicePrefs();
  const tts = useSpeechSynthesis(lang, {
    allowOnlineVoice: prefs.allowOnlineVoice,
    rate: prefs.rate,
    voiceURI: prefs.voiceURI?.[lang],
  });
  const [sttUnavailable, setSttUnavailable] = useState(false);
  const speechReady = canSpeak() && tts.available;
  const recordSupported = voiceFeatureEnabled() && canRecord();
  const textToRead = useCallback((q: Question) => [q.interviewerLead?.[lang], q.content[lang]].filter(Boolean).join(' '), [lang]);

  // CALL-1 C4: che do goi video. Chi nho lua chon "chat"; tai lai trang thi hien lai man hinh cho, vi trinh duyet
  // chi cho phat tieng tu dong sau mot thao tac cua nguoi dung (cu bam "Vao phong goi").
  const callKey = `interview_call_mode_${sessionId}`;
  const [mode, setMode] = useState<'call' | 'chat' | null>(() =>
    callEnabled && sessionStorage.getItem(callKey) !== 'chat' ? null : 'chat'
  );
  const [cameraOn, setCameraOn] = useState(true);
  const [captionsOn, setCaptionsOn] = useState(true);
  const avatar = useAvatarCall(sessionId);
  const { speak: avatarSpeak, interrupt: avatarInterrupt, nod: avatarNod, hangup: avatarHangup, speaking: avatarSpeaking } = avatar;
  const inCall = mode === 'call';
  const avatarLive = inCall && avatar.phase === 'live';

  // Doc cau hoi: nguoi phong van ao (backend tu lay van ban theo questionId) neu dang co video, khong thi giong trinh duyet.
  const speakQuestion = useCallback(
    (q: Question) => {
      if (avatarLive) {
        void avatarSpeak(qid(q), lang).then((ok) => {
          if (!ok && speechReady) tts.speak(textToRead(q));
        });
      } else if (speechReady) {
        tts.speak(textToRead(q));
      }
    },
    [avatarLive, avatarSpeak, lang, speechReady, tts, textToRead]
  );
  // CLARIFY-1: doc loi lam ro moi nhat (nguoi phong van ao: backend tu lay van ban theo questionId).
  const speakClarification = useCallback(
    (q: Question, item: ClarificationView) => {
      if (avatarLive) {
        void avatarSpeak(qid(q), lang, 'CLARIFICATION').then((ok) => {
          if (!ok && speechReady) tts.speak(item.reply[lang]);
        });
      } else if (speechReady) {
        tts.speak(item.reply[lang]);
      }
    },
    [avatarLive, avatarSpeak, lang, speechReady, tts]
  );
  const stopSpeaking = useCallback(() => {
    tts.stop();
    if (avatarSpeaking) avatarInterrupt();
  }, [tts, avatarSpeaking, avatarInterrupt]);

  // CALL-1 C5: mot VAD cho ca buoi goi (chi bat khi o phong goi + bat mic tu dong + da dong y dung mic)
  const autoListenOn =
    inCall &&
    prefs.autoListen &&
    !!prefs.consentAt &&
    recordSupported &&
    !sttUnavailable &&
    session.status === 'IN_PROGRESS' &&
    vadSupported();
  const vad = useVad(autoListenOn);
  const interviewerSpeaking = avatarLive ? avatarSpeaking : tts.speaking;

  const changeLang = (value: Lang) => {
    // Dung doc; nguoi dung bam "Nghe lai" de nghe bang ngon ngu moi.
    stopSpeaking();
    setLang(value);
  };

  const toggleSpeaker = () => {
    if (prefs.speakerOn) stopSpeaking();
    updatePrefs({ speakerOn: !prefs.speakerOn });
  };

  // Tu doc moi cau hoi moi dung mot lan (ke ca cau dau khi vao phong), neu loa dang bat.
  // Che do goi: cho ket noi video xong (live hoac du phong) roi moi doc, de khong doc hai lan bang hai giong.
  const readForIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!current || !currentId || readForIdRef.current === currentId) return;
    if (!prefs.speakerOn || current.answeredAt || mode === null) return;
    if (inCall && (avatar.phase === 'idle' || avatar.phase === 'connecting')) return;
    if (!avatarLive && !speechReady) return;
    readForIdRef.current = currentId;
    speakQuestion(current);
  }, [currentId, current, prefs.speakerOn, speechReady, mode, inCall, avatar.phase, avatarLive, speakQuestion]);

  // Phien sang cham diem / ket thuc: dong ket noi video (may GPU giai phong phien ngay)
  useEffect(() => {
    if (session.status !== 'IN_PROGRESS') avatarHangup();
  }, [session.status, avatarHangup]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [questions.length, pending]);

  const send = useCallback(
    async (text: string, skipped: boolean, inputMode: AnswerInputMode = 'TEXT', intent: TurnIntent = 'AUTO') => {
      if (!current || pending) return;
      const questionId = qid(current);
      const isSkipped = skipped || text.length === 0;
      if (intent === 'CLARIFY' && isSkipped) return;
      setPending(true);
      setError(null);
      stopSpeaking();
      try {
        const result = await interviewApi.answerTurn(sessionId, {
          expectedVersion: session.version,
          questionId,
          candidateAnswer: isSkipped ? undefined : text,
          skipped: isSkipped,
          inputMode,
          // AUTO la mac dinh cua server: khong gui truong nay.
          ...(intent !== 'AUTO' ? { intent } : {}),
        });
        sessionStorage.removeItem(draftKey(sessionId, questionId));
        if (result.replayed) {
          await onReload();
          return;
        }
        // CLARIFY-1: nguoi phong van lam ro, cau hien tai giu nguyen (chua tra loi): cap nhat cau do, doc loi lam ro.
        if (result.action === 'CLARIFY' && result.nextQuestion) {
          const updated = result.nextQuestion as Question;
          onSessionChange({
            ...session,
            status: result.status,
            version: result.version,
            conversation: result.conversation,
            questions: questions.map((q) => (qid(q) === questionId ? { ...q, ...updated } : q)),
          });
          if (prefs.speakerOn && result.clarification) speakClarification(updated, result.clarification);
          return;
        }
        const answeredAt = new Date().toISOString();
        const nextQuestions: Question[] = questions.map((q) =>
          qid(q) === questionId
            ? {
                ...q,
                candidateAnswer: isSkipped ? undefined : text,
                answeredAt,
              }
            : q
        );
        if (result.nextQuestion) {
          nextQuestions.push(result.nextQuestion as Question);
          setAnimatedId((result.nextQuestion as Question).id ?? null);
        }
        const nextSession: InterviewSession = {
          ...session,
          status: result.status,
          version: result.version,
          conversation: result.conversation,
          questions: result.closingReply
            ? nextQuestions.map((q) => (qid(q) === questionId ? { ...q, interviewerReply: result.closingReply } : q))
            : nextQuestions,
        };
        // CLOSE-1: luot cau ket -> chao ket truoc, roi moi sang man hinh cho cham diem.
        if (result.action === 'FINISH' && result.closingReply) {
          const reply = result.closingReply;
          setFarewell({ next: nextSession, questionId, reply });
          if (prefs.speakerOn) {
            if (avatarLive) {
              void avatarSpeak(questionId, lang, 'FAREWELL').then((ok) => {
                if (!ok && speechReady) tts.speak(reply[lang]);
              });
            } else if (speechReady) {
              tts.speak(reply[lang]);
            }
          }
          return;
        }
        onSessionChange(nextSession);
      } catch (err) {
        const code = errorCode(err);
        if (code && RELOAD_CODES.has(code)) {
          setError(translate(lang, 'interview.sessionChangedReloading'));
          await onReload();
        } else {
          // F-13: dich theo ngon ngu cua phong phong van (lang), khong phai ngon ngu giao dien chung.
          setError(localizeThrownError(err, lang) ?? translate(lang, 'interview.sendAnswerFailed'));
        }
      } finally {
        setPending(false);
      }
    },
    [
      current,
      pending,
      sessionId,
      session,
      questions,
      onSessionChange,
      onReload,
      stopSpeaking,
      lang,
      prefs.speakerOn,
      speakClarification,
      avatarLive,
      avatarSpeak,
      speechReady,
      tts,
    ]
  );

  // CLOSE-1: ket thuc nhip chao ket -> bao phien EVALUATING len trang cha (man hinh cho cham diem).
  const finishFarewell = useCallback(() => {
    if (!farewell) return;
    stopSpeaking();
    setFarewell(null);
    onSessionChange(farewell.next);
  }, [farewell, stopSpeaking, onSessionChange]);
  // Doc xong (nguoi phong van het noi) -> cho 1,5 s roi chuyen; khong co giong doc -> chuyen sau thoi gian doc uoc tinh.
  // Phong render lai moi giay (dong ho) va finishFarewell doi theo -> goi qua ref, khong thi hen gio bi dat lai lien tuc.
  const farewellSpokeRef = useRef(false);
  const finishFarewellRef = useRef(finishFarewell);
  useEffect(() => {
    finishFarewellRef.current = finishFarewell;
  });
  useEffect(() => {
    if (!farewell) {
      farewellSpokeRef.current = false;
      return;
    }
    if (interviewerSpeaking) {
      farewellSpokeRef.current = true;
      return;
    }
    const timer = window.setTimeout(
      () => finishFarewellRef.current(),
      farewellSpokeRef.current ? 1500 : farewellReadMs(farewell.reply[lang])
    );
    return () => window.clearTimeout(timer);
  }, [farewell, interviewerSpeaking, lang]);

  // Dong ho TUNG LUOT (P4-14): tinh tu luc cau hoi duoc dat ra (askedAt tu server).
  const secondsPerTurn = session.setupData?.secondsPerQuestion ?? DEFAULT_SECONDS_PER_QUESTION;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  // CLARIFY-1: hoi lai thi dong ho tinh lai tu lan lam ro cuoi (toi da 2 lan moi cau, server gioi han).
  const lastClarification = current?.clarifications?.[current.clarifications.length - 1] ?? null;
  const askedAtMs = lastClarification?.at
    ? new Date(lastClarification.at).getTime()
    : current?.askedAt
      ? new Date(current.askedAt).getTime()
      : null;
  // REDIRECT-1: lan keo lai (tra loi lac de) khong tinh vao luot hoi lai.
  const clarifyUsedHere = (current?.clarifications ?? []).filter((c) => c.outcome !== 'LIMIT' && c.outcome !== 'REDIRECTED').length;
  const canClarify =
    clarifyUsedHere < (conversation?.clarificationsPerQuestion ?? 2) &&
    (conversation?.clarificationsUsed ?? 0) < (conversation?.clarificationsMax ?? 6);
  const remaining = askedAtMs ? Math.max(0, Math.ceil((askedAtMs + secondsPerTurn * 1000 - now) / 1000)) : secondsPerTurn;

  const progressLabel =
    conversation?.stage === 'CLOSING' || farewell
      ? lang === 'vi'
        ? 'Kết thúc buổi phỏng vấn'
        : 'Wrapping up'
      : lang === 'vi'
        ? `Chủ đề ${conversation?.mainAsked ?? 1}/${conversation?.mainTotal ?? 5}`
        : `Topic ${conversation?.mainAsked ?? 1}/${conversation?.mainTotal ?? 5}`;

  const body = (
    <>
      {session.setupData?.fitAssessmentId && (
        <div
          data-testid="interview-intro"
          className="bg-primary-500/15 border border-primary-400/30 rounded-2xl px-5 py-3 text-sm text-primary-700"
        >
          {session.setupData.targetJobTitle
            ? translate(lang, 'room.chat.introWithTitle', {
                title: session.setupData.targetJobTitle,
              })
            : translate(lang, 'room.chat.intro')}
        </div>
      )}

      <main
        className={`flex-1 bg-surface-3/60 rounded-3xl p-4 sm:p-6 flex flex-col gap-4 overflow-y-auto ${inCall ? 'max-h-[55vh]' : ''}`}
        data-testid="transcript"
      >
        {questions.map((question) => {
          const id = qid(question);
          const answered = !!question.answeredAt || (!!question.candidateAnswer && id !== currentId);
          return (
            <React.Fragment key={id}>
              <InterviewerBubble
                question={question}
                lang={lang}
                animate={id === animatedId}
                topicNumber={topicNumbers.get(id) ?? null}
                onReplay={(speechReady || avatarLive) && id === currentId && !answered ? () => speakQuestion(question) : undefined}
              />
              {(question.clarifications ?? []).map((item, index, all) => (
                <ClarificationExchange
                  key={`${id}-c${index}`}
                  item={item}
                  lang={lang}
                  disabled={pending}
                  onSendAsAnswer={
                    !answered && id === currentId && index === all.length - 1 && item.trigger === 'AUTO'
                      ? () => void send(item.ask, false, 'TEXT', 'ANSWER')
                      : undefined
                  }
                />
              ))}
              {answered && <CandidateBubble answer={question.candidateAnswer} lang={lang} />}
              {answered && question.interviewerReply?.[lang] && <InterviewerReplyBubble text={question.interviewerReply[lang]} lang={lang} />}
            </React.Fragment>
          );
        })}
        {pending && (
          <div data-testid="interviewer-thinking" className="flex gap-3 items-center text-sm text-fg-muted">
            <div className="w-9 h-9 rounded-full bg-primary-600/80 text-white flex items-center justify-center text-xs font-bold">PV</div>
            <span className="animate-pulse">{lang === 'vi' ? 'Người phỏng vấn đang suy nghĩ…' : 'The interviewer is thinking…'}</span>
          </div>
        )}
        <div ref={bottomRef} />
      </main>

      {farewell && (
        <footer data-testid="farewell-footer" className="bg-surface rounded-3xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-fg-muted">
            {lang === 'vi'
              ? 'Buổi phỏng vấn đã kết thúc. Hệ thống đang chấm điểm câu trả lời của bạn.'
              : 'The interview is over. Your answers are being scored.'}
          </p>
          <button
            type="button"
            data-testid="farewell-continue"
            onClick={finishFarewell}
            className="px-5 py-2.5 rounded-xl font-bold text-white bg-primary-600 hover:bg-primary-700"
          >
            {lang === 'vi' ? 'Xem kết quả' : 'See results'}
          </button>
        </footer>
      )}

      {current && !farewell && (
        <AnswerComposer
          // CLARIFY-1: sau moi lan hoi lai o nhap lam moi (noi dung vua gui la cau hoi, khong phai cau tra loi).
          key={`${qid(current)}:${current.clarifications?.length ?? 0}`}
          canClarify={canClarify}
          sessionId={sessionId}
          questionId={qid(current)}
          isClosing={current.kind === 'CLOSING'}
          lang={lang}
          pending={pending}
          expired={!!askedAtMs && remaining === 0}
          error={error}
          onSend={(text, skipped, inputMode, intent) => void send(text, skipped, inputMode, intent)}
          voice={{
            micAvailable: recordSupported && !sttUnavailable,
            unsupported: !recordSupported,
            consentGiven: !!prefs.consentAt,
            onConsent: () => updatePrefs({ consentAt: new Date().toISOString() }),
            onBeforeRecord: stopSpeaking,
            onUnavailable: () => setSttUnavailable(true),
          }}
          turn={
            // Trinh duyet khong chay duoc VAD (thieu AudioWorklet/WebAssembly): giu nut mic bam tay nhu cu
            inCall && vadSupported()
              ? {
                  vad,
                  autoListen: prefs.autoListen,
                  submitMode: prefs.submitMode,
                  interviewerSpeaking,
                  // Giong qua WebRTC: trinh duyet khu tieng vong nen cho ngat loi; giong trinh duyet thi khong
                  bargeInAllowed: avatarLive,
                  onBargeIn: stopSpeaking,
                  onPause: avatarLive ? avatarNod : undefined,
                  onAutoListen: (on) => updatePrefs({ autoListen: on }),
                  onSubmitMode: (mode) => updatePrefs({ submitMode: mode }),
                }
              : undefined
          }
        />
      )}
    </>
  );

  if (callEnabled && mode === null && session.status === 'IN_PROGRESS') {
    return (
      <CallPreJoin
        lang={lang}
        jobTitle={session.setupData?.targetJobTitle ?? undefined}
        cameraOn={cameraOn}
        onToggleCamera={() => setCameraOn((on) => !on)}
        checkAvailable={avatar.check}
        onJoinCall={() => {
          setMode('call');
          void avatar.connect();
        }}
        onChooseChat={() => {
          sessionStorage.setItem(callKey, 'chat');
          setMode('chat');
        }}
      />
    );
  }

  const switchToChat = () => {
    stopSpeaking();
    avatarHangup();
    sessionStorage.setItem(callKey, 'chat');
    setMode('chat');
  };
  const currentUnanswered = current && !current.answeredAt ? current : null;

  return (
    <div className="min-h-screen bg-canvas p-4 sm:p-6 flex flex-col">
      <div className={`${inCall ? 'max-w-7xl' : 'max-w-3xl'} w-full mx-auto flex-1 flex flex-col gap-4`}>
        <header className="bg-surface rounded-3xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold text-fg-subtle uppercase tracking-wider">
              {lang === 'vi' ? 'Phỏng vấn trực tiếp' : 'Live interview'}
            </p>
            <p data-testid="conversation-progress" className="text-lg font-bold text-fg">
              {progressLabel}
            </p>
            {conversation && conversation.followUpsUsed > 0 && (
              <p className="text-xs text-fg-muted">
                {lang === 'vi'
                  ? `Đã hỏi nối tiếp ${conversation.followUpsUsed} lần`
                  : `${conversation.followUpsUsed} follow-up question(s)`}
              </p>
            )}
          </div>
          <div className="flex flex-col items-center">
            <span className="text-xs font-bold text-fg-subtle uppercase tracking-wider">
              {lang === 'vi' ? 'Thời gian câu này' : 'Time for this turn'}
            </span>
            <span
              data-testid="turn-timer"
              className={`text-2xl font-black font-mono ${remaining <= TURN_WARNING_SECONDS ? 'text-red-600 animate-pulse' : 'text-fg'}`}
            >
              {formatSeconds(remaining)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {callEnabled && mode === 'chat' && session.status === 'IN_PROGRESS' && (
              <button
                type="button"
                data-testid="switch-to-call"
                onClick={() => {
                  sessionStorage.removeItem(callKey);
                  setMode(null);
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-primary-700 bg-primary-500/10 hover:bg-primary-500/20"
              >
                {translate(lang, 'room.call.switchToCall')}
              </button>
            )}
            {(speechReady || inCall) && <SpeakerToggle on={prefs.speakerOn} lang={lang} onToggle={toggleSpeaker} />}
            {speechReady && (
              <VoiceSettings
                lang={lang}
                rate={prefs.rate}
                voices={tts.voices}
                currentVoiceURI={tts.currentVoiceURI}
                onRateChange={(rate) => updatePrefs({ rate })}
                onVoiceChange={(voiceURI) =>
                  updatePrefs({
                    voiceURI: { ...prefs.voiceURI, [lang]: voiceURI },
                  })
                }
              />
            )}
            <AbandonSessionControl
              sessionId={sessionId}
              version={session.version}
              lang={lang}
              mainAnswered={mainAnswered}
              disabled={pending}
              onDone={(result) => {
                stopSpeaking();
                avatarHangup();
                if (result.status === 'EVALUATING') {
                  // Ket thuc som + cham: man hinh cho cham diem, xong tu chuyen sang trang ket qua.
                  onSessionChange({
                    ...session,
                    status: 'EVALUATING',
                    version: result.version,
                    endedEarly: true,
                  });
                } else {
                  onAbandoned?.();
                }
              }}
            />
            <div className="bg-surface-3 p-1 rounded-lg inline-flex">
              {(['vi', 'en'] as const).map((value) => (
                <button
                  key={value}
                  onClick={() => changeLang(value)}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold ${lang === value ? 'bg-surface text-primary-700 shadow-sm' : 'text-fg-muted'}`}
                >
                  {value.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </header>

        {inCall && (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-start">
            <CallStage
              lang={lang}
              phase={avatar.phase}
              stream={avatar.stream}
              speaking={interviewerSpeaking}
              candidateSpeaking={vad.userSpeaking}
              caption={
                farewell
                  ? farewell.reply[lang]
                  : currentUnanswered
                  ? lastClarification
                    ? lastClarification.reply[lang]
                    : textToRead(currentUnanswered)
                  : null
              }
              captionsOn={captionsOn}
              cameraOn={cameraOn}
              onToggleCaptions={() => setCaptionsOn((on) => !on)}
              onToggleCamera={() => setCameraOn((on) => !on)}
              onReplay={currentUnanswered && (avatarLive || speechReady) ? () => speakQuestion(currentUnanswered) : undefined}
              onSwitchToChat={switchToChat}
            />
            <div className="flex flex-col gap-4 min-w-0">{body}</div>
          </div>
        )}
        {!inCall && body}
      </div>
    </div>
  );
};
