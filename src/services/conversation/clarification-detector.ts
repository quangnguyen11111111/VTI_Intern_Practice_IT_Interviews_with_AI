// Tác dụng: Đoán tin nhắn của ứng viên ở một lượt là CÂU TRẢ LỜI, CÂU HỎI LẠI về câu hỏi (xin làm rõ) hay
//   XIN ĐÁP ÁN / GỢI Ý (0 token, chỉ so mẫu chữ), để ConversationService quyết định có gọi AI làm rõ hay không.
/*
 * ĐỌC THEO LUỒNG (CLARIFY-1, 14/12/2026)
 * ← Được gọi từ: ConversationService.answerTurn → clarification-responder.ts respondToClarification.
 * intent EXPLICIT (ứng viên bấm "Hỏi lại người phỏng vấn") → luôn là hỏi lại; chỉ tách riêng trường hợp xin đáp án.
 * intent ANSWER (hết giờ tự gửi, "gửi lại như câu trả lời") → luôn là câu trả lời.
 * AUTO (mặc định, gồm cả lời nói trong phòng gọi):
 *   > MAX_CLARIFY_WORDS từ                                  → ANSWER (câu dài là câu trả lời dù có dấu hỏi)
 *   có mẫu xin đáp án / gợi ý / xác nhận đúng-sai           → ANSWER_SEEKING (từ chối bằng câu mẫu, KHÔNG gọi AI)
 *   có mẫu hỏi lại rõ ràng ("ý anh là", "nhắc lại", "what do you mean") → CLARIFY, strength STRONG
 *   cụm "theo ngữ cảnh" ("không hiểu", "phạm vi") + có dấu hỏi / rất ngắn → CLARIFY, STRONG
 *   ngắn (≤ WEAK_MAX_WORDS từ) và kết thúc bằng "?"         → CLARIFY, strength WEAK (AI xác nhận)
 *   còn lại                                                  → ANSWER
 * Nhận nhầm câu trả lời thành câu hỏi lại thì không mất gì: lượt không bị tính, client hiện nút "Gửi lại như câu trả lời".
 */

export type ClarificationIntent = 'AUTO' | 'ANSWER' | 'CLARIFY';

export type MessageKind = 'ANSWER' | 'CLARIFY' | 'ANSWER_SEEKING';

export interface MessageClassification {
  kind: MessageKind;
  // STRONG: có cụm hỏi lại rõ ràng hoặc ứng viên bấm nút; WEAK: chỉ là câu ngắn có dấu hỏi.
  strength: 'STRONG' | 'WEAK';
  trigger: 'AUTO' | 'EXPLICIT';
}

// Câu hỏi lại thật thường ngắn; quá ngưỡng này thì coi là câu trả lời (kể cả câu trả lời có hỏi tu từ).
export const MAX_CLARIFY_WORDS = 45;
export const WEAK_MAX_WORDS = 25;

// Bỏ dấu, chữ thường, chỉ giữ chữ / số / khoảng trắng (người dùng hay gõ không dấu).
export function foldText(text: string): string {
  return ` ${text
    .normalize('NFC')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `;
}

const hasAny = (folded: string, phrases: string[]) => phrases.some((p) => folded.includes(` ${p} `));

// Xin đáp án / gợi ý / ý chính / câu trả lời mẫu (so trên chữ đã bỏ dấu).
const ANSWER_SEEKING = [
  // vi
  'dap an', 'goi y', 'tra loi giup', 'tra loi ho', 'tra loi mau', 'cau tra loi mau', 'cau tra loi dung', 'nen tra loi',
  'tra loi the nao', 'tra loi nhu the nao', 'tra loi sao', 'phai tra loi', 'y chinh', 'giai giup', 'lam giup', 'noi giup',
  'noi luon', 'cach giai', 'loi giai', 'huong giai', 'cho em xin y', 'cho minh xin y', 'cho toi xin y', 'tiet lo',
  // en
  'the answer', 'correct answer', 'right answer', 'model answer', 'sample answer', 'example answer', 'expected answer',
  'a hint', 'any hint', 'any hints', 'some hints', 'hint', 'hints', 'key points', 'how should i answer', 'what should i say',
  'what should i answer', 'answer for me', 'solve it', 'solve this', 'tell me how to', 'give me the solution', 'the solution',
  // Test tay 14/12: "example of what a good response would include" lot qua (AI cham qua gio -> bi tinh la cau tra loi).
  'good answer', 'good response', 'ideal answer', 'best answer', 'perfect answer', 'should include', 'should mention',
  'should cover', 'what to say', 'what to include', 'example of what', 'cau tra loi tot', 'cau tra loi hay', 'nen neu',
  'nen nhac', 'can neu nhung gi', 'can noi nhung gi',
];

// Xác nhận đúng / sai ý của ứng viên ("dùng Redis có đúng không?"). Giữ DẤU vì bỏ dấu thì "đúng" trùng "dùng".
const CONFIRMATION_SEEKING = /(đúng không|đúng ko|đúng chưa|có đúng|đúng hông|phải không ạ\s*\?*$|is (that|it|this) (right|correct)|am i (right|correct)|right\?$|correct\?$)/u;

// Hỏi lại về chính câu hỏi (so trên chữ đã bỏ dấu). Cụm "chắc chắn": tự nó đủ để coi là hỏi lại.
const CLARIFY_CUES = [
  // vi
  'y anh la', 'y chi la', 'y ban la', 'y cua anh', 'y cua chi', 'y cua ban', 'y cau hoi', 'cau hoi nay', 'cau hoi la',
  'cau hoi tren', 'noi ro hon', 'giai thich ro', 'giai thich lai', 'giai thich them ve cau', 'lam ro', 'nhac lai cau',
  'nhac lai giup', 'lap lai cau', 'hoi lai', 'doc lai cau', 'chua hieu cau', 'khong hieu cau', 'ko hieu cau',
  'chua ro cau', 'anh muon hoi', 'chi muon hoi', 'ban muon hoi', 'anh dang hoi', 'chi dang hoi', 'ban dang hoi',
  'co phai anh', 'co phai chi', 'co phai ban', 'boi canh nao', 'tinh huong nao',
  // en
  'what do you mean', 'do you mean', 'clarify', 'rephrase', 'repeat the question', 'repeat that', 'say that again',
  'could you repeat', 'can you repeat', 'not sure what you mean', 'are you asking', 'in what context', 'which context',
  'should i assume', 'can i assume', 'what scope',
];

// Cụm "theo ngữ cảnh": hay gặp cả trong câu trả lời ("người dùng không hiểu...", "phạm vi của let...") nên chỉ tính
// khi tin nhắn kết thúc bằng dấu hỏi hoặc rất ngắn (≤ CONTEXT_CUE_MAX_WORDS từ, vd "Em chưa hiểu lắm ạ").
const CONTEXT_CUES = [
  'chua hieu', 'khong hieu', 'ko hieu', 'chua ro', 'chua nam duoc', 'la sao', 'nghia la gi', 'nghia la sao', 'cu the hon',
  'pham vi', 'co phai la', 'trong boi canh', 'duoc hieu la', 'nhac lai', 'noi ro',
  'i don t understand', 'i dont understand', 'you mean', 'more specific', 'what exactly', 'what kind of', 'the scope',
];
// "giả định" chỉ so CÓ DẤU: bỏ dấu thì trùng "gia đình" (câu giới thiệu bản thân).
const ASSUMPTION_CUE = /giả định|giả sử/u;
export const CONTEXT_CUE_MAX_WORDS = 12;

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function classifyMessage(text: string, intent: ClarificationIntent = 'AUTO'): MessageClassification {
  const raw = (text ?? '').trim();
  const lowered = raw.normalize('NFC').toLowerCase();
  const folded = foldText(raw);
  const seeksAnswer = hasAny(folded, ANSWER_SEEKING) || CONFIRMATION_SEEKING.test(lowered);

  if (intent === 'ANSWER') return { kind: 'ANSWER', strength: 'STRONG', trigger: 'EXPLICIT' };
  if (intent === 'CLARIFY') {
    return { kind: seeksAnswer ? 'ANSWER_SEEKING' : 'CLARIFY', strength: 'STRONG', trigger: 'EXPLICIT' };
  }

  const words = wordCount(raw);
  if (words === 0 || words > MAX_CLARIFY_WORDS) return { kind: 'ANSWER', strength: 'STRONG', trigger: 'AUTO' };
  const endsWithQuestion = /[?？]\s*$/.test(raw);
  // Câu xin đáp án phải "giống câu hỏi" (có dấu hỏi hoặc ngắn), tránh bắt câu trả lời có nhắc chữ "gợi ý".
  if (seeksAnswer && (endsWithQuestion || words <= WEAK_MAX_WORDS)) {
    return { kind: 'ANSWER_SEEKING', strength: 'STRONG', trigger: 'AUTO' };
  }
  if (hasAny(folded, CLARIFY_CUES)) return { kind: 'CLARIFY', strength: 'STRONG', trigger: 'AUTO' };
  const questionLike = endsWithQuestion || words <= CONTEXT_CUE_MAX_WORDS;
  if (questionLike && (hasAny(folded, CONTEXT_CUES) || (endsWithQuestion && ASSUMPTION_CUE.test(lowered)))) {
    return { kind: 'CLARIFY', strength: 'STRONG', trigger: 'AUTO' };
  }
  if (endsWithQuestion && words <= WEAK_MAX_WORDS) return { kind: 'CLARIFY', strength: 'WEAK', trigger: 'AUTO' };
  return { kind: 'ANSWER', strength: 'STRONG', trigger: 'AUTO' };
}
