// Tác dụng: "Phát biểu SAI hay gặp" cho từng ý chính của 45 câu ngân hàng C2 (F-01, 30/11/2026). Gộp vào
//   CURATED_QUESTIONS (question-bank-curated.data.ts) lúc export; AnswerAssessor dùng để nhận ra câu đủ từ khoá nhưng nói sai.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md mục 3.4)
 * ← Được dùng bởi: question-bank-curated.data.ts (gộp vào keyPoints[i].misconceptions).
 * → Đi tới: QuestionBankItem.expectedKeyPoints[].misconceptions → InterviewQuestion (bản sao lúc tạo phiên)
 *   → conversation/AnswerAssessor (keyPointVerdict → 'WRONG').
 * Cú pháp mỗi mục: các cụm KHÔNG DẤU nối bằng " + ". Các cụm phải xuất hiện THEO THỨ TỰ trong CÙNG một mệnh đề
 *   (câu tách bởi . ! ? xuống dòng, mệnh đề tách bởi , ;), cách nhau tối đa 5 từ. Có từ phủ định (khong, chua,
 *   not, never…) chen giữa các cụm hoặc ngay trước cụm đầu thì KHÔNG tính ("không được sửa props" là câu đúng).
 *   F-01 phần 3 (08/12/2026): "đừng / chớ" có dấu cũng là phủ định; cả câu đang phản bác ("anti-pattern là…",
 *   "… là cách sai", "nhiều người nghĩ … nhưng thực ra …") thì bỏ qua. Vẫn tránh cụm một từ quá rộng (vd "ky luat").
 * Quy tắc soạn: chỉ ghi phát biểu SAI rõ ràng, độ chính xác cao; thà bỏ sót còn hơn bắt nhầm câu đúng. Test
 *   tests/interview/answer-assessor-misconception.unit.test.ts bắt buộc: không đáp án mẫu (vi/en) nào trúng.
 * Trạng thái: CHỜ CHỦ DỰ ÁN DUYỆT (cùng đợt duyệt nội dung C2).
 */

// Khoá: mã câu → chỉ số ý chính (0, 1, 2) → danh sách misconception.
export const CURATED_MISCONCEPTIONS: Record<string, Record<number, string[]>> = {
  // ─────────── FRONTEND · FRESHER ───────────
  'QC-FE-FRESHER-01': {
    0: ['state do + cha', 'con + sua truc tiep + props', 'props + co the sua', 'props are mutable', 'child can + modify + props'],
    1: ['doi state + khong render', 'setstate + cap nhat ngay lap tuc', 'state + does not re render'],
    2: ['tu con len cha', 'du lieu + hai chieu', 'from child to parent', 'two way'],
  },
  'QC-FE-FRESHER-02': {
    0: ['useeffect + truoc khi render', 'useeffect + before + render'],
    1: ['mang rong + moi lan render', 'khong co mang + mot lan', 'empty array + every render', 'no array + once'],
    2: ['cleanup + chi chay + mot lan', 'cleanup + truoc khi mount'],
  },
  'QC-FE-FRESHER-03': {
    1: ['index + luon an toan', 'index is always safe', 'dung index + tot nhat'],
    2: ['math.random', 'math random', 'key ngau nhien', 'random key'],
  },
  'QC-FE-FRESHER-04': {
    0: ['controlled + dom giu gia tri', 'controlled + doc qua ref', 'controlled + read via + ref'],
    2: ['uncontrolled + gia tri + trong state', 'uncontrolled + value + from state'],
  },
  'QC-FE-FRESHER-05': {
    0: ['var + pham vi khoi', 'var + block scope', 'var is block scoped', 'let + pham vi ham'],
    2: ['const + object + khong sua duoc', 'object + khai bao + const + khong sua duoc', 'const + immutable', 'const object + cannot be changed'],
  },

  // ─────────── FRONTEND · JUNIOR ───────────
  'QC-FE-JUNIOR-01': {
    0: ['khong can do', 'no need to measure'],
    2: ['boc tat ca', 'boc moi thu', 'wrap everything', 'tat ca + component + memo'],
  },
  'QC-FE-JUNIOR-02': {
    1: ['context + khong render', 'context + doesn t re render', 'context + no re render'],
    2: ['luon dung redux', 'moi state + redux', 'always use redux', 'everything in redux'],
  },
  'QC-FE-JUNIOR-03': {
    1: ['khong can huy', 'khong can abort', 'no need to cancel', 'phan hoi + luon ve dung thu tu', 'responses + always + in order'],
  },
  'QC-FE-JUNIOR-04': {
    0: ['javascript chay da luong', 'javascript + la + da luong', 'javascript is multi threaded'],
    2: ['settimeout + chay ngay', 'settimeout + chay truoc + promise', 'settimeout + runs before + promise', 'settimeout + runs immediately'],
  },
  'QC-FE-JUNIOR-05': {
    0: ['dung + chieu rong co dinh', 'fixed width'],
    1: ['div + thay button + cung duoc', 'aria + moi the', 'aria + every element', 'div + instead of + button + fine'],
  },

  // ─────────── FRONTEND · SENIOR ───────────
  'QC-FE-SENIOR-01': {
    0: ['luon dung micro frontend', 'always use micro frontends'],
    2: ['khong can review', 'khong can ci', 'no need for code review'],
  },
  'QC-FE-SENIOR-02': {
    0: ['chi can + lighthouse + la du', 'chi nhin + lighthouse', 'only + lighthouse score'],
    2: ['lazy load + anh dau trang', 'lazy load + hero image', 'lazy + anh lcp'],
  },
  'QC-FE-SENIOR-03': {
    0: ['csr + seo tot', 'csr + tot cho seo', 'csr + better for seo'],
    1: ['ssr + khong ton', 'ssr + no server cost'],
    2: ['ssg + du lieu thay doi lien tuc', 'ssg + real time data', 'ssg + realtime'],
  },
  'QC-FE-SENIOR-04': {
    0: ['react + chong xss hoan toan', 'react + khong bao gio bi xss', 'react prevents all xss'],
    1: ['localstorage + la an toan', 'localstorage + an toan hon', 'localstorage + an toan nhat', 'localstorage is safe', 'httponly + js doc duoc'],
  },
  'QC-FE-SENIOR-05': {
    1: ['nang cap + mot lan toan bo', 'mot pr lon', 'big bang', 'one big pr'],
    2: ['khong can rollback', 'no need to roll back'],
  },

  // ─────────── BACKEND · FRESHER ───────────
  'QC-BE-FRESHER-01': {
    0: ['get + dung de + xoa', 'get + thay doi du lieu', 'get + modifies'],
    1: ['put + mot phan', 'patch + thay toan bo', 'put + partial', 'patch + replaces + whole'],
    2: ['post + la idempotent', 'post + is idempotent'],
  },
  'QC-BE-FRESHER-02': {
    1: ['401 + khong co quyen', '403 + chua dang nhap', '403 + chua xac thuc', '401 + forbidden', '403 + not authenticated'],
    2: ['5xx + loi phia client', '500 + loi client', 'tra + stack trace + client', 'return + stack trace + client'],
  },
  'QC-BE-FRESHER-03': {
    0: ['node chay da luong', 'node.js chay da luong', 'node + la + da luong', 'node.js + la + da luong', 'moi request + thread rieng', 'thread rieng + moi request', 'each request + own thread'],
    1: ['vong lap nang + khong sao', 'readfilesync + khong anh huong', 'heavy loop + fine'],
  },
  'QC-BE-FRESHER-04': {
    0: ['khoa chinh + co the null', 'khoa chinh + trung', 'primary key + can be null'],
    2: ['index + moi cot', 'index + ghi nhanh hon', 'index every column', 'index + faster writes'],
  },
  'QC-BE-FRESHER-05': {
    1: ['chi can escape', 'orm + khong bao gio bi', 'orm + an toan tuyet doi', 'orm is always safe'],
    2: ['chi can validate', 'validate + frontend + la du'],
  },

  // ─────────── BACKEND · JUNIOR ───────────
  'QC-BE-JUNIOR-01': {
    1: ['khoa lac quan + khoa dong', 'optimistic + khoa dong', 'optimistic + locks the row'],
    2: ['khoa bi quan + khong can transaction', 'pessimistic + without + transaction', 'for update + ngoai transaction'],
  },
  'QC-BE-JUNIOR-02': {
    0: ['atomicity + mot phan', 'atomic + luu mot phan', 'atomicity + partial'],
    2: ['da commit + van + mat', 'da commit + co the mat', 'committed + can be lost', 'durability + ram'],
  },
  'QC-BE-JUNIOR-03': {
    0: ['khong can explain', 'no need + explain'],
    1: ['index + tat ca + cot', 'index + moi cot', 'index + every column'],
  },
  'QC-BE-JUNIOR-04': {
    1: ['access token + song that lau', 'access token + nen song lau', 'access token + never expire', 'jwt + thu hoi de'],
    2: ['payload + duoc ma hoa', 'payload + da + ma hoa', 'jwt + duoc ma hoa', 'payload is encrypted', 'jwt is encrypted'],
  },
  'QC-BE-JUNIOR-05': {
    1: ['tra + stack trace + client', 'return + stack trace + client', 'stack trace + cho nguoi dung'],
    2: ['mat khau + vao log', 'log + passwords'],
  },

  // ─────────── BACKEND · SENIOR ───────────
  'QC-BE-SENIOR-01': {
    0: ['gui email ngay + trong transaction', 'gui email + truoc + commit', 'send the email + inside the transaction'],
    2: ['queue + dam bao + exactly once', 'guarantees + exactly once', 'consumer + khong can idempotent', 'consumer + does not need + idempotent'],
  },
  'QC-BE-SENIOR-02': {
    1: ['khong can xoa cache', 'no need to invalidate'],
    2: ['du lieu cache + luon moi', 'cache + always fresh'],
  },
  'QC-BE-SENIOR-03': {
    0: ['trung binh + la du', 'average latency + enough'],
    2: ['chi can tang timeout', 'tang timeout + het loi', 'just increase the timeout'],
  },
  'QC-BE-SENIOR-04': {
    0: ['microservices + luon tot hon', 'microservices + always better'],
    1: ['viet lai + mot lan', 'rewrite everything + at once', 'big bang'],
    2: ['dung chung + database', 'chung mot database', 'shared database', 'share + database'],
  },
  'QC-BE-SENIOR-05': {
    0: ['alter + truc tiep + nhanh', 'alter + truc tiep + khong sao', 'alter + khong khoa', 'alter + does not lock'],
    2: ['xoa cot cu + ngay', 'drop + old column + immediately'],
  },

  // ─────────── QA · FRESHER ───────────
  'QC-QA-FRESHER-01': {
    0: ['severity + khan cap', 'severity + urgency', 'severity + how urgent'],
    1: ['priority + muc anh huong', 'priority + technical impact'],
    2: ['severity cao + priority + luon cao', 'severity va priority + luon giong nhau', 'severity and priority + always + same'],
  },
  'QC-QA-FRESHER-02': {
    0: ['chi can test + 8 va 20', 'only test + 8 and 20', '21 ky tu + hop le', '7 ky tu + hop le'],
    1: ['khong can test + de trong'],
  },
  'QC-QA-FRESHER-03': {
    0: ['chi can tieu de', 'chi can + tieu de + la du', 'khong can + buoc tai hien', 'only + title'],
    1: ['khong can ghi moi truong', 'khong can + moi truong'],
  },
  'QC-QA-FRESHER-04': {
    0: ['smoke + toan bo chi tiet', 'smoke + full + detailed', 'smoke + moi chuc nang'],
    2: ['retest va regression + giong nhau', 'retesting and regression + same'],
  },
  'QC-QA-FRESHER-05': {
    0: ['hop den + doc code', 'hop den + xem code', 'black box + reads the code'],
    1: ['hop trang + khong xem code', 'white box + without + code'],
  },

  // ─────────── QA · JUNIOR ───────────
  'QC-QA-JUNIOR-01': {
    0: ['them + thread.sleep', 'them + thread sleep', 'tang + sleep', 'add more sleep', 'increase + sleep'],
    1: ['xpath tuyet doi', 'absolute xpath'],
  },
  'QC-QA-JUNIOR-02': {
    0: ['chi can kiem tra status', 'only check the status'],
    1: ['chi test + truong hop dung', 'only + happy path'],
  },
  'QC-QA-JUNIOR-03': {
    0: ['moi test case + mot class', 'locator + ngay trong + test', 'locators + inside each test'],
    2: ['phai sua + moi test', 'update every test'],
  },
  'QC-QA-JUNIOR-04': {
    1: ['them cy.wait', 'cy.wait + 5000', 'cy.wait + 10000'],
    2: ['mock het + khong can', 'khong can test + backend that', 'never test + real backend'],
  },
  'QC-QA-JUNIOR-05': {
    1: ['tu dong hoa het', 'ke ca exploratory', 'automate everything'],
  },

  // ─────────── QA · SENIOR ───────────
  'QC-QA-SENIOR-01': {
    0: ['chi can test + thanh toan thanh cong', 'only + happy path'],
    1: ['the that + production', 'khong can sandbox', 'real card + production'],
  },
  'QC-QA-SENIOR-02': {
    0: ['retry + den khi pass', 'rerun + until + pass'],
    1: ['cu + chay tuan tu', 'nen chay tuan tu', 'run + sequentially + to be safe'],
  },
  'QC-QA-SENIOR-03': {
    0: ['trung binh + la du', 'average + is enough'],
    1: ['laptop ca nhan', 'vai dong du lieu', 'personal laptop'],
  },
  'QC-QA-SENIOR-04': {
    0: ['khong thong bao + khach hang', 'hide + from + customers'],
    // F-01 phan 3 (08/12/2026): bo 'ky luat' dung mot minh (bat nham "chu dung tim nguoi ... de ky luat").
    1: ['ai gay loi + ky luat', 'tim nguoi + chiu trach nhiem', 'can ky luat', 'phai ky luat', 'nen ky luat', 'ky luat + nguoi', 'who to blame'],
  },
  'QC-QA-SENIOR-05': {
    0: ['coverage 100 + khong con bug', 'coverage + 100 + no bugs'],
    1: ['tester + chi + vao cuoi', 'testing + only at the end'],
  },
};
