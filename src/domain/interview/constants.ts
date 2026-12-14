// Tác dụng: Hằng số `QUESTION_COUNT` (= 5) – nguồn duy nhất cho số câu hỏi của phiên.
// Single source of truth for the fixed question count. AI prompts, output
// schemas, submission validators and the workflow/outbox path all assert this
// number independently; drifting any one of them out of sync breaks a real
// interview session, so every check must import this instead of a literal.
// Ap dung cho phien "bai thi" cu (STANDARD): 5 cau sinh mot lan, nop mot lan.
export const QUESTION_COUNT = 5;

// Phien hoi thoai theo luot (strategy ADAPTIVE): 5 chu de chinh, toi da 3 cau noi tiep,
// toi da 2 lan goi AI de sinh cau noi tiep, them 1 cau ket (CLOSING) khong cham diem.
export const MAIN_QUESTION_COUNT = 5;
export const MAX_FOLLOW_UPS = 3;
export const MAX_AI_PROBES = 2;
// So cau toi da duoc cham diem trong mot phien hoi thoai (cau chinh + cau noi tiep).
export const GRADED_TURNS_MAX = MAIN_QUESTION_COUNT + MAX_FOLLOW_UPS;
// CLARIFY-1 (14/12/2026): ung vien hoi lai / xin lam ro cau hoi. Moi lan hoi lai KHONG tinh la tra loi; gioi han de
// khong bi dung de "moi" goi y bang cach hoi mai, va de giu chi phi AI. Qua gioi han -> cau mau 0 token.
export const MAX_CLARIFICATIONS_PER_QUESTION = 2;
export const MAX_CLARIFICATIONS_PER_SESSION = 6;

// REDIRECT-1 (14/12/2026): cau tra loi lac de -> nguoi phong van keo lai ve cau hoi, moi cau toi da 1 lan (lan sau
// coi la cau tra loi), moi phien toi da 3 lan (keo lai lien tuc gay kho chiu; lan sau de ket qua cham phan anh).
export const MAX_REDIRECTS_PER_QUESTION = 1;
export const MAX_REDIRECTS_PER_SESSION = 3;

// C1 (25/11/2026): cham diem loi (phien FAILED, failedStage EVALUATION) duoc cham lai bang chinh ban nop cu.
// Gioi han so lan bam "Cham lai" trong 24 gio de tranh dot token khi AI dang loi keo dai.
export const MAX_EVALUATION_RETRIES_PER_DAY = 3;

// M2 (25/11/2026): "Ket thuc som" phien hoi thoai chi duoc cham phan da tra loi khi da tra loi it nhat ngan nay
// cau CHINH (bo qua khong tinh). It hon thi chi bo phien duoc: 1 cau khong du de nhan xet ca buoi.
export const MIN_MAIN_ANSWERS_FOR_EARLY_EVALUATION = 2;

// 4.4 (Phase 4): "Luyen chu de nay". Chu de phai co it nhat ngan nay cau trong kho moi tao phien luyen duoc;
// toi da MAX_FOCUS_SKILLS ky nang mot phien; ky nang co diem trung binh < WEAK_TOPIC_SCORE la "chu de yeu".
export const MIN_FOCUS_TOPIC_QUESTIONS = 3;
export const MAX_FOCUS_SKILLS = 3;
export const WEAK_TOPIC_SCORE = 6;
