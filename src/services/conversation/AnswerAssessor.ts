// Tác dụng: Đánh giá cục bộ độ phủ ý chính của câu trả lời (0 token, không phải điểm chính thức).
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: ConversationService.planNext (mỗi lượt trả lời).
 * coverage = 0,6 × (tổng trọng số ý chính trúng / tổng trọng số) + 0,4 × độ cụ thể. Không có ý chính → chỉ dùng độ cụ thể.
 * Ý chính "trúng" khi trong CÙNG MỘT MỆNH ĐỀ (câu tách bởi . ! ? xuống dòng, rồi tách tiếp bởi , ;) có
 *   (F-01, 26/11/2026):
 *   - một alias + một dấu hiệu nữa (alias khác / từ khoá của nhãn / tên khái niệm của câu hỏi), hoặc
 *   - một alias nằm trong câu là một PHÁT BIỂU: ≥ 5 từ không thuộc alias nào và không có trong câu hỏi
 *     (câu thật có liệt kê vẫn tính; danh sách toàn alias thì không), hoặc
 *   - ≥ 2 từ khoá của nhãn (en hoặc vi) và ≥ 50% số từ khoá của nhãn đó; mệnh đề nằm trong một câu nói thật chỉ
 *     cần ≥ 1/3 (câu đúng diễn đạt khác alias, F-01 30/11/2026).
 *   Liệt kê rời rạc "Parent. Re render. One way." không trúng ý nào.
 *   H1 (25/11/2026): alias / từ khoá ĐÃ CÓ trong câu hỏi không được tính (chỉ tính thuật ngữ người trả lời tự thêm);
 *   tên khái niệm của câu hỏi chỉ làm ngữ cảnh cho alias, tự nó không làm trúng ý.
 * Phát biểu SAI (F-01, 30/11/2026): mỗi ý chính có `misconceptions` ("state do + cha"); mệnh đề trúng → ý đó 'WRONG'
 *   (không tính, kể cả khi chỗ khác nói đúng), coverage ≤ 0,45 (vùng xám → hỏi nối tiếp). Có từ phủ định chen giữa /
 *   ngay trước ("không được sửa props", "thay vì thêm sleep") thì không tính. So khớp trên chữ GIỮ con số.
 * Câu dưới 12 từ khác nhau: coverage ≤ 0,55 (không STRONG, rơi vào vùng xám để hỏi tiếp) (F-01).
 * GIỚI HẠN đã biết: chỉ bắt được phát biểu sai ĐÃ SOẠN sẵn (45 câu C2); câu sai kiểu khác vẫn có thể trúng ý.
 *   Vì vậy điểm sơ bộ C1 vẫn giữ trần 6/10 (provisional-evaluation.ts); điểm chính thức do AI chấm.
 * Độ cụ thể: độ dài (đếm số từ KHÁC NHAU, nói lặp không được thêm) + số lần nhắc công nghệ; có số liệu / ngôi thứ
 *   nhất chỉ được cộng ở câu về bản thân (OPENING, CV_DEEP_DIVE, DISCOVERY, câu không có ý chính).
 * Câu kỹ thuật (không phải câu về bản thân) có ý chính mà không trúng ý nào → coverage ≤ 0,15 (WEAK): nói dài,
 *   chung chung không qua được.
 * Câu kiểu "không biết" (< 25 từ) bị chặn coverage ≤ 0,1. Kết quả chỉ để điều phối, KHÔNG phải điểm chính thức.
 * keyPointReport (Phase 4): cùng hàm so khớp, trả từng ý chính đã nêu / còn thiếu cho trang kết quả (sau khi chấm xong).
 */
import { normalize } from '../taxonomy/SkillNormalizer';
import { AnswerQuality } from './interviewer-lines';

// Danh gia CUC BO mot cau tra loi (0 token) de quyet dinh hoi noi tiep / chuyen chu de / doi do kho.
// Day KHONG phai diem chinh thuc: AI van cham chi tiet mot lan cuoi buoi.

export interface AssessKeyPoint {
  label: { en: string; vi: string };
  weight: number;
  aliases: string[];
  // F-01 (30/11/2026): phat bieu SAI hay gap cua y chinh nay. Moi muc la cac cum noi bang " + ", cac cum phai
  //   xuat hien THEO THU TU trong cung mot menh de, cach nhau <= MISCONCEPTION_MAX_GAP tu ("state do + cha").
  misconceptions?: string[];
}

export interface AssessInput {
  answer: string | null | undefined;
  skipped?: boolean;
  expectedKeyPoints: AssessKeyPoint[];
  // So lan ung vien nhac toi ky nang/cong nghe (tu DemonstratedSkillDetector).
  techMentions?: number;
  // H1: noi dung cau hoi (en, vi) -> tu da co trong cau hoi khong tinh la trung y chinh.
  questionText?: Array<string | null | undefined>;
  // H1: giai doan / loai cau hoi -> chi cau ve ban than moi duoc cong diem so lieu, ngoi thu nhat.
  phase?: string | null;
  questionType?: string | null;
}

export interface AnswerAssessment {
  coverage: number;
  quality: AnswerQuality;
  // Nhan (en) cac y chinh chua duoc nhac toi — dung cho AI probe.
  missingKeyPoints: string[];
  // F-01 (30/11/2026): nhan (en) cac y chinh co dau hieu NOI SAI (trung misconception). Cung nam trong missingKeyPoints.
  misconceptionKeyPoints: string[];
  empty: boolean;
  dontKnow: boolean;
  wordCount: number;
}

// Vung xam: tra loi co y nhung chua du -> dang de hoi noi tiep.
export const GREY_ZONE_LOW = 0.2;
export const GREY_ZONE_HIGH = 0.6;
export const STRONG_THRESHOLD = 0.65;
// H1: cau ky thuat co y chinh nhung khong trung y nao -> tran coverage (duoi GREY_ZONE_LOW => WEAK).
export const NO_KEY_POINT_CAP = 0.15;
// F-01: cau tra loi duoi 12 tu khac nhau khong du de goi la "manh" -> tran 0,55 (trong vung xam => hoi noi tiep).
export const MIN_STRONG_DISTINCT_WORDS = 12;
export const SHORT_ANSWER_CAP = 0.55;
// F-01 (30/11/2026): cau co phat bieu sai ve mot y chinh -> tran 0,45 (vung xam => hoi noi tiep, khong STRONG,
//   khong nang do kho). Khong ha xuong WEAK vi phan con lai cua cau co the dung.
export const MISCONCEPTION_CAP = 0.45;
// So tu toi da xen giua hai cum lien tiep cua mot misconception.
export const MISCONCEPTION_MAX_GAP = 5;
// F-01 (30/11/2026): menh de nam trong mot PHAT BIEU that thi chi can >= 1/3 tu khoa cua nhan (van >= 2 tu)
//   de tinh la trung y (cau dung dien dat khac alias). Menh de khong phai phat bieu van can >= 50%.
const LABEL_RATIO_IN_STATEMENT = 1 / 3;
const LABEL_RATIO = 0.5;
// Tu phu dinh: dung ngay truoc / xen giua cac cum cua misconception thi KHONG tinh ("khong duoc sua props",
//   "tranh chieu rong co dinh", "che mat khau truoc khi ghi vao log", "thay vi them thread.sleep").
const NEGATIONS = new Set([
  'khong', 'chang', 'chua', 'tranh', 'che', 'not', 'never', 'cannot', 'cant', 'dont', 'doesnt', 'shouldnt', 'mustnt',
  'no', 'isnt', 'arent', 'avoid', 'mask', 'redact',
]);
const NEGATION_PHRASES = ['thay vi', 'thay cho', 'instead of', 'rather than'];
// F-01 phan 3 (08/12/2026): "dung" / "cho" CO DAU la phu dinh, nhung bo dau thi trung "dung" / "cho"
//   ("đừng" vs "dùng") nen phai doi thanh "khong" TRUOC khi bo dau (literalWords).
const DIACRITIC_NEGATIONS = /(^|[^\p{L}])(đừng|chớ)(?![\p{L}])/gu;
// F-01 phan 3: KHUNG PHAN BAC trong cung mot CAU. Ung vien nhac lai cach sai de bac bo thi khong tinh la noi sai.
//   (1) Tu GOI TEN cai sai ("anti pattern la shared database", "tang sleep la cach sai", "cam bay: ..."): du mot
//       minh, tru khi chinh no bi phu dinh ("khong phai sai lam").
//   (2) Gan cho NGUOI KHAC ("nhieu nguoi nghi ...") chi tinh khi cau co them tu phan bac ("nhung", "thuc ra").
//       "Nhieu nguoi nghi X va dung la vay" van la noi sai.
const WRONG_LABELS = [
  'anti pattern', 'antipattern', 'sai lam', 'cach sai', 'la sai', 'hieu lam', 'hieu sai', 'lam tuong', 'nham tuong',
  'ngo nhan', 'cam bay', 'mistake', 'misconception', 'myth', 'pitfall', 'wrong',
];
const OTHERS_FRAMES = ['nhieu nguoi', 'nguoi ta', 'co nguoi', 'many people', 'some people', 'people often', 'people think'];
const REBUTTALS = ['nhung', 'thuc ra', 'that ra', 'but', 'actually', 'however'];
// H1: cau hoi ve ban than: so lieu + "toi/minh/I/we" la dau hieu cau tra loi cu the. O cau ly thuyet thi khong.
const PERSONAL_PHASES = new Set(['OPENING', 'CV_DEEP_DIVE']);

const DONT_KNOW_PATTERNS = [
  'khong biet',
  'chua biet',
  'khong ro',
  'chua ro',
  'khong nho',
  'chua tung',
  'chua lam',
  'chua co kinh nghiem',
  'khong co kinh nghiem',
  'bo qua',
  'i don t know',
  'i dont know',
  'dont know',
  'don t know',
  'no idea',
  'not sure',
  'never used',
  'no experience',
  'skip',
];

// Tu chung khong mang y nghia ky thuat khi doi chieu nhan y chinh.
const STOPWORDS = new Set([
  'about', 'with', 'that', 'this', 'from', 'into', 'when', 'what', 'which', 'their', 'there', 'have', 'your', 'least',
  'correctly', 'correct', 'precise', 'concrete', 'realistic', 'example', 'gives', 'explains', 'mentions', 'clear',
  'approaches', 'contrasts', 'definition', 'trong', 'nhung', 'duoc', 'nhu', 'cach', 'mot', 'cua', 'cac', 'voi', 'cho',
  'khi', 'dung', 'chinh', 'xac', 'cu', 'the', 'neu', 'giai', 'thich', 'dinh', 'nghia', 'hai', 'it', 'nhat',
]);

const FIRST_PERSON = /\b(toi|minh|em|chung toi|team minh|i|my|we|our)\b/;
const HAS_NUMBER = /\d/;

// normalize() giu dau "." (de giu "node.js"), nen dau cham CUOI TU ("btree.") lam alias ngan khong khop nguyen tu.
// Bo dau cham dung cuoi tu / cuoi cau truoc khi so khop.
function normalizeText(text: string): string {
  return normalize(text).replace(/\.+(?=\s|$)/g, '').replace(/\s+/g, ' ').trim();
}

function tokens(text: string): string[] {
  return normalizeText(text)
    .split(' ')
    .filter((t) => t.length >= 4 && !STOPWORDS.has(t));
}

function containsPhrase(haystack: string, phrase: string): boolean {
  const p = normalizeText(phrase);
  if (p.length < 3) return false;
  return ` ${haystack} `.includes(` ${p} `) || (p.length >= 6 && haystack.includes(p));
}

// Ngu canh cau hoi da chuan hoa: alias / tu khoa co san trong cau hoi bi loai khi so khop (H1).
interface QuestionContext {
  text: string;
  tokens: Set<string>;
  // F-01: ten khai niem cua cau hoi (tu >= 4 ky tu, khong phai tu chung): chi dung lam ngu canh cho alias.
  topicTokens: Set<string>;
}

// F-01 (26/11/2026): so khop theo TUNG MENH DE. Cau tach boi . ! ? xuong dong; menh de tach tiep boi dau "," ";"
//   (dau cham phay noi cac ve cua CUNG mot cau). Dau "." giua tu ("node.js") giu nguyen.
interface Clause {
  text: string;
  // F-01 (30/11/2026): cac tu cua menh de GIU CON SO (normalize() bo so dung rieng nhu "401", "5000" de
  //   "React 18" khop "React"); chi dung de so khop misconception ("401 + khong co quyen").
  literal: string[];
  tokens: Set<string>;
  // Cau chua menh de nay la mot "phat bieu": co >= MIN_STATEMENT_WORDS tu KHONG thuoc alias nao va khong co trong
  //   cau hoi. Cau that co liet ke ("chi phi van hanh: network failures, eventual consistency") van la phat bieu;
  //   danh sach chi toan alias ("Parent, re render, one way") thi khong, du dai bao nhieu.
  inStatement: boolean;
  // Menh de chi gom tu cua alias / cau hoi ("pham vi khoi"): khong dung duong "tu khoa cua nhan".
  aliasOnly: boolean;
  // F-01 phan 3: ca CAU chua menh de nay la loi phan bac cach sai (xem WRONG_LABELS / OTHERS_FRAMES) ->
  //   misconception trong cau nay khong tinh.
  rebuttal: boolean;
}

// F-01 phan 3: cum co trong day tu, va (neu can) 2 tu dung ngay truoc no khong phai tu phu dinh.
function hasPhrase(words: string[], phrase: string, notNegated: boolean): boolean {
  const part = phrase.split(' ');
  for (let at = 0; at + part.length <= words.length; at++) {
    if (!part.every((w, i) => words[at + i] === w)) continue;
    if (!notNegated || !words.slice(Math.max(0, at - 2), at).some((w) => NEGATIONS.has(w))) return true;
  }
  return false;
}

function isRebuttal(sentenceWords: string[]): boolean {
  if (WRONG_LABELS.some((label) => hasPhrase(sentenceWords, label, true))) return true;
  return OTHERS_FRAMES.some((frame) => hasPhrase(sentenceWords, frame, false)) && REBUTTALS.some((r) => hasPhrase(sentenceWords, r, false));
}

const MIN_STATEMENT_WORDS = 5;

// Chuan hoa GIU CON SO cho misconception: bo dau, chu thuong, bo ky tu dac biet (giu "." trong tu nhu "cy.wait",
//   "+" va "#"), bo dau cham cuoi tu.
export function literalWords(text: string): string[] {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(DIACRITIC_NEGATIONS, '$1khong')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9+#.\s]/g, ' ')
    .replace(/\.+(?=\s|$)/g, '')
    .split(/\s+/)
    .filter(Boolean);
}

function clausesOf(raw: string, aliasVocabulary: Set<string>, question: QuestionContext): Clause[] {
  const clauses: Clause[] = [];
  const borrowed = (w: string) => aliasVocabulary.has(w) || question.tokens.has(w);
  for (const sentence of raw.split(/[!?\n]+|\.+(?=\s|$)/)) {
    const pairs = sentence
      .split(/[,;]/)
      .map((rawPart) => [normalizeText(rawPart), rawPart] as const)
      .filter(([text]) => Boolean(text));
    const parts = pairs.map(([text]) => text);
    if (parts.length === 0) continue;
    const ownWords = parts.flatMap((p) => p.split(' ')).filter((w) => !borrowed(w)).length;
    // Cau LIET KE tu khoa: >= 2 ve chi gom tu cua alias / cau hoi va chiem >= mot nua so ve
    //   ("Theo em co nhieu yeu to nhu doc du lieu, read, tao moi, create, idempotent"). Cau dan dai den dau
    //   cung khong bien danh sach thanh phat bieu. Cau that chi liet ke vai muc thi van la phat bieu.
    const aliasOnly = parts.filter((p) => p.split(' ').every(borrowed)).length;
    const keywordList = aliasOnly >= 2 && aliasOnly * 2 >= parts.length;
    const inStatement = !keywordList && ownWords >= MIN_STATEMENT_WORDS;
    const rebuttal = isRebuttal(literalWords(sentence));
    for (const [text, rawPart] of pairs) {
      const words = text.split(' ');
      clauses.push({ text, literal: literalWords(rawPart), tokens: new Set(words), inStatement, aliasOnly: words.every(borrowed), rebuttal });
    }
  }
  return clauses;
}

function aliasVocabularyOf(kps: AssessKeyPoint[]): Set<string> {
  return new Set(kps.flatMap((kp) => kp.aliases.flatMap((alias) => normalizeText(alias).split(' '))));
}

// F-01: mot y chinh chi "trung" khi trong CUNG MOT MENH DE co >= 2 dau hieu:
//   (a) >= 1 alias dung duoc + them 1 dau hieu nua: alias khac, tu khoa cua nhan, hoac ten khai niem cua cau hoi
//       (vd "props"). Ten khai niem cua cau hoi chi la ngu canh, tu no KHONG bao gio lam trung y (giu H1).
//   (b) hoac >= 2 tu khoa cua nhan (en hoac vi) va >= 50% so tu khoa cua nhan do.
// Liet ke tu khoa roi rac ("Parent. Re render. One way.") khong con trung: moi menh de chi co 1 dau hieu.
// Tu da nam trong alias vua khop khong duoc dem them lan nua.
//   (c) F-01 (30/11/2026): menh de thuoc mot phat bieu that chi can >= 2 tu khoa nhan va >= 1/3 so tu do
//       (cau dung dien dat khac alias: "Data flows down" cho nhan "Data flows one way...").
// Truoc het kiem misconception: menh de nao chua phat bieu sai cua y nay -> 'WRONG' (thang ca 'HIT').
type KeyPointVerdict = 'HIT' | 'MISS' | 'WRONG';

function sequenceAt(words: string[], part: string[], at: number): boolean {
  if (at < 0 || at + part.length > words.length) return false;
  return part.every((w, i) => words[at + i] === w);
}

// Misconception "a + b + c": cac cum xuat hien theo thu tu, moi khoang xen <= MISCONCEPTION_MAX_GAP tu, va
//   khong co tu phu dinh trong cac khoang xen hay trong 2 tu dung ngay truoc cum dau (tu phu dinh nam TRONG
//   cum thi van tinh: "khong can huy" la mot phat bieu sai).
function misconceptionIn(words: string[], misconception: string): boolean {
  const parts = misconception.split('+').map(literalWords);
  // Cum rong (viet sai du lieu) -> bo qua ca muc, khong de mot cum con lai tu khop rong.
  if (parts.length === 0 || parts.some((p) => p.length === 0)) return false;
  for (let start = 0; start < words.length; start++) {
    if (!sequenceAt(words, parts[0], start)) continue;
    const between: string[] = words.slice(Math.max(0, start - 2), start);
    let end = start + parts[0].length;
    let ok = true;
    for (const part of parts.slice(1)) {
      let found = -1;
      for (let j = end; j <= end + MISCONCEPTION_MAX_GAP; j++) {
        if (sequenceAt(words, part, j)) {
          found = j;
          break;
        }
      }
      if (found < 0) {
        ok = false;
        break;
      }
      between.push(...words.slice(end, found));
      end = found + part.length;
    }
    const joined = ` ${between.join(' ')} `;
    if (ok && !between.some((w) => NEGATIONS.has(w)) && !NEGATION_PHRASES.some((p) => joined.includes(` ${p} `))) {
      return true;
    }
  }
  return false;
}

function keyPointVerdict(clauses: Clause[], kp: AssessKeyPoint, question: QuestionContext): KeyPointVerdict {
  const misconceptions = kp.misconceptions ?? [];
  if (misconceptions.length > 0) {
    for (const clause of clauses) {
      if (clause.rebuttal) continue;
      if (misconceptions.some((m) => misconceptionIn(clause.literal, m))) return 'WRONG';
    }
  }
  return keyPointHit(clauses, kp, question) ? 'HIT' : 'MISS';
}

function keyPointHit(clauses: Clause[], kp: AssessKeyPoint, question: QuestionContext): boolean {
  const usable = kp.aliases.filter((alias) => !question.text || !containsPhrase(question.text, alias));
  const labelWords = [kp.label.en, kp.label.vi].map((label) =>
    [...new Set(tokens(label))].filter((w) => !question.tokens.has(w))
  );
  const allLabelWords = new Set(labelWords.flat());
  for (const clause of clauses) {
    const matched = usable.filter((alias) => containsPhrase(clause.text, alias));
    if (matched.length > 0) {
      const aliasWords = new Set(matched.flatMap((alias) => normalizeText(alias).split(' ')));
      const extra = [...clause.tokens].filter(
        (t) => !aliasWords.has(t) && (allLabelWords.has(t) || question.topicTokens.has(t))
      ).length;
      if (new Set(matched.map(normalizeText)).size + extra >= 2) return true;
      // Alias nam trong mot phat bieu that (khong phai danh sach tu khoa) cung duoc tinh.
      if (clause.inStatement) return true;
    }
    if (clause.aliasOnly) continue;
    for (const words of labelWords) {
      if (words.length < 2) continue;
      const hit = words.filter((w) => clause.tokens.has(w)).length;
      const ratio = clause.inStatement ? LABEL_RATIO_IN_STATEMENT : LABEL_RATIO;
      if (hit >= 2 && hit / words.length >= ratio) return true;
    }
  }
  return false;
}

// Do cu the cua cau tra loi: do dai (so tu khac nhau), cong nghe duoc nhac; voi cau ve ban than them so lieu,
// ngoi thu nhat (vai tro ban than).
function specificityOf(normalized: string, distinctWords: number, techMentions: number, personal: boolean): number {
  const lengthScore = distinctWords < 15 ? 0.1 : distinctWords < 40 ? 0.3 : distinctWords < 100 ? 0.5 : 0.6;
  const personalBonus = personal
    ? (HAS_NUMBER.test(normalized) ? 0.15 : 0) + (FIRST_PERSON.test(normalized) ? 0.15 : 0)
    : 0;
  return Math.min(1, lengthScore + personalBonus + 0.1 * Math.min(2, techMentions));
}

function questionContextOf(texts: AssessInput['questionText']): QuestionContext {
  const text = normalizeText((texts ?? []).filter(Boolean).join(' . '));
  return { text, tokens: new Set(text ? text.split(' ') : []), topicTokens: new Set(text ? tokens(text) : []) };
}

const round2 = (value: number) => Math.round(value * 100) / 100;

// Phase 4: tung y chinh da neu / con thieu (cung quy tac so khop voi assessAnswer) cho trang ket qua.
export interface KeyPointReportItem {
  label: { en: string; vi: string };
  covered: boolean;
  // F-01 (30/11/2026): co dau hieu noi sai ve y nay (covered luon = false khi misconception = true).
  misconception: boolean;
}

export function keyPointReport(input: Pick<AssessInput, 'answer' | 'skipped' | 'expectedKeyPoints' | 'questionText'>): KeyPointReportItem[] {
  const kps = input.expectedKeyPoints.filter((kp) => kp.weight > 0);
  const raw = input.skipped ? '' : (input.answer ?? '').trim();
  if (!normalizeText(raw)) return kps.map((kp) => ({ label: kp.label, covered: false, misconception: false }));
  const question = questionContextOf(input.questionText);
  const clauses = clausesOf(raw, aliasVocabularyOf(kps), question);
  return kps.map((kp) => {
    const verdict = keyPointVerdict(clauses, kp, question);
    return { label: kp.label, covered: verdict === 'HIT', misconception: verdict === 'WRONG' };
  });
}

export function assessAnswer(input: AssessInput): AnswerAssessment {
  const raw = (input.answer ?? '').trim();
  const normalized = normalizeText(raw);
  const wordCount = normalized ? normalized.split(' ').length : 0;
  const empty = input.skipped === true || wordCount === 0;
  if (empty) {
    return {
      coverage: 0,
      quality: 'SKIPPED',
      missingKeyPoints: input.expectedKeyPoints.map((kp) => kp.label.en),
      misconceptionKeyPoints: [],
      empty: true,
      dontKnow: false,
      wordCount,
    };
  }

  const dontKnow = wordCount < 25 && DONT_KNOW_PATTERNS.some((p) => ` ${normalized} `.includes(` ${p} `));
  const answerTokens = new Set(normalized.split(' '));
  const question = questionContextOf(input.questionText);
  const kps = input.expectedKeyPoints.filter((kp) => kp.weight > 0);
  const clauses = clausesOf(raw, aliasVocabularyOf(kps), question);
  const totalWeight = kps.reduce((sum, kp) => sum + kp.weight, 0);
  const missing: string[] = [];
  const wrong: string[] = [];
  let covered = 0;
  for (const kp of kps) {
    const verdict = keyPointVerdict(clauses, kp, question);
    if (verdict === 'HIT') covered += kp.weight;
    else missing.push(kp.label.en);
    if (verdict === 'WRONG') wrong.push(kp.label.en);
  }
  const personal =
    kps.length === 0 || PERSONAL_PHASES.has(input.phase ?? '') || input.questionType === 'DISCOVERY';
  const specificity = specificityOf(normalized, answerTokens.size, input.techMentions ?? 0, personal);
  const kpCoverage = totalWeight > 0 ? covered / totalWeight : null;
  let coverage = kpCoverage === null ? specificity : 0.6 * kpCoverage + 0.4 * specificity;
  if (kpCoverage === 0 && !personal) coverage = Math.min(coverage, NO_KEY_POINT_CAP);
  // F-01: cau qua ngan (< MIN_STRONG_DISTINCT_WORDS tu khac nhau) khong duoc STRONG, ha ve vung xam de hoi tiep.
  if (answerTokens.size < MIN_STRONG_DISTINCT_WORDS) coverage = Math.min(coverage, SHORT_ANSWER_CAP);
  // F-01 (30/11/2026): co phat bieu sai -> vung xam (hoi noi tiep), khong STRONG.
  if (wrong.length > 0) coverage = Math.min(coverage, MISCONCEPTION_CAP);
  if (dontKnow) coverage = Math.min(coverage, 0.1);
  coverage = round2(Math.max(0, Math.min(1, coverage)));

  const quality: AnswerQuality =
    dontKnow || coverage < GREY_ZONE_LOW ? 'WEAK' : coverage >= STRONG_THRESHOLD ? 'STRONG' : 'OK';
  return { coverage, quality, missingKeyPoints: missing, misconceptionKeyPoints: wrong, empty: false, dontKnow, wordCount };
}
