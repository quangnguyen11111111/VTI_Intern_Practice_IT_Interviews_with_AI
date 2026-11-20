// Tác dụng: Lời dẫn mẫu en/vi của người phỏng vấn (chào, xác nhận, chuyển chủ đề), xoay vòng.
// Loi thoai mau cua nguoi phong van (0 token): loi chao, xac nhan cau tra loi, chuyen chu de,
// cau hoi noi tiep du phong. Chon xoay vong theo so thu tu de do lap lai.

export interface Line {
  en: string;
  vi: string;
}

export type AnswerQuality = 'STRONG' | 'OK' | 'WEAK' | 'SKIPPED';

const pick = <T>(items: T[], seed: number): T => items[Math.abs(Math.trunc(seed)) % items.length];

const join = (...parts: (Line | null | undefined)[]): Line => {
  const present = parts.filter((p): p is Line => !!p);
  return { en: present.map((p) => p.en).join(' '), vi: present.map((p) => p.vi).join(' ') };
};

const GREETING: Line = {
  en: "Hi, I'm your interviewer today. We'll go through a few topics; just answer naturally as you would in a real interview.",
  vi: 'Chào bạn, mình là người phỏng vấn hôm nay. Buổi trao đổi gồm vài chủ đề, bạn cứ trả lời tự nhiên như khi phỏng vấn thật nhé.',
};

const ACKS: Record<AnswerQuality, Line[]> = {
  STRONG: [
    { en: 'Thanks, that was a clear answer.', vi: 'Cảm ơn bạn, câu trả lời khá rõ ràng.' },
    { en: 'Great, I have a good picture of that now.', vi: 'Rất tốt, mình đã nắm được ý của bạn.' },
    { en: 'Good, that covers it well.', vi: 'Tốt, phần này bạn trình bày khá đầy đủ.' },
  ],
  OK: [
    { en: 'Thanks for sharing.', vi: 'Cảm ơn bạn đã chia sẻ.' },
    { en: 'Okay, I see.', vi: 'Mình hiểu rồi.' },
    { en: 'Alright, noted.', vi: 'Được rồi, mình ghi nhận.' },
  ],
  WEAK: [
    { en: "That's fine, let's move on to another topic.", vi: 'Không sao, mình chuyển sang chủ đề khác nhé.' },
    { en: "Okay, let's continue with the next part.", vi: 'Được rồi, mình sang phần tiếp theo.' },
  ],
  SKIPPED: [
    { en: "No problem, let's skip that one.", vi: 'Không sao, mình bỏ qua câu này nhé.' },
    { en: "That's okay, let's move on.", vi: 'Không vấn đề gì, mình đi tiếp nhé.' },
  ],
};

const PHASE_INTROS: Record<string, Line[]> = {
  CV_DEEP_DIVE: [
    { en: "Now I'd like to dig into one of the projects on your CV.", vi: 'Giờ mình muốn đi sâu hơn vào một dự án trong CV của bạn.' },
  ],
  JD_TECHNICAL: [
    { en: "Next, a technical question related to this role's requirements.", vi: 'Tiếp theo là một câu hỏi kỹ thuật liên quan tới yêu cầu của vị trí.' },
    { en: "Let's switch to a technical topic from the job description.", vi: 'Mình chuyển sang một chủ đề kỹ thuật trong JD nhé.' },
  ],
  SCENARIO: [
    { en: "Now let me give you a realistic on-the-job situation.", vi: 'Giờ mình đưa ra một tình huống thực tế trong công việc.' },
  ],
  TECHNICAL: [
    { en: 'Next, a technical question.', vi: 'Tiếp theo là một câu hỏi kỹ thuật.' },
    { en: "Let's move on to another technical topic.", vi: 'Mình chuyển sang một chủ đề kỹ thuật khác nhé.' },
  ],
  CLOSING: [
    { en: 'Thank you for your time answering my questions.', vi: 'Cảm ơn bạn đã dành thời gian trả lời các câu hỏi của mình.' },
  ],
};

const DIFFICULTY_HINT = {
  UP: { en: "I'll raise the difficulty a little.", vi: 'Mình sẽ nâng độ khó lên một chút.' },
  DOWN: { en: "This one focuses more on the fundamentals.", vi: 'Câu tiếp theo sẽ tập trung vào phần nền tảng hơn.' },
};

const FOLLOW_UP_LEADS: Line[] = [
  { en: "I'd like to go a bit deeper on that.", vi: 'Mình muốn hỏi sâu thêm một chút về ý này.' },
  { en: 'Could you elaborate a little more?', vi: 'Bạn có thể nói rõ hơn một chút không?' },
  { en: 'Let me follow up on that point.', vi: 'Mình hỏi thêm về điểm bạn vừa nêu nhé.' },
];

// Cau hoi noi tiep du phong khi kho khong co follow-up va khong goi duoc AI.
const FALLBACK_FOLLOW_UPS: Record<string, Line[]> = {
  OPENING: [
    {
      en: 'Among the experiences you just mentioned, which part did you do yourself, and what was the concrete result?',
      vi: 'Trong các kinh nghiệm bạn vừa kể, đâu là phần bạn trực tiếp làm và kết quả cụ thể ra sao?',
    },
  ],
  CV_DEEP_DIVE: [
    {
      en: 'What exactly was your own role in that part, and what measurable result did it bring (performance, time, defects...)?',
      vi: 'Cụ thể vai trò của bạn trong phần đó là gì, và kết quả đo được (hiệu năng, thời gian, số lỗi...) ra sao?',
    },
    {
      en: 'If you could redo that part, what technical decision would you change and why?',
      vi: 'Nếu được làm lại phần đó, bạn sẽ thay đổi quyết định kỹ thuật nào và vì sao?',
    },
  ],
  SCENARIO: [
    {
      en: 'What is the biggest risk in that approach, and how would you detect and handle it?',
      vi: 'Rủi ro lớn nhất trong cách làm đó là gì, và bạn sẽ phát hiện, xử lý nó như thế nào?',
    },
  ],
  TECHNICAL: [
    {
      en: 'Can you give a concrete example from a real project to illustrate what you just said?',
      vi: 'Bạn có thể lấy một ví dụ cụ thể từ dự án thực tế để minh hoạ cho ý vừa nêu không?',
    },
    {
      en: 'What trade-offs or pitfalls should one watch out for with that approach?',
      vi: 'Cách làm đó có những đánh đổi hoặc lỗi thường gặp nào cần lưu ý?',
    },
  ],
};

const phaseKey = (phase: string | null | undefined): string =>
  phase === 'JD_TECHNICAL' || phase === 'CV_DEEP_DIVE' || phase === 'SCENARIO' || phase === 'CLOSING' || phase === 'OPENING'
    ? phase
    : 'TECHNICAL';

export function greetingLead(): Line {
  return GREETING;
}

// Loi dan truoc mot cau chinh moi (hoac cau ket): xac nhan cau truoc + gioi thieu chu de + goi y do kho.
export function transitionLead(params: {
  previousQuality: AnswerQuality;
  nextPhase: string | null | undefined;
  difficultyDelta: number;
  seed: number;
}): Line {
  const ack = pick(ACKS[params.previousQuality], params.seed);
  const key = phaseKey(params.nextPhase);
  const intros = PHASE_INTROS[key] ?? PHASE_INTROS.TECHNICAL;
  const intro = key === 'OPENING' ? null : pick(intros, params.seed);
  const hint =
    key === 'CLOSING' ? null : params.difficultyDelta > 0 ? DIFFICULTY_HINT.UP : params.difficultyDelta < 0 ? DIFFICULTY_HINT.DOWN : null;
  return join(ack, intro, hint);
}

export function followUpLead(seed: number): Line {
  return pick(FOLLOW_UP_LEADS, seed);
}

export function fallbackFollowUp(phase: string | null | undefined, seed: number): Line {
  const key = phaseKey(phase);
  return pick(FALLBACK_FOLLOW_UPS[key] ?? FALLBACK_FOLLOW_UPS.TECHNICAL, seed);
}
