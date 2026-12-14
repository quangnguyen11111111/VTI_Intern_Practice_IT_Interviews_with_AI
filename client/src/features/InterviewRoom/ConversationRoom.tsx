// Tác dụng: Phòng phỏng vấn dạng chat cho phiên ADAPTIVE: ô trả lời theo lượt (lưu nháp
//   sessionStorage, hết giờ tự gửi), tích hợp giọng nói (P4-21), chế độ gọi video với người phỏng vấn ảo (CALL-1 C4).
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md mục 3.8, 3.9, 3.15)
 * ← Được dùng bởi: InterviewRoom khi phiên có `conversation` (strategy ADAPTIVE).
 * SPLIT-1 (14/12/2026): file này giữ trạng thái phòng + gửi lượt; phần giao diện tách ra thư mục conversation/:
 *   ChatBubbles (bong bóng chat), AnswerComposer (ô trả lời + mic), ConversationHeader (tiến độ, đồng hồ, ngôn ngữ),
 *   useTurnClock (đồng hồ lượt, còn được hỏi lại không), useFarewellTimer (nhịp chào kết), conversation-utils.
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
import { SpeakerToggle, VoiceSettings } from './voice/VoiceControls';
import { DEFAULT_SECONDS_PER_QUESTION } from './constants';
import { useBeforeUnload } from './hooks/useBeforeUnload';
import { AbandonSessionControl } from './components/AbandonSessionControl';
import { localizeThrownError } from '../../i18n/errorMessages';
import { translate } from '../../i18n/translate';
import { useAvatarCall } from './call/useAvatarCall';
import { CallStage } from './call/CallStage';
import { CallPreJoin } from './call/CallPreJoin';
import { useVad } from './voice/useVad';
import { vadSupported } from './voice/vadEngine';
import { CandidateBubble, ClarificationExchange, InterviewerBubble, InterviewerReplyBubble } from './conversation/ChatBubbles';
import { AnswerComposer } from './conversation/AnswerComposer';
import { ConversationHeader } from './conversation/ConversationHeader';
import { useTurnClock } from './conversation/useTurnClock';
import { useFarewellTimer } from './conversation/useFarewellTimer';
import { draftKey, errorCode, qid, RELOAD_CODES, type Lang } from './conversation/conversation-utils';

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
  useFarewellTimer(farewell, interviewerSpeaking, lang, finishFarewell);

  // Dong ho TUNG LUOT (P4-14): tinh tu luc cau hoi duoc dat ra (askedAt tu server).
  const secondsPerTurn = session.setupData?.secondsPerQuestion ?? DEFAULT_SECONDS_PER_QUESTION;
  const { lastClarification, askedAtMs, canClarify, remaining } = useTurnClock(current, conversation, secondsPerTurn);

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
        <ConversationHeader
          lang={lang}
          progressLabel={progressLabel}
          followUpsUsed={conversation?.followUpsUsed ?? 0}
          remaining={remaining}
          onChangeLang={changeLang}
        >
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
        </ConversationHeader>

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
