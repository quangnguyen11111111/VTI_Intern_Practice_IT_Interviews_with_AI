// Tác dụng: đồng hồ TỪNG LƯỢT của phòng hội thoại (P4-14): đếm từ lúc câu hỏi được đặt ra (askedAt) hoặc từ lần làm rõ
//   cuối (CLARIFY-1); cho biết còn được hỏi lại câu này không.
import { useEffect, useState } from 'react';
import type { InterviewSession, Question } from '../types';

export function useTurnClock(current: Question | null, conversation: InterviewSession['conversation'], secondsPerTurn: number) {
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
  return { lastClarification, askedAtMs, canClarify, remaining };
}
