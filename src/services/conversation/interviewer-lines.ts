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

// F-08 (03/12/2026): loi xac nhan TRUNG TINH, khong khen / che giua buoi. Do phu 0 token co the sai (nhoi tu khoa
// van co the duoc STRONG), va nguoi phong van that cung khong danh gia tung cau. STRONG va OK dung chung mot bo cau.
const NEUTRAL_ACKS: Line[] = [
  { en: 'Thank you.', vi: 'Cảm ơn bạn.' },
  { en: 'Okay, noted.', vi: 'Được rồi, mình ghi nhận.' },
  { en: 'Thanks for sharing.', vi: 'Cảm ơn bạn đã chia sẻ.' },
];

const ACKS: Record<AnswerQuality, Line[]> = {
  STRONG: NEUTRAL_ACKS,
  OK: NEUTRAL_ACKS,
  // LEAD-1 (14/12/2026): bo "minh chuyen sang chu de khac" vi loi gioi thieu chu de ngay sau da noi chuyen chu de
  // (bi lap), va truoc cau ket thi "chu de khac" la sai. Loi xac nhan chi xac nhan, viec chuyen chu de do PHASE_INTROS noi.
  WEAK: [
    { en: "That's alright, thank you.", vi: 'Không sao, cảm ơn bạn.' },
    { en: 'Okay, noted.', vi: 'Được rồi, mình ghi nhận.' },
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
};

// LEAD-1: truoc cau ket chi xac nhan ngan; cau ket (CLOSING_TEMPLATE) tu noi "Phan cua minh den day la het".
// Truoc day: "Khong sao, minh chuyen sang chu de khac nhe. Cam on ban da danh thoi gian..." roi moi "Phan cua minh
// den day la het" -> vua noi chuyen chu de vua ket thuc, cam on truoc khi bao ket thuc.
const CLOSING_ACKS: Record<AnswerQuality, Line[]> = {
  STRONG: [{ en: 'Thank you.', vi: 'Cảm ơn bạn.' }],
  OK: [{ en: 'Thank you.', vi: 'Cảm ơn bạn.' }],
  WEAK: [{ en: "That's alright, thank you.", vi: 'Không sao, cảm ơn bạn.' }],
  SKIPPED: [{ en: "No problem, let's skip that one.", vi: 'Không sao, mình bỏ qua câu này nhé.' }],
};

const DIFFICULTY_HINT = {
  UP: { en: "I'll raise the difficulty a little.", vi: 'Mình sẽ nâng độ khó lên một chút.' },
  DOWN: { en: "This one focuses more on the fundamentals.", vi: 'Câu tiếp theo sẽ tập trung vào phần nền tảng hơn.' },
};

// F-06 (30/11/2026): loi dan theo NGUON cau noi tiep, de khong noi sai su that. Truoc day moi cau noi tiep (ca cau co
// dinh trong kho) deu co the duoc dan bang "Minh hoi them ve diem ban vua neu", trong khi chi AI probe moi doc cau tra loi.
// Khong khen / che (F-08): loi dan dao sau khong noi "ban tra loi tot".
// LEAD-1 (14/12/2026): bo cau dan cung ("Minh muon hoi ky hon mot phan trong cau tra loi cua ban", "Minh hoi them mot
// cau trong chu de nay") va cau dan dang CAU HOI cua TEMPLATE ("Ban co the noi ro hon mot chut khong?" roi lai hoi
// tiep mot cau nua = hai cau hoi lien nhau). Loi dan khong ket thuc bang dau hoi; cau hoi that nam o noi dung cau.
const FOLLOW_UP_LEADS: Record<'AI' | 'BANK_GAP' | 'BANK_DEEPEN' | 'TEMPLATE', Line[]> = {
  AI: [
    { en: 'Let me follow up on what you just said.', vi: 'Mình hỏi thêm về điểm bạn vừa nêu nhé.' },
    { en: 'About what you just described, I would like to go a bit deeper.', vi: 'Về phần bạn vừa kể, mình muốn hỏi sâu thêm một chút.' },
  ],
  BANK_GAP: [
    { en: "Staying on this topic, let's look at another aspect.", vi: 'Vẫn ở chủ đề này, mình hỏi thêm một khía cạnh khác nhé.' },
    { en: 'Still on this topic, one more question.', vi: 'Cũng trong chủ đề này, mình hỏi thêm một câu nhé.' },
  ],
  BANK_DEEPEN: [
    { en: "Let's go one step further on this topic.", vi: 'Mình đi sâu thêm một bước ở chủ đề này nhé.' },
    { en: "Let's try a harder question on the same topic.", vi: 'Mình thử một câu khó hơn trong cùng chủ đề nhé.' },
  ],
  TEMPLATE: [
    { en: 'I would like to hear a bit more detail.', vi: 'Mình muốn nghe cụ thể hơn một chút.' },
  ],
};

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

// Loi dan truoc mot cau chinh moi: xac nhan cau truoc + gioi thieu chu de + goi y do kho.
// Truoc cau ket: chi xac nhan ngan (CLOSING_ACKS), cau ket tu bao het phan hoi.
// difficultyDelta: huong doi do kho THAT (F-07: caller chi truyen khac 0 khi cau ke tiep thuc su kho / de hon cau truoc).
export function transitionLead(params: {
  previousQuality: AnswerQuality;
  nextPhase: string | null | undefined;
  difficultyDelta: number;
  seed: number;
}): Line {
  const key = phaseKey(params.nextPhase);
  if (key === 'CLOSING') return pick(CLOSING_ACKS[params.previousQuality], params.seed);
  const ack = pick(ACKS[params.previousQuality], params.seed);
  const intros = PHASE_INTROS[key] ?? PHASE_INTROS.TECHNICAL;
  const intro = key === 'OPENING' ? null : pick(intros, params.seed);
  const hint =
    params.difficultyDelta > 0 ? DIFFICULTY_HINT.UP : params.difficultyDelta < 0 ? DIFFICULTY_HINT.DOWN : null;
  return join(ack, intro, hint);
}

// source/intent la nguon THAT cua cau noi tiep (sau khi AI loi thi la BANK hoac TEMPLATE).
export function followUpLead(source: 'AI' | 'BANK' | 'TEMPLATE', intent: 'GAP' | 'DEEPEN', seed: number): Line {
  const key = source === 'BANK' ? (intent === 'DEEPEN' ? 'BANK_DEEPEN' : 'BANK_GAP') : source;
  return pick(FOLLOW_UP_LEADS[key], seed);
}

export function fallbackFollowUp(phase: string | null | undefined, seed: number): Line {
  const key = phaseKey(phase);
  return pick(FALLBACK_FOLLOW_UPS[key] ?? FALLBACK_FOLLOW_UPS.TECHNICAL, seed);
}
