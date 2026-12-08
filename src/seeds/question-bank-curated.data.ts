// Tác dụng: Dữ liệu ngân hàng câu hỏi BIÊN SOẠN (C2, 25/11/2026): 45 câu = 3 vị trí × 3 cấp độ × 5 câu, mỗi
//   câu có 3 ý chính chuyên môn (alias là thuật ngữ người trả lời đúng hay dùng), 2 câu hỏi nối tiếp, đáp án mẫu.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được dùng bởi: seeds/question-bank-curated.seed.ts (ghi vào QuestionBankItem, PUBLISHED),
 *   scripts/apply-curated-question-bank.ts (áp vào DB đang có mà không xoá sạch).
 * Ý chính (keyPoints) được dùng ở 2 chỗ:
 *   1) conversation/AnswerAssessor (0 token): câu trả lời "trúng" ý chính khi có alias kèm ngữ cảnh trong cùng
 *      mệnh đề (F-01) → quyết định hỏi nối tiếp / đổi độ khó; trúng "phát biểu sai hay gặp" (misconceptions, file
 *      question-bank-misconceptions.data.ts) thì ý đó không tính; 2) prompt chấm điểm: AI chấm theo các ý chính này (rubric).
 * Alias nên có cả cách nói tự nhiên của sinh viên ("vẽ lại", "không được thay"), không chỉ thuật ngữ (F-01, 30/11/2026).
 * Quy tắc viết alias: là THUẬT NGỮ người trả lời phải tự đưa ra (không lặp từ đã có trong câu hỏi), viết được
 *   không dấu hoặc có dấu (normalize bỏ dấu), dài ≥ 3 ký tự sau khi bỏ ký tự đặc biệt.
 * Trạng thái: chủ dự án ĐÃ DUYỆT nội dung chuyên môn 45 câu + bảng gắn ý 90 câu nối tiếp ngày 08/12/2026
 *   (xem docs/nhat-ky-cai-tien-sau-danh-gia.md mục "Duyệt 08/12/2026"). Sửa câu sau ngày này thì phải duyệt lại.
 */

import { CURATED_MISCONCEPTIONS } from './question-bank-misconceptions.data';

export type CuratedRole = 'FRONTEND_DEVELOPER' | 'BACKEND_DEVELOPER' | 'QA_ENGINEER';
export type CuratedLevel = 'FRESHER' | 'JUNIOR' | 'SENIOR';
export type CuratedType = 'THEORY' | 'PRACTICAL' | 'SCENARIO' | 'SYSTEM_DESIGN';

export interface CuratedKeyPoint {
  en: string;
  vi: string;
  weight: number;
  aliases: string[];
  // F-01 (30/11/2026): phat bieu SAI hay gap (gop tu question-bank-misconceptions.data.ts luc export).
  misconceptions?: string[];
}

// F-06 (30/11/2026): moi cau noi tiep ghi ro no nham vao dau. So 1..3 = y chinh (KP-1..KP-3) ma cau nay giup
// ung vien bo sung khi con thieu (GAP); 'DEEPEN' = cau dao sau vuot ra ngoai 3 y chinh, chi hoi khi tra loi STRONG.
export type CuratedFollowUpTarget = 1 | 2 | 3 | 'DEEPEN';

export interface CuratedFollowUp {
  en: string;
  vi: string;
  target: CuratedFollowUpTarget;
}

export interface CuratedQuestion {
  code: string;
  role: CuratedRole;
  level: CuratedLevel;
  // Ma Technology (bang technologies) de loc theo cong nghe; null = khong gan cong nghe cu the.
  tech: string | null;
  // Ma SkillNode de chon cau theo ky nang cua JD.
  skills: string[];
  type: CuratedType;
  difficulty: 1 | 2 | 3 | 4 | 5;
  en: string;
  vi: string;
  keyPoints: CuratedKeyPoint[];
  followUps: [CuratedFollowUp, CuratedFollowUp];
  answer: { en: string; vi: string };
}

// Ngay chu du an duyet noi dung (45 cau + bang gan y cau noi tiep). Seed ghi vao QuestionBankItem.reviewedAt.
export const CURATED_REVIEWED_AT = new Date('2026-12-08T00:00:00+07:00');

const kp = (en: string, vi: string, weight: number, aliases: string[]): CuratedKeyPoint => ({ en, vi, weight, aliases, misconceptions: [] });
const fu = (en: string, vi: string, target: CuratedFollowUpTarget): CuratedFollowUp => ({ en, vi, target });

const RAW_CURATED_QUESTIONS: CuratedQuestion[] = [
  // ───────────────────────────── FRONTEND · FRESHER ─────────────────────────────
  {
    code: 'QC-FE-FRESHER-01', role: 'FRONTEND_DEVELOPER', level: 'FRESHER', tech: 'REACT', skills: ['REACT'],
    type: 'THEORY', difficulty: 1,
    en: 'What is the difference between props and state in React?',
    vi: 'Props và state trong React khác nhau như thế nào?',
    keyPoints: [
      kp('Props come from the parent and are read-only for the child', 'Props do component cha truyền xuống, component con chỉ đọc', 0.35,
        ['read only', 'chi doc', 'component cha', 'parent', 'immutable', 'khong duoc sua', 'khong duoc thay', 'khong duoc doi', 'tham so dau vao', 'passed in']),
      kp('State is owned by the component; updating it triggers a re-render', 'State do chính component quản lý; cập nhật state làm component render lại', 0.4,
        ['re render', 'render lai', 'setstate', 'usestate', 'cap nhat giao dien', 've lai', 'bo nho rieng', 'tu quan ly', 'render again']),
      kp('Data flows one way; shared data is lifted to a common parent', 'Dữ liệu đi một chiều; dữ liệu dùng chung được đưa lên component cha chung', 0.25,
        ['one way', 'mot chieu', 'top down', 'lifting state', 'lift state', 'cha chung']),
    ],
    followUps: [
      fu('What happens if a child component modifies a prop directly?', 'Điều gì xảy ra nếu component con sửa trực tiếp một prop?', 1),
      fu('Where would you keep a value that two sibling components both need?', 'Một giá trị mà hai component anh em đều cần thì bạn đặt ở đâu?', 3),
    ],
    answer: {
      en: 'Props are inputs passed from a parent; the child treats them as read-only. State is data a component owns and changes over time with setState/useState, and each update re-renders it. Data flows down; when siblings need the same data, lift the state to their nearest common parent and pass it down as props.',
      vi: 'Props là dữ liệu đầu vào do component cha truyền xuống, component con chỉ đọc. State là dữ liệu component tự quản lý và thay đổi theo thời gian bằng setState/useState; mỗi lần cập nhật thì component render lại. Dữ liệu đi một chiều từ trên xuống; khi hai component anh em cần cùng dữ liệu thì đưa state lên component cha chung gần nhất rồi truyền xuống bằng props.',
    },
  },
  {
    code: 'QC-FE-FRESHER-02', role: 'FRONTEND_DEVELOPER', level: 'FRESHER', tech: 'REACT', skills: ['REACT', 'REACT_HOOKS'],
    type: 'THEORY', difficulty: 2,
    en: 'What does the useEffect hook do, and what does its dependency array control?',
    vi: 'Hook useEffect dùng để làm gì, và mảng phụ thuộc (dependency array) của nó quyết định điều gì?',
    keyPoints: [
      kp('Runs side effects after render (data fetching, subscriptions, DOM work)', 'Chạy tác vụ phụ sau khi render (gọi API, đăng ký sự kiện, thao tác DOM)', 0.3,
        ['side effect', 'tac vu phu', 'fetch', 'goi api', 'subscription', 'sau khi render', 'after render']),
      kp('Empty array runs once after mount; listed values re-run it when they change; no array runs after every render', 'Mảng rỗng chạy một lần sau khi mount; có giá trị thì chạy lại khi giá trị đổi; không có mảng thì chạy sau mỗi lần render', 0.4,
        ['mount', 'mot lan', 'run once', 'moi lan render', 'every render', 'khi gia tri thay doi']),
      kp('The returned cleanup function runs before the next effect and on unmount', 'Hàm cleanup trả về chạy trước lần effect kế tiếp và khi unmount', 0.3,
        ['cleanup', 'unmount', 'return function', 'huy dang ky', 'clearinterval', 'removeeventlistener', 'don dep']),
    ],
    followUps: [
      fu('What bug appears if you forget to list a value you use inside the effect?', 'Lỗi gì xảy ra nếu bạn quên liệt kê một giá trị được dùng bên trong effect?', 2),
      fu('Give an example where the cleanup function is required.', 'Hãy cho một ví dụ bắt buộc phải có hàm cleanup.', 3),
    ],
    answer: {
      en: 'useEffect runs side effects after React commits a render. With [] it runs once after mount; with [a, b] it re-runs when a or b change; without an array it runs after every render. Missing a dependency causes stale values (stale closure). The function it returns is the cleanup: it runs before the next effect and on unmount, e.g. clearInterval or removeEventListener to avoid leaks.',
      vi: 'useEffect chạy tác vụ phụ sau khi React render xong. Với [] nó chạy một lần sau khi mount; với [a, b] nó chạy lại khi a hoặc b đổi; không có mảng thì chạy sau mỗi lần render. Quên khai báo phụ thuộc sẽ đọc phải giá trị cũ (stale closure). Hàm được trả về là cleanup: chạy trước lần effect kế tiếp và khi unmount, ví dụ clearInterval hay removeEventListener để không rò bộ nhớ.',
    },
  },
  {
    code: 'QC-FE-FRESHER-03', role: 'FRONTEND_DEVELOPER', level: 'FRESHER', tech: 'REACT', skills: ['REACT', 'VIRTUAL_DOM'],
    type: 'THEORY', difficulty: 2,
    en: 'Why does React need a key when rendering a list, and why is using the array index as the key risky?',
    vi: 'Vì sao React cần key khi render danh sách, và vì sao dùng chỉ số (index) của mảng làm key lại rủi ro?',
    keyPoints: [
      kp('Keys let React identify items between renders during reconciliation', 'Key giúp React nhận ra từng phần tử giữa các lần render khi so sánh (reconciliation)', 0.35,
        ['reconciliation', 'diff', 'identity', 'dinh danh', 'nhan dien', 'so sanh', 'cay cu', 'cay moi', 'phan tu nao', 'which item']),
      kp('Index keys break when items are inserted, removed or reordered: state and inputs attach to the wrong item', 'Key là index sẽ sai khi thêm, xoá hoặc đổi thứ tự: state và ô nhập gắn nhầm phần tử', 0.4,
        ['reorder', 'sap xep lai', 'doi thu tu', 'insert', 'chen', 'xoa phan tu', 'gan nham', 'state bi lan']),
      kp('Use a stable unique id from the data', 'Dùng id ổn định, duy nhất lấy từ dữ liệu', 0.25,
        ['unique id', 'duy nhat', 'on dinh', 'stable', 'uuid', 'id tu database', 'id cua ban ghi', 'id tu server', 'khong doi giua', 'id from the data']),
    ],
    followUps: [
      fu('When is using the index as a key acceptable?', 'Khi nào dùng index làm key là chấp nhận được?', 2),
      fu('What would you do if the data has no id field?', 'Nếu dữ liệu không có trường id thì bạn làm gì?', 3),
    ],
    answer: {
      en: 'React compares the new and old element trees; keys tell it which item is which. With index keys, inserting at the top shifts every index, so React reuses the wrong DOM nodes and component state (e.g. a typed value appears in the wrong row). Use a stable unique id; index is only safe for static lists that never reorder.',
      vi: 'React so sánh cây phần tử mới và cũ; key cho biết phần tử nào là phần tử nào. Dùng index làm key thì khi chèn lên đầu, mọi index đều dịch, React dùng lại nhầm DOM và state (ví dụ chữ đang gõ hiện sang dòng khác). Nên dùng id ổn định, duy nhất; index chỉ an toàn với danh sách tĩnh, không bao giờ đổi thứ tự.',
    },
  },
  {
    code: 'QC-FE-FRESHER-04', role: 'FRONTEND_DEVELOPER', level: 'FRESHER', tech: 'REACT', skills: ['REACT', 'REACT_HOOK_FORM'],
    type: 'PRACTICAL', difficulty: 2,
    en: 'How do you handle a text input in a React form? Explain controlled and uncontrolled inputs.',
    vi: 'Bạn xử lý ô nhập chữ trong form React như thế nào? Giải thích input controlled và uncontrolled.',
    keyPoints: [
      kp('Controlled: value comes from state and onChange updates it', 'Controlled: giá trị lấy từ state, onChange cập nhật state', 0.4,
        ['onchange', 'value', 'usestate', 'setstate', 'gan vao state']),
      kp('Controlled inputs make validation and formatting easy (single source of truth)', 'Controlled giúp kiểm tra và định dạng dữ liệu dễ (một nguồn dữ liệu duy nhất)', 0.3,
        ['validation', 'kiem tra du lieu', 'validate', 'source of truth', 'nguon du lieu', 'format']),
      kp('Uncontrolled: the DOM keeps the value, read via ref; form libraries build on this for performance', 'Uncontrolled: DOM giữ giá trị, đọc qua ref; thư viện form dùng cách này để nhanh hơn', 0.3,
        ['useref', 'ref', 'defaultvalue', 'react hook form', 'formik', 'dom giu gia tri']),
    ],
    followUps: [
      fu('Why might a large form with many controlled inputs feel slow?', 'Vì sao một form lớn với nhiều input controlled có thể bị chậm?', 3),
      fu('How would you show an error message under a field?', 'Bạn hiện thông báo lỗi dưới một ô nhập như thế nào?', 2),
    ],
    answer: {
      en: 'A controlled input binds value to state and updates it in onChange, so React state is the single source of truth and validation/formatting is straightforward. An uncontrolled input lets the DOM hold the value (defaultValue + ref) and you read it on submit. Large forms re-render on every keystroke when controlled, so libraries like react-hook-form use uncontrolled inputs with refs.',
      vi: 'Input controlled gắn value vào state và cập nhật trong onChange, nên state của React là nguồn dữ liệu duy nhất, dễ kiểm tra và định dạng. Input uncontrolled để DOM tự giữ giá trị (defaultValue + ref) và chỉ đọc khi submit. Form lớn dùng controlled sẽ render lại mỗi lần gõ phím, vì vậy thư viện như react-hook-form dùng input uncontrolled với ref.',
    },
  },
  {
    code: 'QC-FE-FRESHER-05', role: 'FRONTEND_DEVELOPER', level: 'FRESHER', tech: null, skills: ['JAVASCRIPT'],
    type: 'THEORY', difficulty: 1,
    en: 'What is the difference between let, const and var in JavaScript?',
    vi: 'let, const và var trong JavaScript khác nhau như thế nào?',
    keyPoints: [
      kp('var is function-scoped; let and const are block-scoped', 'var có phạm vi hàm; let và const có phạm vi khối', 0.4,
        ['block scope', 'pham vi khoi', 'function scope', 'pham vi ham', 'trong dau ngoac', 'ngoac nhon', 'gioi han trong ham', 'curly braces']),
      kp('Hoisting: var is initialised as undefined, let/const are in the temporal dead zone', 'Hoisting: var được khởi tạo undefined, let/const nằm trong temporal dead zone', 0.3,
        ['hoisting', 'temporal dead zone', 'tdz', 'undefined', 'referenceerror']),
      kp('const forbids reassignment but objects it points to can still be mutated', 'const cấm gán lại nhưng object nó trỏ tới vẫn sửa được', 0.3,
        ['gan lai', 'reassign', 'mutate', 'thay doi thuoc tinh', 'object.freeze', 'push', 'doi duoc thuoc tinh', 'sua thuoc tinh', 'gan bien', 'gia tri khac']),
    ],
    followUps: [
      fu('What does this print: for (var i = 0; i < 3; i++) setTimeout(() => console.log(i))? And with let?', 'Đoạn for (var i = 0; i < 3; i++) setTimeout(() => console.log(i)) in ra gì? Nếu dùng let thì sao?', 1),
      fu('Which one do you use by default and why?', 'Bạn dùng loại nào mặc định và vì sao?', 3),
    ],
    answer: {
      en: 'var is scoped to the function and hoisted with value undefined; let and const are scoped to the block and accessing them before declaration throws (temporal dead zone). const prevents reassignment, but an object or array declared with const can still be mutated. Use const by default, let when the value changes, avoid var. Classic example: a loop with var and setTimeout prints 3,3,3; with let it prints 0,1,2.',
      vi: 'var có phạm vi trong hàm và được hoisting với giá trị undefined; let và const có phạm vi trong khối, truy cập trước khi khai báo sẽ báo lỗi (temporal dead zone). const cấm gán lại, nhưng object hoặc mảng khai báo bằng const vẫn sửa được nội dung. Mặc định dùng const, dùng let khi giá trị thay đổi, tránh var. Ví dụ kinh điển: vòng lặp var với setTimeout in 3,3,3; dùng let in 0,1,2.',
    },
  },

  // ───────────────────────────── FRONTEND · JUNIOR ─────────────────────────────
  {
    code: 'QC-FE-JUNIOR-01', role: 'FRONTEND_DEVELOPER', level: 'JUNIOR', tech: 'REACT', skills: ['REACT'],
    type: 'PRACTICAL', difficulty: 3,
    en: 'A React screen re-renders too often and feels slow. How do you find the cause and fix it?',
    vi: 'Một màn hình React render lại quá nhiều và bị chậm. Bạn tìm nguyên nhân và sửa như thế nào?',
    keyPoints: [
      kp('Measure first with the React DevTools Profiler', 'Đo trước bằng React DevTools Profiler', 0.3,
        ['profiler', 'devtools', 'why did you render', 'do hieu nang', 'flamegraph']),
      kp('Typical causes: new object/function props every render, parent re-renders, frequently changing context', 'Nguyên nhân hay gặp: prop là object/hàm mới mỗi lần render, cha render lại, context đổi liên tục', 0.35,
        ['inline function', 'ham moi', 'object moi', 'tham chieu', 'reference', 'context', 'cha render']),
      kp('Fixes: React.memo, useMemo/useCallback, move state down or split components', 'Cách sửa: React.memo, useMemo/useCallback, đưa state xuống thấp hoặc tách component', 0.35,
        ['react.memo', 'memo', 'usememo', 'usecallback', 'tach component', 'state xuong', 'colocate']),
    ],
    followUps: [
      fu('Why can wrapping everything in useMemo make things worse?', 'Vì sao bọc mọi thứ trong useMemo có thể làm tệ hơn?', 'DEEPEN'),
      fu('How would you render a list of 10,000 rows smoothly?', 'Bạn render mượt một danh sách 10.000 dòng như thế nào?', 'DEEPEN'),
    ],
    answer: {
      en: 'Measure with the Profiler to see which components render and why. Common causes are props that are new objects/functions on every render, a parent re-rendering everything below it, or a context value that changes often. Fix by memoising the child (React.memo) together with stable props (useMemo/useCallback), keeping state close to where it is used, or splitting the component. Memoisation has a cost, so apply it where the profiler shows a problem; for huge lists use virtualisation.',
      vi: 'Đo bằng Profiler để biết component nào render và vì sao. Nguyên nhân hay gặp: prop là object/hàm mới sau mỗi lần render, component cha render lại kéo theo toàn bộ cây con, hoặc giá trị context đổi liên tục. Cách sửa: memo component con (React.memo) cùng với prop ổn định (useMemo/useCallback), giữ state gần nơi dùng, hoặc tách component. Memo cũng tốn chi phí nên chỉ dùng ở chỗ Profiler chỉ ra; danh sách rất dài thì dùng virtualization.',
    },
  },
  {
    code: 'QC-FE-JUNIOR-02', role: 'FRONTEND_DEVELOPER', level: 'JUNIOR', tech: 'REACT', skills: ['STATE_MANAGEMENT', 'REDUX', 'ZUSTAND'],
    type: 'THEORY', difficulty: 3,
    en: 'When would you lift state up, use React Context, or use a state library such as Redux or Zustand?',
    vi: 'Khi nào bạn đưa state lên component cha, khi nào dùng React Context, khi nào dùng thư viện như Redux hay Zustand?',
    keyPoints: [
      kp('Lift state to the nearest common parent when only a few nearby components share it', 'Đưa state lên cha chung gần nhất khi chỉ vài component gần nhau dùng chung', 0.3,
        ['cha chung', 'common parent', 'lifting', 'prop drilling', 'truyen props']),
      kp('Context suits global values that change rarely (theme, current user) because every consumer re-renders on change', 'Context hợp với giá trị toàn cục ít đổi (theme, người dùng hiện tại) vì mọi nơi dùng đều render lại khi đổi', 0.35,
        ['theme', 'nguoi dung hien tai', 'auth', 'it thay doi', 'provider', 'consumer render lai']),
      kp('A store library fits complex or frequently updated shared state: selectors, middleware, devtools', 'Thư viện store hợp với state dùng chung phức tạp hoặc đổi thường xuyên: selector, middleware, devtools', 0.35,
        ['selector', 'middleware', 'devtools', 'store', 'redux toolkit', 'subscribe']),
    ],
    followUps: [
      fu('Is data fetched from the server "state" you should put in Redux?', 'Dữ liệu lấy từ server có nên coi là state và đưa vào Redux không?', 'DEEPEN'),
      fu('How do you avoid re-rendering every consumer of a Context?', 'Làm sao tránh việc mọi component dùng Context đều render lại?', 2),
    ],
    answer: {
      en: 'Start simple: keep state local and lift it to the nearest common parent when siblings need it. Context removes prop drilling for app-wide values that rarely change, but every consumer re-renders when the value changes, so split contexts or memoise the value. A store (Redux Toolkit, Zustand) is worth it for complex shared client state with frequent updates, because components subscribe to just the slice they select. Server data is usually better handled by a cache library (TanStack Query) than a global store.',
      vi: 'Bắt đầu đơn giản: giữ state cục bộ, đưa lên cha chung gần nhất khi các component anh em cần. Context bỏ được prop drilling cho giá trị toàn ứng dụng ít đổi, nhưng mọi nơi dùng đều render lại khi giá trị đổi, nên cần tách context hoặc memo giá trị. Thư viện store (Redux Toolkit, Zustand) đáng dùng cho state phía client phức tạp, đổi thường xuyên, vì component chỉ theo dõi phần dữ liệu nó chọn (selector). Dữ liệu từ server thường nên để thư viện cache (TanStack Query) quản lý thay vì store toàn cục.',
    },
  },
  {
    code: 'QC-FE-JUNIOR-03', role: 'FRONTEND_DEVELOPER', level: 'JUNIOR', tech: 'REACT', skills: ['REACT', 'REST_API', 'TANSTACK_QUERY'],
    type: 'PRACTICAL', difficulty: 3,
    en: 'How do you load data from an API in a React component and handle loading, errors and out-of-order responses?',
    vi: 'Bạn tải dữ liệu từ API trong component React và xử lý trạng thái đang tải, lỗi và phản hồi về sai thứ tự như thế nào?',
    keyPoints: [
      kp('Track loading, error and data states and render each case', 'Theo dõi trạng thái đang tải, lỗi, có dữ liệu và hiển thị từng trường hợp', 0.3,
        ['isloading', 'spinner', 'skeleton', 'trang thai loi', 'thong bao loi', 'error state']),
      kp('Cancel or ignore stale responses (AbortController or a flag in the effect cleanup)', 'Huỷ hoặc bỏ qua phản hồi cũ (AbortController hoặc cờ trong cleanup của effect)', 0.4,
        ['abortcontroller', 'abort', 'race condition', 'stale', 'huy request', 'ignore', 'bo qua phan hoi cu']),
      kp('Prefer a data-fetching library for caching, retries and deduplication', 'Ưu tiên thư viện tải dữ liệu để có cache, thử lại, gộp request trùng', 0.3,
        ['react query', 'tanstack', 'swr', 'cache', 'retry', 'thu lai', 'dedupe']),
    ],
    followUps: [
      fu('A user types in a search box and results flicker between old and new queries. Why, and how do you fix it?', 'Người dùng gõ vào ô tìm kiếm và kết quả nhấp nháy giữa truy vấn cũ và mới. Vì sao, sửa thế nào?', 2),
      fu('How do you avoid calling the API on every keystroke?', 'Làm sao tránh gọi API sau mỗi lần gõ phím?', 'DEEPEN'),
    ],
    answer: {
      en: 'Keep explicit states (loading / error / success) and show a skeleton, an error with retry, or the data. In useEffect, start the request and in the cleanup abort it with AbortController (or set an ignore flag) so a slower old response cannot overwrite the newer one. Debounce search input. In real projects TanStack Query or SWR handles caching, retries, deduplication and stale data for you.',
      vi: 'Giữ rõ các trạng thái (đang tải / lỗi / thành công) và hiện skeleton, thông báo lỗi kèm nút thử lại, hoặc dữ liệu. Trong useEffect, gửi request và trong cleanup huỷ nó bằng AbortController (hoặc đặt cờ bỏ qua) để phản hồi cũ về chậm không ghi đè kết quả mới. Ô tìm kiếm thì dùng debounce. Dự án thật thường dùng TanStack Query hoặc SWR để có sẵn cache, thử lại, gộp request trùng và quản lý dữ liệu cũ.',
    },
  },
  {
    code: 'QC-FE-JUNIOR-04', role: 'FRONTEND_DEVELOPER', level: 'JUNIOR', tech: null, skills: ['JAVASCRIPT'],
    type: 'THEORY', difficulty: 3,
    en: 'Explain the JavaScript event loop. Which runs first: a setTimeout(fn, 0) callback or a resolved Promise callback?',
    vi: 'Giải thích event loop của JavaScript. Callback của setTimeout(fn, 0) và callback của một Promise đã resolve, cái nào chạy trước?',
    keyPoints: [
      kp('Synchronous code on the call stack runs to completion first', 'Code đồng bộ trên call stack chạy xong trước', 0.3,
        ['call stack', 'dong bo', 'synchronous', 'chay het', 'single thread', 'don luong']),
      kp('Promise callbacks are microtasks; the microtask queue is fully drained before the next task', 'Callback của Promise là microtask; hàng microtask được chạy hết trước task tiếp theo', 0.4,
        ['microtask', 'promise chay truoc', 'queuemicrotask', 'then chay truoc', 'job queue']),
      kp('setTimeout callbacks are macrotasks; 0 ms means "as soon as possible", not immediately', 'Callback setTimeout là macrotask; 0 ms nghĩa là "sớm nhất có thể", không phải ngay lập tức', 0.3,
        ['macrotask', 'task queue', 'callback queue', 'toi thieu', 'khong phai ngay lap tuc', 'sau microtask']),
    ],
    followUps: [
      fu('Why can a long loop freeze the page even though JavaScript is asynchronous?', 'Vì sao một vòng lặp dài có thể làm treo trang dù JavaScript là bất đồng bộ?', 1),
      fu('What is the output order of: log(1); setTimeout(()=>log(2)); Promise.resolve().then(()=>log(3)); log(4)?', 'Thứ tự in của: log(1); setTimeout(()=>log(2)); Promise.resolve().then(()=>log(3)); log(4) là gì?', 2),
    ],
    answer: {
      en: 'JavaScript runs on one thread. The engine first finishes the synchronous code on the call stack. Then it drains the microtask queue (Promise then/catch, queueMicrotask) completely, and only then takes the next macrotask (setTimeout, I/O, UI events). So the Promise callback runs before setTimeout(fn, 0); the example prints 1, 4, 3, 2. A long synchronous loop blocks the stack, so nothing else, including rendering, can run.',
      vi: 'JavaScript chạy trên một luồng. Đầu tiên engine chạy xong code đồng bộ trên call stack. Sau đó nó chạy hết hàng microtask (then/catch của Promise, queueMicrotask), rồi mới lấy macrotask tiếp theo (setTimeout, I/O, sự kiện giao diện). Vì vậy callback của Promise chạy trước setTimeout(fn, 0); ví dụ trên in 1, 4, 3, 2. Vòng lặp đồng bộ dài chiếm call stack nên mọi thứ khác, kể cả vẽ giao diện, đều phải chờ.',
    },
  },
  {
    code: 'QC-FE-JUNIOR-05', role: 'FRONTEND_DEVELOPER', level: 'JUNIOR', tech: 'HTML_CSS', skills: ['HTML_CSS', 'RESPONSIVE_DESIGN', 'ACCESSIBILITY'],
    type: 'PRACTICAL', difficulty: 3,
    en: 'How do you make a web page work well on mobile and be usable for people with disabilities?',
    vi: 'Bạn làm thế nào để trang web hiển thị tốt trên điện thoại và người khuyết tật vẫn dùng được?',
    keyPoints: [
      kp('Responsive layout: mobile-first CSS, flexbox/grid, media queries, relative units', 'Bố cục responsive: CSS ưu tiên mobile, flexbox/grid, media query, đơn vị tương đối', 0.35,
        ['media query', 'flexbox', 'grid', 'mobile first', 'breakpoint', 'rem', 'viewport']),
      kp('Semantic HTML: real buttons and labels, alt text, headings in order, ARIA only when needed', 'HTML đúng ngữ nghĩa: dùng button và label thật, alt cho ảnh, tiêu đề đúng thứ tự, chỉ dùng ARIA khi cần', 0.35,
        ['semantic', 'ngu nghia', 'alt', 'label', 'aria', 'button that', 'heading']),
      kp('Keyboard navigation, visible focus, sufficient colour contrast, test with a screen reader', 'Dùng được bằng bàn phím, thấy rõ focus, đủ độ tương phản màu, thử bằng trình đọc màn hình', 0.3,
        ['ban phim', 'keyboard', 'focus', 'tuong phan', 'contrast', 'screen reader', 'trinh doc man hinh', 'lighthouse']),
    ],
    followUps: [
      fu('Why is a clickable div worse than a button?', 'Vì sao một thẻ div bấm được lại kém hơn một button?', 2),
      fu('How would you check accessibility before release?', 'Bạn kiểm tra khả năng truy cập (accessibility) trước khi phát hành như thế nào?', 3),
    ],
    answer: {
      en: 'Design mobile-first with flexible layouts (flexbox/grid), media queries at content breakpoints, relative units and a correct viewport meta tag. Use semantic elements: a real button is focusable and works with Enter/Space, a div is not. Give images alt text, inputs labels, keep heading order, add ARIA only to fill gaps. Make everything reachable by keyboard with a visible focus style and enough contrast, then verify with Lighthouse/axe and a screen reader.',
      vi: 'Thiết kế ưu tiên mobile với bố cục linh hoạt (flexbox/grid), media query đặt theo điểm gãy của nội dung, đơn vị tương đối và thẻ meta viewport đúng. Dùng thẻ đúng ngữ nghĩa: button thật nhận focus và bấm được bằng Enter/Space, còn div thì không. Ảnh có alt, ô nhập có label, tiêu đề đúng thứ tự, ARIA chỉ dùng để bù chỗ thiếu. Mọi chức năng phải dùng được bằng bàn phím, focus nhìn thấy rõ, màu đủ tương phản, rồi kiểm tra bằng Lighthouse/axe và trình đọc màn hình.',
    },
  },

  // ───────────────────────────── FRONTEND · SENIOR ─────────────────────────────
  {
    code: 'QC-FE-SENIOR-01', role: 'FRONTEND_DEVELOPER', level: 'SENIOR', tech: 'REACT', skills: ['SYSTEM_DESIGN', 'REACT'],
    type: 'SYSTEM_DESIGN', difficulty: 4,
    en: 'How would you structure the frontend of a large product that several teams work on at the same time?',
    vi: 'Bạn tổ chức phần frontend của một sản phẩm lớn mà nhiều team cùng làm song song như thế nào?',
    keyPoints: [
      kp('Clear module boundaries by feature/domain; monorepo or micro-frontends with explicit trade-offs', 'Ranh giới module rõ theo tính năng/miền nghiệp vụ; monorepo hoặc micro-frontend kèm đánh đổi rõ ràng', 0.35,
        ['monorepo', 'micro frontend', 'module federation', 'feature folder', 'ranh gioi', 'boundary', 'nx workspace', 'turborepo']),
      kp('Shared design system / component library and typed API contracts', 'Design system / thư viện component dùng chung và hợp đồng API có kiểu', 0.35,
        ['design system', 'component library', 'storybook', 'contract', 'openapi', 'typed client', 'generated types']),
      kp('Quality gates in CI and ownership: lint, type check, tests, code owners', 'Cổng chất lượng trong CI và quyền sở hữu code: lint, kiểm tra kiểu, test, code owners', 0.3,
        ['eslint', 'type check', 'typescript', 'codeowners', 'code owner', 'github actions', 'pipeline']),
    ],
    followUps: [
      fu('When are micro-frontends not worth the cost?', 'Khi nào micro-frontend không đáng với chi phí bỏ ra?', 1),
      fu('How do you stop one team from breaking another team\'s page?', 'Làm sao để một team không làm hỏng trang của team khác?', 3),
    ],
    answer: {
      en: 'Organise code by domain features with clear public interfaces, usually in a monorepo (Nx/Turborepo) so shared code and atomic changes are easy. Micro-frontends give independent deploys but add runtime cost, duplicated dependencies and UX inconsistency, so use them only when team autonomy truly requires it. Share a design system (documented in Storybook) and generate typed API clients from OpenAPI. Protect boundaries with lint rules, type checks, tests per package and CODEOWNERS reviews in CI.',
      vi: 'Tổ chức code theo tính năng nghiệp vụ, mỗi phần có giao diện công khai rõ ràng, thường đặt trong monorepo (Nx/Turborepo) để dùng chung code và sửa nhiều phần trong một thay đổi. Micro-frontend cho phép deploy độc lập nhưng tốn chi phí lúc chạy, trùng thư viện và giao diện dễ thiếu nhất quán, nên chỉ dùng khi team thật sự cần tự chủ. Dùng chung design system (tài liệu trên Storybook) và sinh client API có kiểu từ OpenAPI. Giữ ranh giới bằng luật lint, kiểm tra kiểu, test từng gói và review theo CODEOWNERS trong CI.',
    },
  },
  {
    code: 'QC-FE-SENIOR-02', role: 'FRONTEND_DEVELOPER', level: 'SENIOR', tech: 'REACT', skills: ['REACT', 'SEO'],
    type: 'SCENARIO', difficulty: 4,
    en: 'Your landing page has a Largest Contentful Paint of 5 seconds on mobile. How do you diagnose and improve it?',
    vi: 'Trang đích của bạn có Largest Contentful Paint 5 giây trên điện thoại. Bạn chẩn đoán và cải thiện như thế nào?',
    keyPoints: [
      kp('Measure with lab and field data (Lighthouse, Web Vitals/RUM) and find the LCP element', 'Đo bằng dữ liệu phòng thí nghiệm và người dùng thật (Lighthouse, Web Vitals/RUM), tìm phần tử LCP', 0.3,
        ['lighthouse', 'web vitals', 'rum', 'performance tab', 'field data', 'pagespeed']),
      kp('Ship less JavaScript: code splitting, lazy loading, tree shaking, bundle analysis', 'Giảm JavaScript tải xuống: code splitting, lazy loading, tree shaking, phân tích bundle', 0.35,
        ['code splitting', 'lazy', 'tree shaking', 'bundle analyzer', 'dynamic import', 'chia nho bundle']),
      kp('Optimise the critical resource: modern image formats and sizes, preload, SSR or static HTML, CDN caching', 'Tối ưu tài nguyên quan trọng: ảnh định dạng mới và đúng kích thước, preload, SSR hoặc HTML tĩnh, cache CDN', 0.35,
        ['webp', 'avif', 'preload', 'srcset', 'ssr', 'cdn', 'fetchpriority', 'nen anh']),
    ],
    followUps: [
      fu('Lighthouse shows 90 but real users still see slow loads. Why?', 'Lighthouse báo 90 điểm nhưng người dùng thật vẫn thấy chậm. Vì sao?', 1),
      fu('How do you stop the page from getting slow again after you fix it?', 'Làm sao để trang không chậm trở lại sau khi đã sửa?', 'DEEPEN'),
    ],
    answer: {
      en: 'Confirm with field data (CrUX/RUM) and use Lighthouse or the Performance panel to see which element is the LCP and what delays it: server response, render-blocking JS/CSS, or a large hero image. Reduce JavaScript on the critical path (route-level code splitting, lazy load below-the-fold widgets, analyse the bundle). Serve the hero image in AVIF/WebP at the right size with srcset, preload it or set fetchpriority=high, and render the initial HTML on the server or statically behind a CDN. Add a performance budget to CI to prevent regressions.',
      vi: 'Xác nhận bằng dữ liệu người dùng thật (CrUX/RUM), dùng Lighthouse hoặc tab Performance để biết phần tử LCP là gì và cái gì làm nó chậm: phản hồi server, JS/CSS chặn render, hay ảnh lớn đầu trang. Giảm JavaScript trên đường tải chính (code splitting theo route, lazy load phần dưới màn hình, phân tích bundle). Ảnh đầu trang dùng AVIF/WebP đúng kích thước với srcset, preload hoặc fetchpriority=high, và render HTML ban đầu ở server hoặc dạng tĩnh qua CDN. Thêm ngân sách hiệu năng (performance budget) vào CI để không chậm lại.',
    },
  },
  {
    code: 'QC-FE-SENIOR-03', role: 'FRONTEND_DEVELOPER', level: 'SENIOR', tech: 'REACT', skills: ['SSR', 'NEXTJS', 'SEO'],
    type: 'THEORY', difficulty: 5,
    en: 'Compare client-side rendering, server-side rendering and static generation. How do you choose between them?',
    vi: 'So sánh render phía client, render phía server và sinh trang tĩnh. Bạn chọn giữa chúng như thế nào?',
    keyPoints: [
      kp('CSR: fast in-app navigation after load, but slow first paint and weaker SEO', 'CSR: chuyển trang trong ứng dụng nhanh sau khi tải, nhưng hiện lần đầu chậm và SEO kém hơn', 0.3,
        ['csr', 'spa', 'first paint', 'man hinh trang', 'seo kem', 'bundle lon']),
      kp('SSR: HTML per request with fresh data and good SEO, at the cost of server load, TTFB and hydration', 'SSR: sinh HTML mỗi request, dữ liệu mới và SEO tốt, đổi lại tốn tải server, TTFB và hydration', 0.35,
        ['ttfb', 'hydration', 'hydrate', 'server load', 'tai server', 'moi request']),
      kp('SSG/ISR: pre-built pages served from a CDN for mostly static content, revalidated periodically', 'SSG/ISR: trang dựng sẵn phục vụ qua CDN cho nội dung ít đổi, làm mới định kỳ', 0.35,
        ['ssg', 'isr', 'revalidate', 'build time', 'cdn', 'dung san', 'pre render']),
    ],
    followUps: [
      fu('What is a hydration mismatch and how do you avoid it?', 'Hydration mismatch là gì và tránh như thế nào?', 2),
      fu('Which strategy would you use for a product page with prices that change every minute?', 'Bạn dùng cách nào cho trang sản phẩm có giá thay đổi mỗi phút?', 3),
    ],
    answer: {
      en: 'CSR sends a JS bundle that renders in the browser: great for dashboards behind login, poor for first paint and SEO. SSR renders HTML on each request, so content and SEO are good, but every request costs server time and the page must hydrate (and server and client output must match). SSG/ISR builds pages ahead of time and serves them from a CDN, revalidating on a schedule or on demand; best for content that changes rarely. Real apps mix them per route: static marketing pages, SSR or ISR with short revalidation for product pages, CSR for interactive private areas.',
      vi: 'CSR gửi bundle JS để trình duyệt tự render: hợp với dashboard sau đăng nhập, nhưng hiện lần đầu chậm và SEO kém. SSR render HTML ở mỗi request nên nội dung và SEO tốt, nhưng mỗi request tốn thời gian server và trang phải hydrate (kết quả server và client phải khớp nhau). SSG/ISR dựng trang trước rồi phục vụ qua CDN, làm mới theo lịch hoặc khi có yêu cầu; tốt nhất cho nội dung ít đổi. Ứng dụng thật kết hợp theo từng route: trang giới thiệu dạng tĩnh, trang sản phẩm dùng SSR hoặc ISR làm mới ngắn, khu vực riêng tư nhiều tương tác dùng CSR.',
    },
  },
  {
    code: 'QC-FE-SENIOR-04', role: 'FRONTEND_DEVELOPER', level: 'SENIOR', tech: 'REACT', skills: ['SECURITY', 'AUTHENTICATION'],
    type: 'SCENARIO', difficulty: 4,
    en: 'How do you protect a single-page app from XSS, and where should the authentication tokens live?',
    vi: 'Bạn bảo vệ ứng dụng single-page khỏi XSS như thế nào, và token đăng nhập nên lưu ở đâu?',
    keyPoints: [
      kp('Avoid injecting raw HTML; sanitise when unavoidable; add a Content Security Policy', 'Tránh chèn HTML thô; bắt buộc thì làm sạch; thêm Content Security Policy', 0.35,
        ['dangerouslysetinnerhtml', 'sanitize', 'dompurify', 'content security policy', 'csp', 'escape']),
      kp('Token storage trade-off: HttpOnly secure cookies cannot be read by injected scripts, localStorage can', 'Đánh đổi nơi lưu token: cookie HttpOnly không bị script độc đọc được, còn localStorage thì bị', 0.35,
        ['httponly', 'cookie', 'localstorage', 'sessionstorage', 'secure flag', 'script doc duoc']),
      kp('With cookies, defend against CSRF (SameSite, CSRF token); keep access tokens short-lived with refresh rotation', 'Nếu dùng cookie thì chống CSRF (SameSite, CSRF token); access token sống ngắn, refresh token xoay vòng', 0.3,
        ['csrf', 'samesite', 'refresh token', 'rotation', 'xoay vong', 'het han', 'short lived']),
    ],
    followUps: [
      fu('React escapes text by default. Where can XSS still happen in a React app?', 'React tự escape văn bản. Vậy XSS vẫn có thể xảy ra ở đâu trong ứng dụng React?', 1),
      fu('What does a strict CSP block, and what can it break?', 'CSP chặt chẽ chặn được gì, và có thể làm hỏng gì?', 'DEEPEN'),
    ],
    answer: {
      en: 'React escapes interpolated text, but XSS still appears through dangerouslySetInnerHTML, javascript: URLs in href, third-party scripts and server-rendered data. Avoid raw HTML, sanitise with DOMPurify when needed, validate URLs and add a CSP that blocks inline and unknown scripts. Tokens in localStorage are readable by any injected script; an HttpOnly, Secure cookie is not, but then requests carry it automatically, so use SameSite=Lax/Strict plus CSRF tokens for state-changing calls. Keep access tokens short-lived and rotate refresh tokens, detecting reuse.',
      vi: 'React tự escape văn bản được chèn, nhưng XSS vẫn xảy ra qua dangerouslySetInnerHTML, đường dẫn javascript: trong href, script bên thứ ba và dữ liệu render từ server. Tránh HTML thô, cần thì làm sạch bằng DOMPurify, kiểm tra URL, và thêm CSP chặn script inline và script lạ. Token trong localStorage bị mọi script độc đọc được; cookie HttpOnly, Secure thì không, nhưng khi đó trình duyệt tự gửi kèm cookie nên phải dùng SameSite=Lax/Strict cộng CSRF token cho các thao tác thay đổi dữ liệu. Access token nên sống ngắn và refresh token xoay vòng, phát hiện khi bị dùng lại.',
    },
  },
  {
    code: 'QC-FE-SENIOR-05', role: 'FRONTEND_DEVELOPER', level: 'SENIOR', tech: 'REACT', skills: ['REACT', 'CI_CD'],
    type: 'SCENARIO', difficulty: 4,
    en: 'You must upgrade React (or another core library) by a major version across a large codebase. How do you plan it?',
    vi: 'Bạn phải nâng React (hoặc một thư viện lõi) lên phiên bản chính mới trong một codebase lớn. Bạn lên kế hoạch thế nào?',
    keyPoints: [
      kp('Assess breaking changes from the changelog and use codemods', 'Đánh giá thay đổi phá vỡ tương thích từ changelog và dùng codemod', 0.3,
        ['changelog', 'breaking change', 'codemod', 'deprecation', 'migration guide', 'canh bao']),
      kp('Roll out incrementally: small PRs, compatibility layers, feature flags, canary release', 'Triển khai từng bước: PR nhỏ, lớp tương thích, feature flag, phát hành canary', 0.35,
        ['feature flag', 'tung buoc', 'incremental', 'small pr', 'canary', 'compatibility layer']),
      kp('Safety net: automated tests, visual regression, error monitoring and a rollback plan', 'Lưới an toàn: test tự động, kiểm thử hồi quy giao diện, giám sát lỗi và kế hoạch rollback', 0.35,
        ['visual regression', 'monitoring', 'sentry', 'rollback', 'quay lai', 'e2e test']),
    ],
    followUps: [
      fu('A third-party library you depend on does not support the new version yet. What are your options?', 'Một thư viện bên thứ ba bạn đang dùng chưa hỗ trợ phiên bản mới. Bạn có những lựa chọn nào?', 2),
      fu('How do you convince the product owner to give time for this upgrade?', 'Bạn thuyết phục product owner dành thời gian cho việc nâng cấp này như thế nào?', 'DEEPEN'),
    ],
    answer: {
      en: 'Read the changelog and migration guide, fix deprecation warnings on the current version first, and run official codemods. Inventory third-party libraries that pin the old version and plan replacements or forks. Upgrade in small, reviewable steps behind compatibility layers, release to a canary group and watch error rates in Sentry. Rely on unit, E2E and visual regression tests, and keep a rollback path. Justify the work with security fixes, performance and the cost of falling further behind.',
      vi: 'Đọc changelog và hướng dẫn chuyển đổi, sửa hết cảnh báo deprecation ở phiên bản hiện tại trước, rồi chạy codemod chính thức. Kiểm kê thư viện bên thứ ba còn khoá phiên bản cũ và lên phương án thay thế hoặc fork. Nâng cấp theo từng bước nhỏ, dễ review, sau lớp tương thích; phát hành cho một nhóm canary và theo dõi tỷ lệ lỗi trên Sentry. Dựa vào unit test, E2E và kiểm thử hồi quy giao diện, luôn giữ đường rollback. Thuyết phục bằng bản vá bảo mật, hiệu năng, và chi phí ngày càng lớn nếu tụt lại phía sau.',
    },
  },

  // ───────────────────────────── BACKEND · FRESHER ─────────────────────────────
  {
    code: 'QC-BE-FRESHER-01', role: 'BACKEND_DEVELOPER', level: 'FRESHER', tech: 'NODEJS', skills: ['REST_API'],
    type: 'THEORY', difficulty: 1,
    en: 'What is the difference between the HTTP methods GET, POST, PUT, PATCH and DELETE in a REST API?',
    vi: 'Các phương thức HTTP GET, POST, PUT, PATCH và DELETE trong REST API khác nhau như thế nào?',
    keyPoints: [
      kp('GET reads data and must not change server state (safe)', 'GET dùng để đọc dữ liệu, không được thay đổi dữ liệu trên server (safe)', 0.3,
        ['doc du lieu', 'read', 'safe', 'khong thay doi', 'lay du lieu']),
      kp('POST creates; PUT replaces the whole resource; PATCH updates part of it; DELETE removes it', 'POST tạo mới; PUT thay toàn bộ tài nguyên; PATCH sửa một phần; DELETE xoá', 0.4,
        ['tao moi', 'create', 'thay toan bo', 'replace', 'mot phan', 'partial']),
      kp('Idempotency: GET, PUT, DELETE are idempotent; POST is not', 'Tính idempotent: GET, PUT, DELETE gọi nhiều lần cho cùng kết quả; POST thì không', 0.3,
        ['idempotent', 'goi nhieu lan', 'cung ket qua', 'lap lai', 'trung lap']),
    ],
    followUps: [
      fu('A user double-clicks "Pay" and two POST requests arrive. How do you avoid charging twice?', 'Người dùng bấm "Thanh toán" hai lần, có hai request POST tới. Làm sao tránh trừ tiền hai lần?', 3),
      fu('Which status code do you return after creating a resource?', 'Sau khi tạo tài nguyên thành công bạn trả mã trạng thái nào?', 'DEEPEN'),
    ],
    answer: {
      en: 'GET retrieves data and is safe. POST creates a resource or triggers an action. PUT replaces the whole resource at a known URL, PATCH changes only some fields, DELETE removes it. GET, PUT and DELETE are idempotent: repeating them leaves the same state. POST is not, so duplicate submissions need protection such as an Idempotency-Key header checked by the server. A successful create usually returns 201 with the new resource or its location.',
      vi: 'GET lấy dữ liệu và an toàn (không thay đổi dữ liệu). POST tạo tài nguyên hoặc kích hoạt một hành động. PUT thay toàn bộ tài nguyên tại một URL đã biết, PATCH chỉ đổi một số trường, DELETE xoá. GET, PUT, DELETE là idempotent: gọi lặp lại vẫn cho cùng trạng thái. POST thì không, nên cần chống gửi trùng, ví dụ header Idempotency-Key do server kiểm tra. Tạo thành công thường trả 201 kèm tài nguyên mới hoặc địa chỉ của nó.',
    },
  },
  {
    code: 'QC-BE-FRESHER-02', role: 'BACKEND_DEVELOPER', level: 'FRESHER', tech: 'NODEJS', skills: ['REST_API'],
    type: 'THEORY', difficulty: 1,
    en: 'What do the HTTP status codes 200, 201, 400, 401, 403, 404 and 500 mean?',
    vi: 'Các mã trạng thái HTTP 200, 201, 400, 401, 403, 404 và 500 có ý nghĩa gì?',
    keyPoints: [
      kp('2xx means success; 201 means a resource was created', '2xx là thành công; 201 nghĩa là đã tạo tài nguyên', 0.25,
        ['thanh cong', 'success', 'created', 'da tao']),
      kp('400 invalid input, 401 not authenticated, 403 authenticated but not allowed, 404 not found', '400 dữ liệu gửi lên sai, 401 chưa xác thực, 403 đã xác thực nhưng không có quyền, 404 không tìm thấy', 0.5,
        ['bad request', 'du lieu sai', 'chua dang nhap', 'unauthorized', 'khong co quyen', 'forbidden', 'not found', 'khong tim thay']),
      kp('5xx is a server-side error; do not expose stack traces to clients', '5xx là lỗi phía server; không trả stack trace cho client', 0.25,
        ['loi server', 'server error', 'stack trace', 'internal', 'khong lo thong tin']),
    ],
    followUps: [
      fu('A user tries to view another user\'s order. Do you return 403 or 404, and why?', 'Người dùng xem đơn hàng của người khác. Bạn trả 403 hay 404, vì sao?', 2),
      fu('Which code fits "too many requests"?', 'Mã nào phù hợp cho trường hợp "gửi quá nhiều request"?', 'DEEPEN'),
    ],
    answer: {
      en: '200 OK and 201 Created are successes. 400 means the request is malformed or fails validation; 401 means the client is not authenticated (missing or invalid token); 403 means it is authenticated but lacks permission; 404 means the resource does not exist. Some APIs return 404 instead of 403 to avoid revealing that a resource exists. 5xx are server faults: log the details internally and return a generic message. 429 is for rate limiting.',
      vi: '200 OK và 201 Created là thành công. 400 nghĩa là request sai cấu trúc hoặc không qua kiểm tra dữ liệu; 401 là client chưa xác thực (thiếu hoặc sai token); 403 là đã xác thực nhưng không có quyền; 404 là tài nguyên không tồn tại. Một số API trả 404 thay cho 403 để không tiết lộ tài nguyên có tồn tại. 5xx là lỗi phía server: ghi chi tiết vào log nội bộ, trả thông báo chung cho client. 429 dùng khi vượt giới hạn tần suất.',
    },
  },
  {
    code: 'QC-BE-FRESHER-03', role: 'BACKEND_DEVELOPER', level: 'FRESHER', tech: 'NODEJS', skills: ['NODEJS'],
    type: 'THEORY', difficulty: 2,
    en: 'What is the Node.js event loop, and why should you avoid blocking it?',
    vi: 'Event loop của Node.js là gì, và vì sao không được làm nghẽn nó?',
    keyPoints: [
      kp('JavaScript runs on a single thread; I/O is handled asynchronously by libuv and callbacks run when ready', 'JavaScript chạy trên một luồng; I/O xử lý bất đồng bộ qua libuv, callback chạy khi có kết quả', 0.35,
        ['single thread', 'don luong', 'mot luong', 'libuv', 'non blocking', 'async io', 'bat dong bo']),
      kp('CPU-heavy or synchronous work (sync file reads, big JSON, heavy loops) stalls every request', 'Việc nặng CPU hoặc đồng bộ (đọc file sync, JSON lớn, vòng lặp nặng) làm treo mọi request', 0.35,
        ['cpu', 'readfilesync', 'sync', 'tat ca request', 'treo', 'json lon', 'vong lap nang']),
      kp('Use async APIs, worker threads or a job queue for heavy work', 'Dùng API bất đồng bộ, worker thread hoặc hàng đợi job cho việc nặng', 0.3,
        ['worker thread', 'worker threads', 'job queue', 'hang doi', 'child process', 'bullmq']),
    ],
    followUps: [
      fu('How would you resize uploaded images in a Node.js API without slowing down other requests?', 'Bạn resize ảnh người dùng tải lên trong API Node.js thế nào để không làm chậm các request khác?', 3),
      fu('How can you detect that the event loop is being blocked in production?', 'Làm sao phát hiện event loop đang bị nghẽn khi chạy thật?', 'DEEPEN'),
    ],
    answer: {
      en: 'Node.js runs your JavaScript on one thread; network and file I/O are delegated to the OS and libuv, and their callbacks are queued back onto the event loop. That is why one process can serve many concurrent connections. But any long synchronous work (fs.readFileSync, parsing a huge JSON, a CPU-heavy loop, image processing) holds the thread and every other request waits. Use async APIs, move CPU work to worker_threads or a background queue, and monitor event loop lag.',
      vi: 'Node.js chạy JavaScript trên một luồng; I/O mạng và file được giao cho hệ điều hành và libuv, callback của chúng được đưa trở lại event loop. Nhờ vậy một tiến trình phục vụ được nhiều kết nối cùng lúc. Nhưng bất kỳ việc đồng bộ kéo dài nào (fs.readFileSync, parse JSON rất lớn, vòng lặp nặng CPU, xử lý ảnh) đều giữ luồng và mọi request khác phải chờ. Dùng API bất đồng bộ, chuyển việc nặng CPU sang worker_threads hoặc hàng đợi chạy nền, và theo dõi độ trễ event loop (event loop lag).',
    },
  },
  {
    code: 'QC-BE-FRESHER-04', role: 'BACKEND_DEVELOPER', level: 'FRESHER', tech: 'POSTGRESQL', skills: ['SQL', 'POSTGRESQL', 'DB_INDEXING'],
    type: 'THEORY', difficulty: 2,
    en: 'What are a primary key, a foreign key and an index in a relational database?',
    vi: 'Khoá chính, khoá ngoại và chỉ mục (index) trong cơ sở dữ liệu quan hệ là gì?',
    keyPoints: [
      kp('A primary key uniquely identifies each row and cannot be null', 'Khoá chính định danh duy nhất mỗi dòng và không được null', 0.3,
        ['duy nhat', 'unique', 'not null', 'dinh danh', 'khong trung']),
      kp('A foreign key references a key in another table and enforces referential integrity', 'Khoá ngoại tham chiếu tới khoá của bảng khác và đảm bảo toàn vẹn tham chiếu', 0.35,
        ['tham chieu', 'references', 'toan ven', 'integrity', 'cascade', 'bang khac']),
      kp('An index speeds up lookups but costs extra storage and slows writes', 'Index giúp tìm kiếm nhanh nhưng tốn thêm dung lượng và làm ghi chậm hơn', 0.35,
        ['b tree', 'btree', 'tim kiem nhanh', 'ghi cham', 'dung luong', 'write cost', 'insert cham']),
    ],
    followUps: [
      fu('What happens when you delete a customer who still has orders?', 'Điều gì xảy ra khi bạn xoá một khách hàng vẫn còn đơn hàng?', 2),
      fu('Why not add an index on every column?', 'Vì sao không thêm index cho mọi cột?', 3),
    ],
    answer: {
      en: 'A primary key is the unique, non-null identifier of a row. A foreign key is a column that must match a primary (or unique) key in another table, so the database rejects orphan rows; ON DELETE CASCADE / RESTRICT decides what happens when the parent is removed. An index (usually a B-tree) lets the database find rows without scanning the whole table, but each index takes space and must be updated on every insert/update, so index columns you filter, join or sort on.',
      vi: 'Khoá chính là định danh duy nhất, không null của một dòng. Khoá ngoại là cột phải khớp với khoá chính (hoặc khoá unique) của bảng khác, nên database từ chối dòng "mồ côi"; ON DELETE CASCADE / RESTRICT quyết định điều gì xảy ra khi xoá dòng cha. Index (thường là B-tree) giúp tìm dòng mà không phải quét cả bảng, nhưng mỗi index tốn dung lượng và phải cập nhật ở mọi lần insert/update, nên chỉ đánh index cột thường dùng để lọc, join hoặc sắp xếp.',
    },
  },
  {
    code: 'QC-BE-FRESHER-05', role: 'BACKEND_DEVELOPER', level: 'FRESHER', tech: 'POSTGRESQL', skills: ['SQL', 'SECURITY'],
    type: 'PRACTICAL', difficulty: 2,
    en: 'What is SQL injection and how do you prevent it in your code?',
    vi: 'SQL injection là gì và bạn phòng chống nó trong code như thế nào?',
    keyPoints: [
      kp('User input concatenated into a query string is executed as SQL', 'Dữ liệu người dùng được nối chuỗi vào câu truy vấn và bị thực thi như SQL', 0.35,
        ['noi chuoi', 'concatenat', 'string concatenation', 'drop table', 'chen lenh', 'thuc thi']),
      kp('Use parameterised queries / prepared statements or an ORM that binds parameters', 'Dùng truy vấn tham số hoá / prepared statement hoặc ORM có bind tham số', 0.4,
        ['parameterized', 'tham so hoa', 'prepared statement', 'placeholder', 'orm', 'binding', 'bind']),
      kp('Defence in depth: least-privilege database user and input validation', 'Phòng thủ nhiều lớp: tài khoản database quyền tối thiểu và kiểm tra dữ liệu đầu vào', 0.25,
        ['least privilege', 'quyen toi thieu', 'validate', 'kiem tra dau vao', 'whitelist', 'allowlist']),
    ],
    followUps: [
      fu('Can an ORM still be vulnerable to SQL injection? When?', 'Dùng ORM vẫn có thể bị SQL injection không? Khi nào?', 2),
      fu('How do you safely let users choose the sort column?', 'Làm sao cho người dùng chọn cột sắp xếp một cách an toàn?', 'DEEPEN'),
    ],
    answer: {
      en: 'SQL injection happens when user input is concatenated into a query, e.g. WHERE name = \'\' OR 1=1 --, so the attacker changes the query itself. Always send values as parameters (placeholders like $1 in pg, or ORM query builders) so the database treats them as data. ORMs are still vulnerable through raw queries with string interpolation. Identifiers like sort columns cannot be parameters, so map them through an allowlist. Also run the app with a least-privilege DB account and validate input.',
      vi: 'SQL injection xảy ra khi dữ liệu người dùng được nối thẳng vào câu truy vấn, ví dụ WHERE name = \'\' OR 1=1 --, khiến kẻ tấn công thay đổi chính câu truy vấn. Luôn gửi giá trị dưới dạng tham số (placeholder như $1 trong pg, hoặc query builder của ORM) để database coi đó là dữ liệu. ORM vẫn bị nếu viết raw query có nối chuỗi. Tên cột như cột sắp xếp không truyền bằng tham số được, nên phải ánh xạ qua danh sách cho phép (allowlist). Ngoài ra chạy ứng dụng bằng tài khoản database quyền tối thiểu và kiểm tra dữ liệu đầu vào.',
    },
  },

  // ───────────────────────────── BACKEND · JUNIOR ─────────────────────────────
  {
    code: 'QC-BE-JUNIOR-01', role: 'BACKEND_DEVELOPER', level: 'JUNIOR', tech: 'POSTGRESQL', skills: ['SQL', 'ACID'],
    type: 'PRACTICAL', difficulty: 3,
    en: 'Two users edit the same record at the same time and one of the changes is silently lost. How do you prevent this?',
    vi: 'Hai người dùng sửa cùng một bản ghi cùng lúc và một thay đổi bị mất mà không ai biết. Bạn ngăn chuyện này thế nào?',
    keyPoints: [
      kp('Recognise the lost-update race condition (read-modify-write)', 'Nhận ra lỗi race condition "lost update" (đọc - sửa - ghi)', 0.25,
        ['race condition', 'lost update', 'ghi de', 'tranh chap', 'dong thoi']),
      kp('Optimistic locking: a version column or ETag checked on update; reject with 409 if changed', 'Khoá lạc quan: cột version hoặc ETag được kiểm khi cập nhật; đã đổi thì trả 409', 0.45,
        ['optimistic', 'version', 'etag', 'if match', 'compare and set', 'cas', '409 conflict']),
      kp('Pessimistic locking with SELECT ... FOR UPDATE inside a transaction when conflicts are frequent', 'Khoá bi quan bằng SELECT ... FOR UPDATE trong transaction khi xung đột thường xuyên', 0.3,
        ['for update', 'pessimistic', 'row lock', 'khoa dong', 'transaction']),
    ],
    followUps: [
      fu('With optimistic locking, what should the UI do when the save is rejected?', 'Với khoá lạc quan, giao diện nên làm gì khi lưu bị từ chối?', 2),
      fu('When is pessimistic locking a bad idea?', 'Khi nào khoá bi quan là lựa chọn tồi?', 3),
    ],
    answer: {
      en: 'Both users read version 5, both write, and the second write overwrites the first: a lost update. With optimistic locking each row has a version; UPDATE ... SET ..., version = version + 1 WHERE id = ? AND version = 5 affects zero rows if someone else saved first, and the API returns 409 so the client can reload or merge. Pessimistic locking (SELECT ... FOR UPDATE in a transaction) blocks others until commit; it suits short, high-contention operations like stock counters, but long-held locks hurt throughput and can deadlock.',
      vi: 'Cả hai người cùng đọc version 5, cùng ghi, và lần ghi sau đè lên lần trước: lost update. Với khoá lạc quan, mỗi dòng có version; UPDATE ... SET ..., version = version + 1 WHERE id = ? AND version = 5 sẽ không sửa dòng nào nếu người khác đã lưu trước, và API trả 409 để client tải lại hoặc gộp thay đổi. Khoá bi quan (SELECT ... FOR UPDATE trong transaction) chặn người khác tới khi commit; hợp với thao tác ngắn, tranh chấp cao như trừ tồn kho, nhưng giữ khoá lâu làm giảm thông lượng và dễ deadlock.',
    },
  },
  {
    code: 'QC-BE-JUNIOR-02', role: 'BACKEND_DEVELOPER', level: 'JUNIOR', tech: 'POSTGRESQL', skills: ['ACID', 'SQL'],
    type: 'THEORY', difficulty: 3,
    en: 'Explain ACID. What does a database transaction actually guarantee?',
    vi: 'Giải thích ACID. Một transaction trong database thực sự đảm bảo điều gì?',
    keyPoints: [
      kp('Atomicity: all statements succeed or all are rolled back', 'Atomicity: mọi câu lệnh cùng thành công hoặc cùng bị rollback', 0.3,
        ['atomic', 'rollback', 'tat ca hoac khong', 'all or nothing', 'hoan tac']),
      kp('Consistency and Isolation: constraints hold; isolation levels control what concurrent transactions see', 'Consistency và Isolation: ràng buộc luôn đúng; mức cô lập quyết định transaction đồng thời thấy gì', 0.4,
        ['isolation level', 'read committed', 'repeatable read', 'serializable', 'dirty read', 'phantom', 'muc co lap']),
      kp('Durability: once committed, data survives a crash (write-ahead log)', 'Durability: đã commit thì dữ liệu còn nguyên dù máy sập (write-ahead log)', 0.3,
        ['durability', 'commit', 'write ahead log', 'wal', 'crash', 'mat dien']),
    ],
    followUps: [
      fu('Give an example of a bug that happens at READ COMMITTED but not at SERIALIZABLE.', 'Cho ví dụ một lỗi xảy ra ở mức READ COMMITTED nhưng không xảy ra ở SERIALIZABLE.', 2),
      fu('Why should you avoid calling an external payment API inside a database transaction?', 'Vì sao không nên gọi API thanh toán bên ngoài bên trong một transaction database?', 'DEEPEN'),
    ],
    answer: {
      en: 'Atomicity: a transfer that debits one account and credits another either fully happens or is rolled back. Consistency: constraints (foreign keys, checks) are never left violated. Isolation: concurrent transactions do not see each other\'s partial work; the level (Read Committed, Repeatable Read, Serializable) trades anomalies such as non-repeatable or phantom reads for throughput. Durability: after commit the change is in the write-ahead log and survives a crash. A transaction does not cover side effects outside the database, so do not call external services inside it.',
      vi: 'Atomicity: lệnh chuyển tiền trừ tài khoản này và cộng tài khoản kia hoặc diễn ra trọn vẹn, hoặc bị rollback. Consistency: các ràng buộc (khoá ngoại, check) không bao giờ bị vi phạm. Isolation: các transaction đồng thời không thấy phần làm dở của nhau; mức cô lập (Read Committed, Repeatable Read, Serializable) đánh đổi giữa các bất thường như non-repeatable read, phantom read và hiệu năng. Durability: sau khi commit, thay đổi đã nằm trong write-ahead log và còn nguyên khi máy sập. Transaction không bao được tác động bên ngoài database, vì vậy không gọi dịch vụ ngoài bên trong nó.',
    },
  },
  {
    code: 'QC-BE-JUNIOR-03', role: 'BACKEND_DEVELOPER', level: 'JUNIOR', tech: 'POSTGRESQL', skills: ['DB_INDEXING', 'POSTGRESQL', 'SQL'],
    type: 'PRACTICAL', difficulty: 3,
    en: 'A query on a large table has become slow. How do you investigate and speed it up?',
    vi: 'Một câu truy vấn trên bảng lớn trở nên chậm. Bạn điều tra và tăng tốc nó như thế nào?',
    keyPoints: [
      kp('Read the execution plan with EXPLAIN (ANALYZE) and look for sequential scans and bad row estimates', 'Đọc kế hoạch thực thi bằng EXPLAIN (ANALYZE), tìm seq scan và ước lượng số dòng sai', 0.35,
        ['explain', 'analyze', 'seq scan', 'query plan', 'ke hoach thuc thi', 'execution plan']),
      kp('Add an index that matches the filter and sort columns (composite, order of columns, selectivity)', 'Thêm index khớp với cột lọc và sắp xếp (index nhiều cột, thứ tự cột, độ chọn lọc)', 0.35,
        ['composite', 'index nhieu cot', 'selectivity', 'thu tu cot', 'covering', 'partial index']),
      kp('Fix the access pattern: avoid N+1, select only needed columns, use keyset pagination', 'Sửa cách truy cập: tránh N+1, chỉ lấy cột cần thiết, phân trang keyset', 0.3,
        ['eager loading', 'chi lay cot can', 'pagination', 'phan trang', 'keyset', 'offset', 'limit']),
    ],
    followUps: [
      fu('You added an index but the planner still does a sequential scan. Why might that be?', 'Bạn đã thêm index nhưng database vẫn quét tuần tự. Có thể vì sao?', 2),
      fu('Why does OFFSET 100000 get slow, and what is the alternative?', 'Vì sao OFFSET 100000 lại chậm, và cách thay thế là gì?', 3),
    ],
    answer: {
      en: 'Reproduce with real parameters and run EXPLAIN ANALYZE: look for Seq Scan on big tables, sorts spilling to disk, and estimated vs actual rows (stale statistics need ANALYZE). Create an index that matches the query, e.g. a composite (user_id, created_at) for WHERE user_id = ? ORDER BY created_at; column order and selectivity matter, and a function on the column prevents index use. Also fix the application: remove N+1 loops, select only needed columns, and replace large OFFSET with keyset pagination (WHERE created_at < last_seen).',
      vi: 'Tái hiện với tham số thật và chạy EXPLAIN ANALYZE: tìm Seq Scan trên bảng lớn, sort tràn ra đĩa, và so sánh số dòng ước lượng với thực tế (thống kê cũ thì cần ANALYZE). Tạo index khớp truy vấn, ví dụ index nhiều cột (user_id, created_at) cho WHERE user_id = ? ORDER BY created_at; thứ tự cột và độ chọn lọc rất quan trọng, bọc cột trong hàm sẽ khiến không dùng được index. Đồng thời sửa phía ứng dụng: bỏ vòng lặp N+1, chỉ lấy cột cần, và thay OFFSET lớn bằng phân trang keyset (WHERE created_at < giá trị cuối đã xem).',
    },
  },
  {
    code: 'QC-BE-JUNIOR-04', role: 'BACKEND_DEVELOPER', level: 'JUNIOR', tech: 'NODEJS', skills: ['AUTHENTICATION', 'SECURITY'],
    type: 'THEORY', difficulty: 3,
    en: 'How do you implement login with JWT, and what are the pitfalls of JWT?',
    vi: 'Bạn làm chức năng đăng nhập bằng JWT như thế nào, và JWT có những cạm bẫy gì?',
    keyPoints: [
      kp('The server signs a token with claims; every request verifies the signature and expiry', 'Server ký token chứa thông tin (claims); mỗi request kiểm tra chữ ký và thời hạn', 0.3,
        ['chu ky', 'signature', 'claims', 'exp', 'het han', 'verify']),
      kp('JWTs cannot be revoked easily: short-lived access tokens plus refresh tokens with rotation', 'JWT khó thu hồi: access token sống ngắn cộng refresh token xoay vòng', 0.4,
        ['refresh token', 'rotation', 'xoay vong', 'thu hoi', 'revoke', 'blacklist', 'short lived']),
      kp('The payload is only base64-encoded, not encrypted; keep the secret safe and use HTTPS', 'Payload chỉ mã hoá base64, không phải mã hoá bí mật; giữ kín secret và dùng HTTPS', 0.3,
        ['base64', 'khong ma hoa', 'payload', 'secret', 'https', 'nhay cam', 'alg none']),
    ],
    followUps: [
      fu('A user changes their password. How do you log out their other devices?', 'Người dùng đổi mật khẩu. Bạn đăng xuất các thiết bị khác của họ như thế nào?', 2),
      fu('What should you do if a refresh token is used twice?', 'Bạn nên làm gì nếu một refresh token bị dùng hai lần?', 'DEEPEN'),
    ],
    answer: {
      en: 'After checking the password (bcrypt), the server signs an access token (sub, role, exp) with a secret or private key; middleware verifies the signature, algorithm and expiry on each request. Because a valid JWT keeps working until it expires, keep access tokens short (minutes) and issue a refresh token stored server-side (hashed) that is rotated on use; reuse of an old refresh token signals theft, so revoke the whole family. A credential/version counter in the user record lets you invalidate tokens after a password change. The payload is readable by anyone, so never put secrets in it, and always use HTTPS.',
      vi: 'Sau khi kiểm tra mật khẩu (bcrypt), server ký access token (sub, role, exp) bằng secret hoặc private key; middleware kiểm tra chữ ký, thuật toán và thời hạn ở mỗi request. Vì JWT hợp lệ vẫn dùng được tới khi hết hạn, access token nên sống ngắn (vài phút), kèm refresh token lưu phía server (đã băm) và được xoay vòng mỗi lần dùng; nếu refresh token cũ bị dùng lại thì đó là dấu hiệu bị đánh cắp, phải thu hồi cả chuỗi. Một bộ đếm phiên bản thông tin đăng nhập trong bản ghi người dùng giúp vô hiệu token sau khi đổi mật khẩu. Ai cũng đọc được payload nên không đặt thông tin bí mật vào đó, và luôn dùng HTTPS.',
    },
  },
  {
    code: 'QC-BE-JUNIOR-05', role: 'BACKEND_DEVELOPER', level: 'JUNIOR', tech: 'EXPRESS', skills: ['EXPRESS', 'NODEJS', 'REST_API'],
    type: 'PRACTICAL', difficulty: 3,
    en: 'How do you design error handling and logging in an Express (Node.js) API?',
    vi: 'Bạn thiết kế việc xử lý lỗi và ghi log trong một API Express (Node.js) như thế nào?',
    keyPoints: [
      kp('A central error-handling middleware and custom error classes carrying status and code', 'Một middleware xử lý lỗi tập trung và class lỗi riêng mang mã trạng thái và mã lỗi', 0.35,
        ['middleware', 'next err', 'error handler', 'custom error', 'apperror', 'tap trung']),
      kp('A consistent error response format that never leaks stack traces or internals', 'Định dạng phản hồi lỗi thống nhất, không bao giờ lộ stack trace hay chi tiết nội bộ', 0.3,
        ['stack trace', 'dinh dang thong nhat', 'consistent', 'error code', 'khong lo']),
      kp('Structured logs with request id and levels, without secrets or personal data', 'Log có cấu trúc kèm request id và mức log, không chứa bí mật hay dữ liệu cá nhân', 0.35,
        ['structured', 'json log', 'request id', 'correlation id', 'pino', 'winston', 'du lieu ca nhan', 'pii']),
    ],
    followUps: [
      fu('How do you make sure errors thrown inside async route handlers reach your error middleware?', 'Làm sao để lỗi ném ra trong route handler bất đồng bộ tới được middleware xử lý lỗi?', 1),
      fu('Which errors should be logged as warnings and which as errors?', 'Lỗi nào nên ghi mức warning, lỗi nào nên ghi mức error?', 3),
    ],
    answer: {
      en: 'Throw typed errors (e.g. AppError(message, status, code)) from services, wrap async handlers (or use Express 5 which forwards rejected promises) so they reach one error middleware at the end of the chain. That middleware maps known errors to their status and a stable JSON shape { success, message, code }, and turns unknown errors into a generic 500 without stack traces. Log structured JSON with a request id added by an early middleware, warn for expected client errors (4xx), error for 5xx, and redact tokens, passwords and personal data.',
      vi: 'Ném lỗi có kiểu (ví dụ AppError(message, status, code)) từ service, bọc handler bất đồng bộ (hoặc dùng Express 5 vốn tự chuyển promise bị reject) để lỗi tới một middleware xử lý lỗi duy nhất ở cuối chuỗi. Middleware đó ánh xạ lỗi đã biết sang mã trạng thái và một khuôn JSON ổn định { success, message, code }, còn lỗi lạ thì trả 500 chung chung, không kèm stack trace. Ghi log JSON có cấu trúc với request id gắn từ middleware đầu chuỗi, mức warning cho lỗi phía client dự đoán được (4xx), mức error cho 5xx, và che token, mật khẩu, dữ liệu cá nhân.',
    },
  },

  // ───────────────────────────── BACKEND · SENIOR ─────────────────────────────
  {
    code: 'QC-BE-SENIOR-01', role: 'BACKEND_DEVELOPER', level: 'SENIOR', tech: 'NODEJS', skills: ['MESSAGE_QUEUE', 'EVENT_DRIVEN', 'SYSTEM_DESIGN'],
    type: 'SYSTEM_DESIGN', difficulty: 5,
    en: 'After a successful payment the system must send exactly one confirmation email, even if servers crash. How do you design it?',
    vi: 'Sau khi thanh toán thành công, hệ thống phải gửi đúng một email xác nhận, kể cả khi server bị sập. Bạn thiết kế thế nào?',
    keyPoints: [
      kp('Avoid the dual-write problem: record the event in the same transaction as the payment (outbox pattern)', 'Tránh lỗi ghi kép (dual write): ghi sự kiện trong cùng transaction với thanh toán (outbox pattern)', 0.35,
        ['outbox', 'dual write', 'ghi kep', 'cung transaction', 'event table', 'transactional']),
      kp('A worker or queue delivers it with retries, exponential backoff and a dead-letter queue', 'Worker hoặc hàng đợi gửi đi với thử lại, backoff tăng dần và dead-letter queue', 0.35,
        ['retry', 'thu lai', 'backoff', 'dead letter', 'dlq', 'worker', 'hang doi']),
      kp('Delivery is at-least-once, so the consumer must be idempotent (dedupe by event id)', 'Việc giao là ít nhất một lần, nên bên nhận phải idempotent (lọc trùng theo id sự kiện)', 0.3,
        ['at least once', 'it nhat mot lan', 'idempotent', 'dedupe', 'loc trung', 'idempotency key']),
    ],
    followUps: [
      fu('Why is "exactly once" delivery impossible over a network, and what do we do instead?', 'Vì sao không thể giao "đúng một lần" qua mạng, và người ta làm gì thay thế?', 3),
      fu('The email provider is down for an hour. What happens in your design?', 'Nhà cung cấp email sập một giờ. Trong thiết kế của bạn chuyện gì xảy ra?', 2),
    ],
    answer: {
      en: 'Calling the email API inside or right after the DB transaction can lose the email (crash after commit) or send it for a payment that rolled back. Instead, insert an outbox row in the same transaction as the payment. A dispatcher reads pending outbox rows and publishes them to a queue; a worker sends the email, retrying with exponential backoff and jitter, and moves poison messages to a dead-letter queue for inspection. Networks only give at-least-once delivery, so the worker records processed event ids (or passes an idempotency key to the provider) to make duplicates harmless: effectively-once.',
      vi: 'Gọi API email bên trong hoặc ngay sau transaction có thể làm mất email (sập sau khi commit) hoặc gửi cho một thanh toán đã bị rollback. Thay vào đó, chèn một dòng outbox trong cùng transaction với thanh toán. Bộ điều phối đọc các dòng outbox đang chờ và đẩy vào hàng đợi; worker gửi email, thử lại với backoff tăng dần có jitter, và đưa thông điệp lỗi mãi vào dead-letter queue để kiểm tra. Mạng chỉ đảm bảo giao ít nhất một lần, nên worker ghi lại id sự kiện đã xử lý (hoặc truyền idempotency key cho nhà cung cấp) để bản trùng vô hại: hiệu quả như một lần.',
    },
  },
  {
    code: 'QC-BE-SENIOR-02', role: 'BACKEND_DEVELOPER', level: 'SENIOR', tech: 'REDIS', skills: ['CACHING', 'REDIS', 'SYSTEM_DESIGN'],
    type: 'SYSTEM_DESIGN', difficulty: 4,
    en: 'How would you add caching to a read-heavy endpoint, and what problems must you handle?',
    vi: 'Bạn thêm cache cho một endpoint đọc nhiều như thế nào, và phải xử lý những vấn đề gì?',
    keyPoints: [
      kp('Cache-aside with Redis: read cache, on miss load from DB and store with a TTL', 'Cache-aside với Redis: đọc cache, nếu trượt thì lấy từ DB rồi lưu kèm TTL', 0.3,
        ['cache aside', 'redis', 'ttl', 'cache miss', 'lazy loading', 'het han']),
      kp('Invalidation on writes: delete or update keys, or publish change events', 'Làm mới cache khi ghi: xoá hoặc cập nhật key, hoặc phát sự kiện thay đổi', 0.35,
        ['invalidat', 'xoa cache', 'xoa key', 'write through', 'su kien thay doi', 'pub sub']),
      kp('Cache stampede and stale data: locking or request coalescing, TTL jitter, accept bounded staleness', 'Cache stampede và dữ liệu cũ: khoá hoặc gộp request, TTL có jitter, chấp nhận dữ liệu cũ trong giới hạn', 0.35,
        ['stampede', 'thundering herd', 'jitter', 'coalesc', 'stale', 'du lieu cu', 'mutex']),
    ],
    followUps: [
      fu('How do you cache data that differs per user without leaking it to others?', 'Bạn cache dữ liệu khác nhau theo từng người dùng thế nào để không lộ sang người khác?', 'DEEPEN'),
      fu('What would you monitor to know the cache is helping?', 'Bạn theo dõi chỉ số gì để biết cache đang có ích?', 'DEEPEN'),
    ],
    answer: {
      en: 'Use cache-aside: look up Redis by a well-designed key (include tenant/user and query parameters), on miss read the DB and SET with a TTL. On writes, delete the affected keys after the DB commit (or update them, or publish an event other instances listen to). When a hot key expires, many requests can hit the DB at once; prevent it with a short lock or single-flight per key, early refresh, and random jitter on TTLs. Decide how stale data may be per use case, and monitor hit ratio, latency and DB load.',
      vi: 'Dùng cache-aside: tra Redis theo key được thiết kế kỹ (gồm tenant/người dùng và tham số truy vấn), trượt thì đọc DB rồi SET kèm TTL. Khi ghi, xoá các key liên quan sau khi DB commit (hoặc cập nhật, hoặc phát sự kiện để các instance khác cùng xoá). Khi một key "nóng" hết hạn, rất nhiều request có thể cùng đập vào DB; ngăn bằng khoá ngắn hoặc single-flight theo key, làm mới sớm và cộng jitter ngẫu nhiên vào TTL. Xác định dữ liệu được cũ tối đa bao lâu cho từng trường hợp, và theo dõi tỷ lệ trúng cache, độ trễ và tải DB.',
    },
  },
  {
    code: 'QC-BE-SENIOR-03', role: 'BACKEND_DEVELOPER', level: 'SENIOR', tech: 'NODEJS', skills: ['SYSTEM_DESIGN', 'RATE_LIMITING', 'LOAD_BALANCING'],
    type: 'SCENARIO', difficulty: 4,
    en: 'During peak traffic your API starts returning timeouts. How do you find the bottleneck and stabilise the system?',
    vi: 'Vào giờ cao điểm API của bạn bắt đầu trả lỗi timeout. Bạn tìm điểm nghẽn và ổn định hệ thống như thế nào?',
    keyPoints: [
      kp('Observe: latency percentiles, error rate, saturation metrics, distributed tracing and logs', 'Quan sát: độ trễ theo phân vị, tỷ lệ lỗi, mức bão hoà tài nguyên, tracing phân tán và log', 0.3,
        ['p95', 'p99', 'tracing', 'apm', 'metrics', 'grafana', 'prometheus', 'phan vi']),
      kp('Locate the resource: DB connection pool, slow queries, event loop lag, slow external calls', 'Xác định tài nguyên nghẽn: connection pool của DB, truy vấn chậm, event loop lag, gọi dịch vụ ngoài chậm', 0.35,
        ['connection pool', 'pool', 'event loop lag', 'slow query', 'truy van cham', 'external service', 'dich vu ngoai']),
      kp('Mitigate: timeouts and circuit breakers, rate limiting/load shedding, scale out, move work to queues', 'Giảm thiểu: timeout và circuit breaker, giới hạn tần suất/loại bớt tải, tăng số instance, đẩy việc vào hàng đợi', 0.35,
        ['circuit breaker', 'rate limit', 'load shedding', 'scale out', 'autoscal', 'backpressure', 'hang doi']),
    ],
    followUps: [
      fu('Adding more API instances made it worse. What could explain that?', 'Thêm instance API lại làm tình hình tệ hơn. Điều gì có thể giải thích?', 2),
      fu('How do you make sure one slow dependency does not take down the whole API?', 'Làm sao để một dịch vụ phụ thuộc chậm không kéo sập cả API?', 3),
    ],
    answer: {
      en: 'Look at p95/p99 latency, error rate and saturation (CPU, memory, DB connections, event loop lag) and use traces to see where request time goes. Typical culprits: exhausted DB pool waiting on slow queries, a slow external API without timeouts, or CPU work blocking Node. Scaling out can make it worse if every new instance opens more DB connections. Stabilise with tight timeouts, circuit breakers and bulkheads around dependencies, rate limiting and load shedding, caching, moving non-critical work to queues, and then fix the root cause (index, query, capacity) and add alerts.',
      vi: 'Xem độ trễ p95/p99, tỷ lệ lỗi và mức bão hoà (CPU, bộ nhớ, kết nối DB, event loop lag), dùng trace để biết thời gian của request tốn ở đâu. Thủ phạm hay gặp: pool kết nối DB cạn vì chờ truy vấn chậm, API bên ngoài chậm mà không đặt timeout, hoặc việc nặng CPU chặn Node. Tăng instance có thể làm tệ hơn nếu mỗi instance mới lại mở thêm kết nối DB. Ổn định bằng timeout chặt, circuit breaker và bulkhead quanh các phụ thuộc, giới hạn tần suất và loại bớt tải, cache, đẩy việc không gấp vào hàng đợi; sau đó sửa nguyên nhân gốc (index, truy vấn, năng lực hạ tầng) và thêm cảnh báo.',
    },
  },
  {
    code: 'QC-BE-SENIOR-04', role: 'BACKEND_DEVELOPER', level: 'SENIOR', tech: 'NODEJS', skills: ['MICROSERVICES', 'DDD', 'SYSTEM_DESIGN'],
    type: 'SYSTEM_DESIGN', difficulty: 5,
    en: 'When is it worth splitting a monolith into microservices, and how would you do it safely?',
    vi: 'Khi nào đáng tách một ứng dụng monolith thành microservices, và bạn tách một cách an toàn như thế nào?',
    keyPoints: [
      kp('Real drivers (independent deployment, scaling, team ownership) weighed against costs (network, consistency, operations)', 'Lý do thật (deploy độc lập, scale riêng, team tự chủ) so với chi phí (mạng, nhất quán dữ liệu, vận hành)', 0.3,
        ['deploy doc lap', 'independent deploy', 'team tu chu', 'scale rieng', 'chi phi van hanh', 'network latency', 'phuc tap']),
      kp('Extract gradually with the strangler fig pattern along bounded contexts', 'Tách dần theo strangler fig pattern, dọc theo bounded context', 0.35,
        ['strangler', 'bounded context', 'tach dan', 'domain', 'modular monolith']),
      kp('Each service owns its data; use async events and sagas; invest in observability', 'Mỗi service sở hữu dữ liệu riêng; dùng sự kiện bất đồng bộ và saga; đầu tư vào khả năng quan sát', 0.35,
        ['database per service', 'du lieu rieng', 'saga', 'eventual consistency', 'nhat quan cuoi', 'observability', 'distributed tracing']),
    ],
    followUps: [
      fu('How do you keep data consistent across services without a distributed transaction?', 'Làm sao giữ dữ liệu nhất quán giữa các service khi không có transaction phân tán?', 3),
      fu('Why might a "modular monolith" be the better first step?', 'Vì sao "modular monolith" có thể là bước đầu tốt hơn?', 1),
    ],
    answer: {
      en: 'Split when a part of the system needs independent release cadence, scaling or team ownership, and the organisation can afford the operational cost: network failures, eventual consistency, deployment pipelines, monitoring. Often a modular monolith with enforced boundaries is the better first step. Extract one bounded context at a time using the strangler fig pattern: route its traffic to the new service while the old code still works. Give each service its own data store, communicate through events, coordinate multi-step processes with sagas and compensations, and add tracing and contract tests before going further.',
      vi: 'Tách khi một phần hệ thống thật sự cần nhịp phát hành, khả năng scale hoặc team sở hữu riêng, và tổ chức gánh được chi phí vận hành: lỗi mạng, nhất quán cuối cùng (eventual consistency), pipeline triển khai, giám sát. Nhiều khi modular monolith với ranh giới được kiểm soát là bước đầu tốt hơn. Tách từng bounded context một theo strangler fig pattern: chuyển dần lưu lượng sang service mới trong khi code cũ vẫn chạy. Mỗi service có kho dữ liệu riêng, giao tiếp qua sự kiện, điều phối quy trình nhiều bước bằng saga và thao tác bù trừ, và có tracing cùng contract test trước khi tách tiếp.',
    },
  },
  {
    code: 'QC-BE-SENIOR-05', role: 'BACKEND_DEVELOPER', level: 'SENIOR', tech: 'POSTGRESQL', skills: ['POSTGRESQL', 'SQL', 'CI_CD'],
    type: 'SCENARIO', difficulty: 4,
    en: 'You must change the type of a column on a 50-million-row production table without downtime. How?',
    vi: 'Bạn phải đổi kiểu dữ liệu một cột trên bảng production 50 triệu dòng mà không được dừng hệ thống. Làm thế nào?',
    keyPoints: [
      kp('A direct ALTER rewrites the table under a heavy lock; use expand-contract with a new column', 'ALTER trực tiếp sẽ ghi lại cả bảng dưới khoá nặng; dùng expand-contract với một cột mới', 0.35,
        ['expand contract', 'cot moi', 'new column', 'khoa bang', 'table lock', 'rewrite']),
      kp('Dual-write to both columns and backfill old rows in small batches', 'Ghi song song vào cả hai cột và chuyển dữ liệu cũ theo từng lô nhỏ (backfill)', 0.35,
        ['dual write', 'ghi song song', 'backfill', 'batch', 'tung lo', 'trigger']),
      kp('Switch reads, then drop the old column in a later release; every step backward compatible with a rollback plan', 'Chuyển việc đọc sang cột mới, xoá cột cũ ở bản phát hành sau; mỗi bước tương thích ngược và có kế hoạch rollback', 0.3,
        ['tuong thich nguoc', 'backward compatible', 'rollback', 'drop column', 'replication lag', 'tung buoc']),
    ],
    followUps: [
      fu('Why must the application and the migration be deployed in separate steps?', 'Vì sao ứng dụng và migration phải được triển khai ở các bước riêng?', 3),
      fu('How do you know the backfill is not hurting production traffic?', 'Làm sao biết quá trình backfill không làm ảnh hưởng lưu lượng thật?', 2),
    ],
    answer: {
      en: 'Changing a column type in place rewrites the table and holds an ACCESS EXCLUSIVE lock, blocking traffic. Use expand-contract: (1) add a nullable new column; (2) deploy code that writes both columns (or a trigger); (3) backfill existing rows in small batches, throttled while watching locks, replication lag and latency; (4) verify, add constraints/indexes concurrently, and switch reads to the new column; (5) in a later release stop writing the old column and drop it. Each step is backward compatible, so the previous app version still works and rollback is possible.',
      vi: 'Đổi kiểu cột tại chỗ sẽ ghi lại cả bảng và giữ khoá ACCESS EXCLUSIVE, chặn mọi truy cập. Dùng expand-contract: (1) thêm cột mới cho phép null; (2) triển khai code ghi vào cả hai cột (hoặc dùng trigger); (3) backfill dòng cũ theo từng lô nhỏ, có giới hạn tốc độ, vừa làm vừa theo dõi khoá, độ trễ replication và độ trễ request; (4) kiểm tra, thêm ràng buộc/index theo kiểu CONCURRENTLY, rồi chuyển việc đọc sang cột mới; (5) ở bản phát hành sau thì ngừng ghi cột cũ và xoá nó. Mỗi bước đều tương thích ngược nên phiên bản ứng dụng trước vẫn chạy và có thể rollback.',
    },
  },

  // ───────────────────────────── QA · FRESHER ─────────────────────────────
  {
    code: 'QC-QA-FRESHER-01', role: 'QA_ENGINEER', level: 'FRESHER', tech: null, skills: ['TEST_CASE_DESIGN', 'ATTENTION_TO_DETAIL'],
    type: 'THEORY', difficulty: 1,
    en: 'What is the difference between a bug\'s severity and its priority? Give an example where they differ.',
    vi: 'Mức độ nghiêm trọng (severity) và độ ưu tiên (priority) của một bug khác nhau thế nào? Cho ví dụ hai thứ này khác nhau.',
    keyPoints: [
      kp('Severity is the technical impact on the system or user', 'Severity là mức ảnh hưởng kỹ thuật lên hệ thống hoặc người dùng', 0.35,
        ['muc anh huong', 'impact', 'crash', 'mat du lieu', 'sap ung dung', 'tac dong']),
      kp('Priority is how urgently the business needs it fixed', 'Priority là mức khẩn cấp cần sửa theo nhu cầu kinh doanh', 0.35,
        ['khan cap', 'urgency', 'kinh doanh', 'business', 'thu tu sua', 'gap']),
      kp('Example where they differ, e.g. a typo in the company name on the home page (low severity, high priority)', 'Ví dụ khác nhau, như sai chính tả tên công ty ở trang chủ (severity thấp, priority cao)', 0.3,
        ['chinh ta', 'typo', 'logo', 'trang chu', 'it nguoi dung', 'hiem gap']),
    ],
    followUps: [
      fu('Who decides the priority of a bug in your team?', 'Trong team, ai quyết định độ ưu tiên của một bug?', 2),
      fu('Give an example of a high-severity, low-priority bug.', 'Cho ví dụ một bug severity cao nhưng priority thấp.', 3),
    ],
    answer: {
      en: 'Severity describes how badly the defect affects the system (crash, data loss, wrong calculation vs cosmetic). Priority describes how soon it must be fixed, decided with the product owner based on business impact and release plans. A misspelled brand name on the home page is low severity but high priority; a crash in a rarely used admin export on an old browser can be high severity but low priority.',
      vi: 'Severity mô tả lỗi ảnh hưởng tới hệ thống nặng thế nào (sập ứng dụng, mất dữ liệu, tính sai, hay chỉ là hiển thị). Priority mô tả cần sửa sớm tới mức nào, quyết định cùng product owner dựa trên tác động kinh doanh và kế hoạch phát hành. Sai chính tả tên thương hiệu ở trang chủ là severity thấp nhưng priority cao; ứng dụng bị sập ở chức năng xuất báo cáo admin hiếm dùng trên trình duyệt cũ có thể là severity cao nhưng priority thấp.',
    },
  },
  {
    code: 'QC-QA-FRESHER-02', role: 'QA_ENGINEER', level: 'FRESHER', tech: null, skills: ['BOUNDARY_VALUE_ANALYSIS', 'TEST_CASE_DESIGN', 'BLACK_BOX_TESTING'],
    type: 'PRACTICAL', difficulty: 1,
    en: 'A sign-up form requires a password of 8 to 20 characters. Which test cases would you write?',
    vi: 'Form đăng ký yêu cầu mật khẩu dài từ 8 đến 20 ký tự. Bạn sẽ viết những test case nào?',
    keyPoints: [
      kp('Boundary values: 7, 8, 20 and 21 characters', 'Giá trị biên: 7, 8, 20 và 21 ký tự', 0.4,
        ['do dai toi thieu', 'do dai toi da', 'gia tri bien', 'boundary', 'bien duoi', 'bien tren', 'boundary value']),
      kp('Equivalence partitions: valid lengths, too short, too long, empty', 'Phân vùng tương đương: độ dài hợp lệ, quá ngắn, quá dài, để trống', 0.3,
        ['equivalence', 'phan vung', 'de trong', 'empty', 'qua ngan', 'qua dai']),
      kp('Other cases: spaces, special and Unicode characters, masking, error messages', 'Trường hợp khác: khoảng trắng, ký tự đặc biệt và Unicode, che mật khẩu, thông báo lỗi', 0.3,
        ['khoang trang', 'ky tu dac biet', 'special character', 'unicode', 'che mat khau', 'thong bao loi', 'copy paste']),
    ],
    followUps: [
      fu('Why are the values 7 and 21 more useful than 3 and 50?', 'Vì sao giá trị 7 và 21 hữu ích hơn 3 và 50?', 1),
      fu('How would these tests change if the rule also requires a digit?', 'Các test này thay đổi thế nào nếu quy tắc yêu cầu thêm ít nhất một chữ số?', 2),
    ],
    answer: {
      en: 'Use boundary value analysis: 7 (reject), 8 (accept), 20 (accept), 21 (reject), because off-by-one mistakes happen at the edges. Add equivalence partitions: a typical valid value such as 12 characters, empty input, very long input. Then edge cases: leading/trailing spaces, special and Unicode characters, pasted text, that the field is masked, the error message is clear, and the same rule is enforced on the server, not only in the UI.',
      vi: 'Dùng phân tích giá trị biên: 7 (từ chối), 8 (chấp nhận), 20 (chấp nhận), 21 (từ chối), vì lỗi lệch một đơn vị hay xảy ra ở biên. Thêm phân vùng tương đương: một giá trị hợp lệ điển hình như 12 ký tự, để trống, chuỗi rất dài. Rồi các trường hợp đặc biệt: khoảng trắng đầu/cuối, ký tự đặc biệt và Unicode, dán từ clipboard, ô nhập có che ký tự, thông báo lỗi rõ ràng, và quy tắc được kiểm cả ở server chứ không chỉ ở giao diện.',
    },
  },
  {
    code: 'QC-QA-FRESHER-03', role: 'QA_ENGINEER', level: 'FRESHER', tech: 'JIRA', skills: ['ATTENTION_TO_DETAIL', 'COMMUNICATION'],
    type: 'PRACTICAL', difficulty: 2,
    en: 'What makes a good bug report?',
    vi: 'Thế nào là một bug report tốt?',
    keyPoints: [
      kp('A clear title, exact steps to reproduce, expected versus actual result', 'Tiêu đề rõ ràng, các bước tái hiện chính xác, kết quả mong đợi so với kết quả thực tế', 0.4,
        ['steps to reproduce', 'cac buoc', 'tai hien', 'expected', 'actual', 'mong doi', 'thuc te']),
      kp('Environment details: browser/device, app version or build, test data, account', 'Thông tin môi trường: trình duyệt/thiết bị, phiên bản hoặc build, dữ liệu test, tài khoản', 0.3,
        ['moi truong', 'environment', 'trinh duyet', 'browser', 'version', 'build', 'thiet bi']),
      kp('Evidence and classification: screenshot or video, logs, severity', 'Bằng chứng và phân loại: ảnh chụp hoặc video, log, mức nghiêm trọng', 0.3,
        ['screenshot', 'anh chup', 'video', 'log', 'console', 'severity', 'muc nghiem trong']),
    ],
    followUps: [
      fu('A developer says "cannot reproduce". What do you do?', 'Lập trình viên nói "không tái hiện được". Bạn làm gì?', 2),
      fu('Should one report contain several bugs? Why?', 'Một report có nên chứa nhiều bug không? Vì sao?', 'DEEPEN'),
    ],
    answer: {
      en: 'One bug per report. A specific title (what fails, where), numbered steps from a known starting state, the expected and the actual result, and how often it happens. Include environment details (browser and version, device, build, test account and data), and attach evidence: screenshot or short video, console and network logs, request ids. Set severity and suggest priority. If the developer cannot reproduce it, compare environments and data together and add any missing condition.',
      vi: 'Mỗi report một bug. Tiêu đề cụ thể (lỗi gì, ở đâu), các bước đánh số từ trạng thái xuất phát rõ ràng, kết quả mong đợi và kết quả thực tế, tần suất xảy ra. Ghi thông tin môi trường (trình duyệt và phiên bản, thiết bị, build, tài khoản và dữ liệu test), đính kèm bằng chứng: ảnh chụp hoặc video ngắn, log console và network, request id. Đặt severity và đề xuất priority. Nếu lập trình viên không tái hiện được thì cùng so lại môi trường và dữ liệu, bổ sung điều kiện còn thiếu.',
    },
  },
  {
    code: 'QC-QA-FRESHER-04', role: 'QA_ENGINEER', level: 'FRESHER', tech: null, skills: ['SMOKE_TESTING', 'REGRESSION_TESTING'],
    type: 'THEORY', difficulty: 2,
    en: 'Explain smoke testing, retesting and regression testing.',
    vi: 'Giải thích smoke testing, retesting và regression testing.',
    keyPoints: [
      kp('Smoke testing: a quick check that the critical paths of a new build work before deeper testing', 'Smoke testing: kiểm tra nhanh các luồng quan trọng của build mới trước khi test sâu', 0.35,
        ['build moi', 'new build', 'luong quan trong', 'critical', 'kiem tra nhanh', 'sanity', 'fresh build', 'essential flow']),
      kp('Retesting: re-running the failed case to confirm the fix', 'Retesting: chạy lại đúng case đã lỗi để xác nhận đã sửa', 0.3,
        ['da sua', 'fixed', 'xac nhan', 'confirm', 'case loi', 'chay lai']),
      kp('Regression testing: checking that unchanged features still work after a change; a good candidate for automation', 'Regression testing: kiểm tra các chức năng không đổi vẫn chạy đúng sau thay đổi; rất nên tự động hoá', 0.35,
        ['khong bi anh huong', 'side effect', 'tu dong hoa', 'automation', 'chuc nang cu', 'hoi quy', 'automated', 'existing functionality']),
    ],
    followUps: [
      fu('If time is short, how do you choose what to include in a regression run?', 'Nếu thiếu thời gian, bạn chọn những gì để đưa vào đợt regression?', 3),
      fu('Who usually runs smoke tests and when?', 'Ai thường chạy smoke test và vào lúc nào?', 1),
    ],
    answer: {
      en: 'Smoke testing is a short check on a fresh build that the essential flows (log in, main transaction) work, so it is worth testing further. Retesting re-executes the specific test that failed to confirm the defect is fixed. Regression testing re-checks existing functionality that should not have changed, because fixes and new features often break other areas; it is repeated every release, so it is usually automated and prioritised by risk and recently changed areas.',
      vi: 'Smoke testing là kiểm tra ngắn trên build mới xem các luồng thiết yếu (đăng nhập, giao dịch chính) có chạy không, để biết có đáng test tiếp. Retesting là chạy lại đúng test đã fail để xác nhận lỗi đã được sửa. Regression testing là kiểm tra lại các chức năng có sẵn lẽ ra không đổi, vì bản sửa và tính năng mới hay làm hỏng chỗ khác; việc này lặp lại mỗi lần phát hành nên thường được tự động hoá và ưu tiên theo rủi ro và vùng mới thay đổi.',
    },
  },
  {
    code: 'QC-QA-FRESHER-05', role: 'QA_ENGINEER', level: 'FRESHER', tech: null, skills: ['BLACK_BOX_TESTING', 'WHITE_BOX_TESTING'],
    type: 'THEORY', difficulty: 2,
    en: 'What is the difference between black-box and white-box testing? Give an example of each.',
    vi: 'Kiểm thử hộp đen và hộp trắng khác nhau thế nào? Cho ví dụ mỗi loại.',
    keyPoints: [
      kp('Black-box testing checks behaviour against requirements without looking at the code', 'Hộp đen kiểm tra hành vi theo yêu cầu mà không nhìn vào code', 0.35,
        ['yeu cau', 'requirement', 'khong xem code', 'dau vao dau ra', 'input output', 'hanh vi']),
      kp('White-box testing uses the code structure, e.g. statement and branch coverage', 'Hộp trắng dựa vào cấu trúc code, ví dụ độ phủ câu lệnh và nhánh', 0.35,
        ['coverage', 'do phu', 'branch', 'nhanh', 'statement', 'cau truc code', 'logic ben trong']),
      kp('Concrete examples and who typically does each (testers vs developers)', 'Ví dụ cụ thể và ai thường làm mỗi loại (tester và lập trình viên)', 0.3,
        ['unit test', 'lap trinh vien', 'developer', 'tester', 'kiem thu vien']),
    ],
    followUps: [
      fu('Does 100% code coverage mean there are no bugs? Why?', '100% code coverage có nghĩa là không còn bug không? Vì sao?', 2),
      fu('What is grey-box testing?', 'Kiểm thử hộp xám là gì?', 'DEEPEN'),
    ],
    answer: {
      en: 'Black-box testing treats the system as a box: from the requirements, choose inputs and check outputs, e.g. testing a discount rule through the UI or API with boundary values. White-box testing looks inside: tests are designed so every statement or branch executes, e.g. a unit test covering the if/else paths of the discount function. Testers mostly do black-box, developers write white-box unit tests. Full coverage only shows code was executed, not that requirements are right or that edge cases are checked.',
      vi: 'Hộp đen coi hệ thống như một chiếc hộp: từ yêu cầu chọn đầu vào và kiểm tra đầu ra, ví dụ test quy tắc giảm giá qua giao diện hoặc API với các giá trị biên. Hộp trắng nhìn vào bên trong: thiết kế test sao cho mọi câu lệnh hoặc mọi nhánh đều được chạy, ví dụ unit test đi qua cả nhánh if/else của hàm tính giảm giá. Tester chủ yếu làm hộp đen, lập trình viên viết unit test hộp trắng. Độ phủ 100% chỉ cho biết code đã được chạy, không chứng minh yêu cầu đúng hay đã kiểm hết trường hợp biên.',
    },
  },

  // ───────────────────────────── QA · JUNIOR ─────────────────────────────
  {
    code: 'QC-QA-JUNIOR-01', role: 'QA_ENGINEER', level: 'JUNIOR', tech: 'SELENIUM', skills: ['SELENIUM', 'E2E_TESTING'],
    type: 'PRACTICAL', difficulty: 3,
    en: 'Your Selenium tests pass and fail randomly. What are the usual causes and how do you fix them?',
    vi: 'Các test Selenium của bạn lúc pass lúc fail ngẫu nhiên. Nguyên nhân thường gặp là gì và sửa thế nào?',
    keyPoints: [
      kp('Timing issues: use explicit waits for conditions instead of fixed sleeps', 'Vấn đề thời gian: dùng explicit wait theo điều kiện thay cho sleep cố định', 0.35,
        ['explicit wait', 'webdriverwait', 'expectedconditions', 'thread.sleep', 'sleep co dinh', 'cho dieu kien']),
      kp('Fragile locators: use stable ids or data-testid, organise with Page Objects', 'Locator dễ vỡ: dùng id hoặc data-testid ổn định, tổ chức bằng Page Object', 0.35,
        ['data testid', 'locator', 'xpath', 'page object', 'selector on dinh', 'css selector']),
      kp('Shared state: tests depending on order, data or environment; make them independent and reset data', 'Trạng thái dùng chung: test phụ thuộc thứ tự, dữ liệu hoặc môi trường; làm test độc lập và làm mới dữ liệu', 0.3,
        ['doc lap', 'independent', 'test data', 'du lieu test', 'thu tu chay', 'reset', 'moi truong']),
    ],
    followUps: [
      fu('Why is retrying failed tests automatically a dangerous fix?', 'Vì sao tự động chạy lại test fail là cách sửa nguy hiểm?', 'DEEPEN'),
      fu('How do you track which tests are flaky over time?', 'Bạn theo dõi test nào hay chập chờn theo thời gian như thế nào?', 'DEEPEN'),
    ],
    answer: {
      en: 'Most flakiness comes from timing: the script acts before the element is ready, so replace Thread.sleep with WebDriverWait and ExpectedConditions (visible, clickable, text present). Next are fragile locators such as long XPaths tied to layout; ask developers for data-testid attributes and keep locators in Page Objects. Finally, tests that share accounts or data, or depend on run order, interfere with each other: create data per test (via API), clean up, and run in isolated environments. Automatic retries hide real problems; quarantine and track flaky tests instead.',
      vi: 'Phần lớn test chập chờn do thời gian: script thao tác khi phần tử chưa sẵn sàng, nên thay Thread.sleep bằng WebDriverWait với ExpectedConditions (hiển thị, bấm được, có chữ). Tiếp theo là locator dễ vỡ như XPath dài phụ thuộc bố cục; nhờ lập trình viên thêm data-testid và gom locator vào Page Object. Cuối cùng là test dùng chung tài khoản, dữ liệu hoặc phụ thuộc thứ tự chạy nên ảnh hưởng nhau: tạo dữ liệu riêng cho từng test (qua API), dọn dẹp sau khi chạy, và chạy trong môi trường tách biệt. Tự động chạy lại che giấu lỗi thật; nên cách ly và theo dõi các test chập chờn.',
    },
  },
  {
    code: 'QC-QA-JUNIOR-02', role: 'QA_ENGINEER', level: 'JUNIOR', tech: null, skills: ['API_TESTING', 'POSTMAN', 'REST_API'],
    type: 'PRACTICAL', difficulty: 3,
    en: 'How do you test a REST API, for example with Postman?',
    vi: 'Bạn kiểm thử một REST API như thế nào, ví dụ bằng Postman?',
    keyPoints: [
      kp('Check status codes, response body schema and headers for valid requests', 'Kiểm tra mã trạng thái, cấu trúc body phản hồi và header với request hợp lệ', 0.35,
        ['status code', 'ma trang thai', 'schema', 'json schema', 'header', 'response body']),
      kp('Negative cases: invalid input, missing or expired token, accessing another user\'s data', 'Trường hợp âm: dữ liệu sai, thiếu hoặc hết hạn token, truy cập dữ liệu người khác', 0.35,
        ['negative', 'truong hop am', 'token het han', 'khong co quyen', 'du lieu nguoi khac', 'du lieu sai', 'thieu token']),
      kp('Use environment variables and request chaining; run collections in CI (Newman)', 'Dùng biến môi trường và nối request; chạy collection trong CI (Newman)', 0.3,
        ['bien moi truong', 'environment variable', 'collection', 'newman', 'chaining', 'pre request script']),
    ],
    followUps: [
      fu('How do you test that user A cannot read user B\'s orders?', 'Bạn kiểm tra rằng người dùng A không đọc được đơn hàng của người dùng B như thế nào?', 2),
      fu('What else besides correctness would you check for an API?', 'Ngoài tính đúng, bạn còn kiểm tra gì ở một API?', 'DEEPEN'),
    ],
    answer: {
      en: 'For each endpoint verify the happy path: status code, response time, headers and that the JSON matches the contract (schema assertions in Postman tests). Then negative cases: missing fields, wrong types, boundary values, missing/invalid/expired tokens (401), and authorisation by calling with user A\'s token on user B\'s resource (403/404). Store base URLs and tokens in environment variables, chain requests (create then read then delete), and run the collection with Newman in CI. Also consider idempotency, pagination, rate limits and performance.',
      vi: 'Với mỗi endpoint, kiểm luồng đúng: mã trạng thái, thời gian phản hồi, header, và JSON khớp hợp đồng (assert schema trong phần test của Postman). Sau đó là trường hợp âm: thiếu trường, sai kiểu, giá trị biên, thiếu/sai/hết hạn token (401), và phân quyền bằng cách dùng token của A gọi tài nguyên của B (403/404). Lưu base URL và token vào biến môi trường, nối các request (tạo rồi đọc rồi xoá), và chạy collection bằng Newman trong CI. Ngoài ra xét cả tính idempotent, phân trang, giới hạn tần suất và hiệu năng.',
    },
  },
  {
    code: 'QC-QA-JUNIOR-03', role: 'QA_ENGINEER', level: 'JUNIOR', tech: 'SELENIUM', skills: ['SELENIUM', 'DESIGN_PATTERN'],
    type: 'THEORY', difficulty: 3,
    en: 'What is the Page Object Model and why do test teams use it?',
    vi: 'Page Object Model là gì và vì sao các team kiểm thử dùng nó?',
    keyPoints: [
      kp('Each page or component has a class that holds its locators and user actions', 'Mỗi trang hoặc thành phần có một class chứa locator và các thao tác người dùng', 0.35,
        ['class', 'dong goi', 'encapsulat', 'locator', 'phuong thuc', 'method']),
      kp('Tests read like user steps and reuse the same actions', 'Test đọc giống các bước của người dùng và dùng lại được thao tác', 0.3,
        ['de doc', 'readable', 'tai su dung', 'reuse', 'buoc nguoi dung', 'ngon ngu nguoi dung', 'dung chung phuong thuc', 'user terms']),
      kp('When the UI changes you update one place, lowering maintenance cost', 'Khi giao diện đổi chỉ cần sửa một chỗ, giảm chi phí bảo trì', 0.35,
        ['bao tri', 'maintenance', 'mot cho', 'giao dien thay doi', 'ui thay doi', 'it sua', 'sua mot lan', 'fix it once']),
    ],
    followUps: [
      fu('Should assertions live inside page objects or in the tests? Why?', 'Lệnh assert nên đặt trong page object hay trong test? Vì sao?', 'DEEPEN'),
      fu('How would you model a component that appears on many pages, like a header?', 'Bạn mô hình hoá một thành phần xuất hiện trên nhiều trang, như header, như thế nào?', 1),
    ],
    answer: {
      en: 'In the Page Object Model each page (or reusable component) is a class that knows its locators and exposes actions like loginPage.login(user, pass) or cart.checkout(). Tests then describe behaviour in user terms instead of raw selectors, and many tests reuse the same methods. When a button\'s locator changes you fix it once in the page object, not in fifty tests. Keep assertions in tests so page objects stay reusable, and model shared parts such as a header as separate component objects.',
      vi: 'Trong Page Object Model, mỗi trang (hoặc thành phần dùng lại) là một class biết các locator của nó và cung cấp thao tác như loginPage.login(user, pass) hay cart.checkout(). Nhờ vậy test mô tả hành vi bằng ngôn ngữ người dùng thay cho selector thô, và nhiều test dùng chung phương thức. Khi locator của một nút đổi, chỉ sửa một lần trong page object thay vì năm mươi test. Nên giữ assert trong test để page object dễ dùng lại, và mô hình phần dùng chung như header thành đối tượng component riêng.',
    },
  },
  {
    code: 'QC-QA-JUNIOR-04', role: 'QA_ENGINEER', level: 'JUNIOR', tech: 'CYPRESS', skills: ['CYPRESS', 'E2E_TESTING'],
    type: 'PRACTICAL', difficulty: 3,
    en: 'In Cypress, how do you handle a test that depends on a slow or unstable backend?',
    vi: 'Trong Cypress, bạn xử lý một test phụ thuộc vào backend chậm hoặc không ổn định như thế nào?',
    keyPoints: [
      kp('Stub or mock network responses with cy.intercept and fixtures', 'Giả lập phản hồi mạng bằng cy.intercept và fixture', 0.35,
        ['cy.intercept', 'intercept', 'stub', 'mock', 'fixture', 'gia lap']),
      kp('Wait on network aliases and rely on retry-ability instead of fixed waits', 'Chờ theo alias của request và dựa vào cơ chế tự thử lại thay vì chờ cố định', 0.3,
        ['alias', 'retry ability', 'tu thu lai', 'cho co dinh', 'cy.wait', 'tu dong cho']),
      kp('Seed data via API or tasks, and keep a few true end-to-end tests against the real backend', 'Tạo dữ liệu qua API hoặc task, và vẫn giữ một ít test end-to-end chạy với backend thật', 0.35,
        ['cy.request', 'cy.task', 'seed', 'tao du lieu', 'backend that', 'real backend', 'contract test']),
    ],
    followUps: [
      fu('What is the risk if every test uses mocked responses?', 'Rủi ro là gì nếu mọi test đều dùng phản hồi giả lập?', 3),
      fu('How do you log in quickly in each test without going through the UI?', 'Làm sao đăng nhập nhanh trong mỗi test mà không phải đi qua giao diện?', 'DEEPEN'),
    ],
    answer: {
      en: 'For UI behaviour, intercept the API calls with cy.intercept and return fixtures, so tests are fast and deterministic, including error and slow-response cases (delay option). When a real call is needed, give it an alias (.as("getOrders")) and cy.wait("@getOrders") instead of cy.wait(5000); Cypress commands also retry assertions automatically. Prepare state through cy.request or cy.task (seed data, log in via API, cy.session) rather than clicking through the UI. Keep a small set of real end-to-end tests or contract tests so mocks do not drift from the real API.',
      vi: 'Để kiểm hành vi giao diện, chặn các lời gọi API bằng cy.intercept và trả về fixture, nhờ đó test nhanh và ổn định, kể cả trường hợp lỗi và phản hồi chậm (tuỳ chọn delay). Khi cần gọi thật, đặt alias (.as("getOrders")) rồi cy.wait("@getOrders") thay cho cy.wait(5000); lệnh của Cypress cũng tự thử lại assert. Chuẩn bị trạng thái bằng cy.request hoặc cy.task (tạo dữ liệu, đăng nhập qua API, cy.session) thay vì bấm qua giao diện. Giữ một nhóm nhỏ test end-to-end thật hoặc contract test để dữ liệu giả không lệch khỏi API thật.',
    },
  },
  {
    code: 'QC-QA-JUNIOR-05', role: 'QA_ENGINEER', level: 'JUNIOR', tech: null, skills: ['REGRESSION_TESTING', 'E2E_TESTING', 'UNIT_TEST'],
    type: 'PRACTICAL', difficulty: 3,
    en: 'How do you decide which test cases to automate first?',
    vi: 'Bạn quyết định test case nào nên tự động hoá trước như thế nào?',
    keyPoints: [
      kp('Automate high-value, stable, frequently repeated checks first (smoke and regression of critical flows)', 'Tự động hoá trước các kiểm tra giá trị cao, ổn định, lặp lại nhiều (smoke và regression của luồng quan trọng)', 0.35,
        ['lap lai', 'repetitive', 'on dinh', 'stable', 'luong quan trong', 'critical path', 'regression']),
      kp('Leave exploratory, one-off and fast-changing UI checks manual', 'Để thủ công các kiểm tra khám phá, làm một lần, hoặc giao diện thay đổi liên tục', 0.3,
        ['exploratory', 'kham pha', 'mot lan', 'thay doi lien tuc', 'thu cong', 'manual']),
      kp('Follow the test pyramid and weigh return on investment against maintenance cost', 'Theo kim tự tháp kiểm thử và cân nhắc lợi ích so với chi phí bảo trì', 0.35,
        ['pyramid', 'kim tu thap', 'roi', 'chi phi bao tri', 'unit', 'api test', 'loi ich']),
    ],
    followUps: [
      fu('Why should most automated tests be at the API or unit level rather than the UI?', 'Vì sao phần lớn test tự động nên ở tầng API hoặc unit thay vì giao diện?', 3),
      fu('How do you show the team that automation is paying off?', 'Bạn chứng minh với team rằng tự động hoá đang mang lại lợi ích như thế nào?', 'DEEPEN'),
    ],
    answer: {
      en: 'Start with checks that run often and protect the most value: smoke and regression tests of critical flows (login, checkout), data-driven cases with many input combinations, and stable features. Skip or postpone UI that is still changing, one-off checks and exploratory testing, which needs human judgment. Follow the test pyramid: many fast unit and API tests, fewer UI end-to-end tests, because UI tests are slow and brittle. Estimate ROI as time saved per run times runs, minus the cost of writing and maintaining the tests, and track it.',
      vi: 'Bắt đầu với các kiểm tra chạy thường xuyên và bảo vệ giá trị lớn nhất: smoke và regression của luồng quan trọng (đăng nhập, thanh toán), các case chạy theo dữ liệu với nhiều tổ hợp đầu vào, và tính năng đã ổn định. Bỏ qua hoặc để sau phần giao diện còn đang đổi, kiểm tra chỉ làm một lần và kiểm thử khám phá vốn cần con người phán đoán. Theo kim tự tháp kiểm thử: nhiều unit test và API test nhanh, ít test end-to-end qua giao diện vì chúng chậm và dễ vỡ. Ước tính lợi ích bằng thời gian tiết kiệm mỗi lần chạy nhân số lần chạy, trừ chi phí viết và bảo trì test, và theo dõi con số này.',
    },
  },

  // ───────────────────────────── QA · SENIOR ─────────────────────────────
  {
    code: 'QC-QA-SENIOR-01', role: 'QA_ENGINEER', level: 'SENIOR', tech: null, skills: ['TEST_CASE_DESIGN', 'API_TESTING', 'SECURITY'],
    type: 'SYSTEM_DESIGN', difficulty: 4,
    en: 'Design a test strategy for a new online payment feature.',
    vi: 'Hãy xây dựng chiến lược kiểm thử cho một tính năng thanh toán trực tuyến mới.',
    keyPoints: [
      kp('Risk-based scope: money flows and edge cases such as refunds, double charges, currency, timeouts', 'Phạm vi theo rủi ro: luồng tiền và trường hợp biên như hoàn tiền, trừ tiền hai lần, tiền tệ, timeout', 0.35,
        ['rui ro', 'risk', 'hoan tien', 'refund', 'tru tien hai lan', 'double charge', 'timeout', 'tien te']),
      kp('Test levels and types: unit, API, end-to-end, contract tests with the provider sandbox, security and performance', 'Các tầng và loại test: unit, API, end-to-end, contract test với sandbox của nhà cung cấp, bảo mật và hiệu năng', 0.35,
        ['sandbox', 'contract test', 'e2e', 'end to end', 'bao mat', 'hieu nang', 'pci', 'webhook']),
      kp('Entry/exit criteria, environments and test data, plus monitoring after release', 'Tiêu chí bắt đầu/kết thúc, môi trường và dữ liệu test, cùng giám sát sau phát hành', 0.3,
        ['exit criteria', 'tieu chi', 'test data', 'du lieu test', 'staging', 'monitoring', 'giam sat']),
    ],
    followUps: [
      fu('How do you test what happens when the payment provider\'s webhook arrives twice or late?', 'Bạn kiểm thử thế nào khi webhook của nhà cung cấp thanh toán tới hai lần hoặc tới muộn?', 1),
      fu('What would make you block the release?', 'Điều gì khiến bạn chặn việc phát hành?', 3),
    ],
    answer: {
      en: 'Start from risks: wrong amounts, double charges, lost payments, refunds, currency rounding, network timeouts and duplicate or late webhooks, plus security (card data never stored, PCI scope) and fraud limits. Map them to levels: unit tests for calculations, API tests for the payment service including idempotency and webhook handling, contract tests against the provider sandbox, a few end-to-end checkout tests, plus security and load tests. Define test data (sandbox cards for success/decline/3DS), environments, entry/exit criteria (no open critical bugs, reconciliation report matches), and post-release monitoring of payment success rate with alerts.',
      vi: 'Bắt đầu từ rủi ro: sai số tiền, trừ tiền hai lần, mất giao dịch, hoàn tiền, làm tròn tiền tệ, timeout mạng, webhook tới trùng hoặc muộn; cộng thêm bảo mật (không bao giờ lưu dữ liệu thẻ, phạm vi PCI) và giới hạn chống gian lận. Ánh xạ vào các tầng: unit test cho phép tính, API test cho dịch vụ thanh toán gồm cả idempotency và xử lý webhook, contract test với sandbox của nhà cung cấp, một ít test end-to-end luồng thanh toán, cộng test bảo mật và test tải. Xác định dữ liệu test (thẻ sandbox cho thành công/từ chối/3DS), môi trường, tiêu chí bắt đầu/kết thúc (không còn bug nghiêm trọng, báo cáo đối soát khớp), và giám sát tỷ lệ thanh toán thành công sau phát hành kèm cảnh báo.',
    },
  },
  {
    code: 'QC-QA-SENIOR-02', role: 'QA_ENGINEER', level: 'SENIOR', tech: null, skills: ['CI_CD', 'E2E_TESTING'],
    type: 'SCENARIO', difficulty: 4,
    en: 'The end-to-end suite in CI takes 90 minutes and is blocking releases. What do you do?',
    vi: 'Bộ test end-to-end trong CI chạy mất 90 phút và đang chặn việc phát hành. Bạn làm gì?',
    keyPoints: [
      kp('Measure: find slow and flaky tests, quarantine flaky ones, push checks down to API/unit level', 'Đo đạc: tìm test chậm và test chập chờn, cách ly test chập chờn, chuyển bớt kiểm tra xuống tầng API/unit', 0.35,
        ['flaky', 'chap chon', 'quarantine', 'cach ly', 'test cham', 'api level', 'xuong tang duoi']),
      kp('Run in parallel or shard; run a smoke subset on each pull request and the full suite nightly', 'Chạy song song hoặc chia nhỏ; chạy nhóm smoke cho mỗi pull request, toàn bộ chạy hằng đêm', 0.35,
        ['song song', 'parallel', 'shard', 'nightly', 'hang dem', 'smoke', 'tag']),
      kp('Faster setup: create data through APIs, reuse sessions, containerised environments', 'Chuẩn bị nhanh hơn: tạo dữ liệu qua API, dùng lại phiên đăng nhập, môi trường chạy bằng container', 0.3,
        ['docker', 'container', 'tao du lieu qua api', 'reuse session', 'cache', 'setup nhanh']),
    ],
    followUps: [
      fu('How do you choose which tests run on every pull request?', 'Bạn chọn những test nào chạy ở mỗi pull request như thế nào?', 2),
      fu('Who owns a quarantined test, and when does it come back?', 'Ai chịu trách nhiệm với một test bị cách ly, và khi nào nó được đưa trở lại?', 1),
    ],
    answer: {
      en: 'Get data first: duration per test and failure history. Quarantine flaky tests with an owner and a deadline so they stop blocking, and delete or rewrite slow UI tests that only check logic, moving that coverage to API or unit tests. Split the remaining suite across parallel workers (sharding by duration) and select by risk: a fast smoke set tagged for every PR, the full suite nightly or before release. Speed up each test by seeding data through APIs, logging in programmatically and running services in containers. Track the suite duration as a team metric.',
      vi: 'Trước hết lấy số liệu: thời gian từng test và lịch sử fail. Cách ly các test chập chờn, giao cho người phụ trách và hạn sửa, để chúng không chặn phát hành; xoá hoặc viết lại các test giao diện chậm mà thực ra chỉ kiểm logic, chuyển phần kiểm tra đó xuống API hoặc unit test. Chia phần còn lại cho nhiều worker chạy song song (chia theo thời gian chạy) và chọn theo rủi ro: một nhóm smoke nhanh được gắn tag chạy ở mỗi PR, toàn bộ chạy hằng đêm hoặc trước khi phát hành. Tăng tốc từng test bằng cách tạo dữ liệu qua API, đăng nhập bằng code và chạy các dịch vụ trong container. Theo dõi thời gian chạy bộ test như một chỉ số chung của team.',
    },
  },
  {
    code: 'QC-QA-SENIOR-03', role: 'QA_ENGINEER', level: 'SENIOR', tech: null, skills: ['PERFORMANCE_TESTING', 'JMETER'],
    type: 'SCENARIO', difficulty: 4,
    en: 'How would you plan a performance test for an API that must handle 1,000 requests per second?',
    vi: 'Bạn lên kế hoạch kiểm thử hiệu năng cho một API phải chịu được 1.000 request mỗi giây như thế nào?',
    keyPoints: [
      kp('Define measurable goals: throughput, p95/p99 latency, error rate, resource limits', 'Xác định mục tiêu đo được: thông lượng, độ trễ p95/p99, tỷ lệ lỗi, giới hạn tài nguyên', 0.35,
        ['sla', 'p95', 'p99', 'latency', 'do tre', 'throughput', 'ty le loi', 'error rate']),
      kp('Test types with realistic data and a production-like environment: load, stress, spike, soak', 'Các loại test với dữ liệu thực tế và môi trường giống production: load, stress, spike, soak', 0.35,
        ['load test', 'stress test', 'spike', 'soak', 'endurance', 'du lieu thuc te', 'giong production']),
      kp('Tools and monitoring together: JMeter/k6/Gatling plus server metrics to find the bottleneck', 'Kết hợp công cụ và giám sát: JMeter/k6/Gatling cùng chỉ số server để tìm điểm nghẽn', 0.3,
        ['jmeter', 'grafana k6', 'gatling', 'cpu', 'bo nho', 'memory', 'diem nghen', 'bottleneck', 'apm']),
    ],
    followUps: [
      fu('Why is average response time a misleading metric?', 'Vì sao thời gian phản hồi trung bình là chỉ số dễ gây hiểu nhầm?', 1),
      fu('The test machine itself hits 100% CPU. What does that mean for your results?', 'Chính máy chạy test bị 100% CPU. Điều đó ảnh hưởng gì tới kết quả?', 3),
    ],
    answer: {
      en: 'Agree on targets first, e.g. 1,000 RPS sustained with p95 < 300 ms and < 0.1% errors. Model a realistic mix of endpoints and data (think time, cache hit rates, payload sizes) and run in an environment sized like production. Run a load test at target, a stress test beyond it to find the breaking point, a spike test for sudden bursts and a soak test for hours to reveal memory leaks or connection exhaustion. Use k6, JMeter or Gatling from enough load generators (watch their CPU), and correlate with server metrics (CPU, memory, DB pool, GC) to locate bottlenecks. Report percentiles, not averages.',
      vi: 'Thống nhất mục tiêu trước, ví dụ duy trì 1.000 RPS với p95 < 300 ms và lỗi < 0,1%. Mô phỏng tỷ lệ endpoint và dữ liệu sát thực tế (thời gian nghỉ giữa thao tác, tỷ lệ trúng cache, kích thước payload) và chạy trong môi trường có cấu hình giống production. Chạy load test đúng mức mục tiêu, stress test vượt mức để tìm điểm gãy, spike test cho lưu lượng tăng đột ngột, và soak test trong nhiều giờ để lộ rò bộ nhớ hoặc cạn kết nối. Dùng k6, JMeter hoặc Gatling với đủ máy tạo tải (theo dõi CPU của chúng), và đối chiếu với chỉ số server (CPU, bộ nhớ, pool DB, GC) để tìm điểm nghẽn. Báo cáo theo phân vị, không dùng trung bình.',
    },
  },
  {
    code: 'QC-QA-SENIOR-04', role: 'QA_ENGINEER', level: 'SENIOR', tech: null, skills: ['REGRESSION_TESTING', 'COMMUNICATION', 'PROBLEM_SOLVING'],
    type: 'SCENARIO', difficulty: 4,
    en: 'A critical bug reached production. How do you respond, and how do you prevent it from happening again?',
    vi: 'Một bug nghiêm trọng đã lọt lên production. Bạn phản ứng thế nào, và làm gì để không lặp lại?',
    keyPoints: [
      kp('Respond: assess impact, reproduce, coordinate a hotfix or rollback, communicate status', 'Phản ứng: đánh giá ảnh hưởng, tái hiện, phối hợp hotfix hoặc rollback, thông báo tình trạng', 0.35,
        ['hotfix', 'rollback', 'tai hien', 'reproduce', 'thong bao', 'communicat', 'danh gia anh huong']),
      kp('Find the root cause in a blameless post-mortem (for example 5 Whys)', 'Tìm nguyên nhân gốc trong buổi post-mortem không đổ lỗi (ví dụ 5 Whys)', 0.35,
        ['root cause', 'nguyen nhan goc', 'post mortem', 'postmortem', 'five whys', 'blameless', 'khong do loi']),
      kp('Prevent: add a regression test, improve reviews, checks and production monitoring', 'Phòng ngừa: thêm regression test, cải thiện review, quy trình kiểm tra và giám sát production', 0.3,
        ['regression test', 'monitoring', 'giam sat', 'alert', 'canh bao', 'checklist', 'quy trinh']),
    ],
    followUps: [
      fu('Why should the post-mortem avoid blaming the tester who missed the bug?', 'Vì sao buổi post-mortem không nên đổ lỗi cho tester đã bỏ sót bug?', 2),
      fu('How do you verify the hotfix safely when there is pressure to release fast?', 'Bạn kiểm tra bản hotfix an toàn thế nào khi bị áp lực phát hành nhanh?', 1),
    ],
    answer: {
      en: 'First limit the damage: confirm the scope and impact with logs and monitoring, reproduce it, and decide with the team between rollback, feature flag off or hotfix; test the fix with a focused regression around the change and keep stakeholders updated. Afterwards run a blameless post-mortem: timeline, why it happened and why it was not caught (missing requirement, untested environment, no test data), using 5 Whys. Turn findings into actions: an automated regression test for that case, review or checklist changes, better alerts so it is detected earlier, and track the actions to completion.',
      vi: 'Trước hết hạn chế thiệt hại: xác nhận phạm vi và mức ảnh hưởng bằng log và giám sát, tái hiện lỗi, cùng team quyết định rollback, tắt feature flag hay hotfix; kiểm tra bản sửa bằng regression tập trung quanh phần thay đổi và cập nhật tình hình cho các bên liên quan. Sau đó tổ chức post-mortem không đổ lỗi: dòng thời gian, vì sao lỗi xảy ra và vì sao không bắt được (thiếu yêu cầu, môi trường chưa được test, thiếu dữ liệu test), dùng 5 Whys. Biến kết luận thành hành động: thêm regression test tự động cho trường hợp đó, sửa quy trình review hoặc checklist, cảnh báo tốt hơn để phát hiện sớm, và theo dõi tới khi các hành động hoàn tất.',
    },
  },
  {
    code: 'QC-QA-SENIOR-05', role: 'QA_ENGINEER', level: 'SENIOR', tech: null, skills: ['CI_CD', 'BDD', 'LEADERSHIP'],
    type: 'SYSTEM_DESIGN', difficulty: 5,
    en: 'How do you measure and improve product quality beyond counting bugs?',
    vi: 'Ngoài việc đếm số bug, bạn đo và cải thiện chất lượng sản phẩm như thế nào?',
    keyPoints: [
      kp('Outcome metrics: escaped defects, change failure rate, mean time to recovery, coverage trends', 'Chỉ số kết quả: lỗi lọt ra production, tỷ lệ thay đổi gây lỗi, thời gian khôi phục trung bình, xu hướng độ phủ', 0.35,
        ['escaped defect', 'loi lot', 'change failure rate', 'mttr', 'thoi gian khoi phuc', 'dora', 'defect density']),
      kp('Shift-left: review requirements early, design for testability, developers write tests', 'Shift-left: review yêu cầu sớm, thiết kế dễ kiểm thử, lập trình viên tự viết test', 0.35,
        ['shift left', 'review yeu cau', 'testability', 'de kiem thu', 'three amigos', 'bdd', 'som hon']),
      kp('Feedback loops: production monitoring, user feedback, shared quality goals reviewed regularly', 'Vòng phản hồi: giám sát production, phản hồi người dùng, mục tiêu chất lượng chung được xem lại định kỳ', 0.3,
        ['giam sat production', 'user feedback', 'phan hoi nguoi dung', 'okr', 'dashboard', 'muc tieu chung', 'retro']),
    ],
    followUps: [
      fu('Why can rewarding testers for the number of bugs found backfire?', 'Vì sao thưởng tester theo số bug tìm được có thể phản tác dụng?', 1),
      fu('How would you introduce "three amigos" sessions to a team that never did them?', 'Bạn giới thiệu buổi "three amigos" cho một team chưa từng làm như thế nào?', 2),
    ],
    answer: {
      en: 'Bug counts depend on how hard people look, so measure outcomes: defects escaping to production and their severity, change failure rate and mean time to recovery (DORA), customer-reported incidents, and trends rather than absolute coverage numbers. Improve by shifting left: three amigos or BDD sessions to clarify acceptance criteria before coding, designing for testability, developers owning unit and API tests while testers focus on risk and exploration. Close the loop with production monitoring, error budgets and user feedback, and review a small set of quality goals in retrospectives.',
      vi: 'Số bug phụ thuộc vào việc người ta tìm kỹ tới đâu, nên hãy đo kết quả: lỗi lọt ra production và mức nghiêm trọng của chúng, tỷ lệ thay đổi gây lỗi và thời gian khôi phục trung bình (DORA), sự cố do khách hàng báo, và xu hướng thay vì con số độ phủ tuyệt đối. Cải thiện bằng shift-left: buổi three amigos hoặc BDD để làm rõ tiêu chí chấp nhận trước khi code, thiết kế dễ kiểm thử, lập trình viên chịu trách nhiệm unit test và API test còn tester tập trung vào rủi ro và kiểm thử khám phá. Khép vòng bằng giám sát production, error budget và phản hồi người dùng, và xem lại một vài mục tiêu chất lượng trong buổi retro.',
    },
  },
];

// F-01 (30/11/2026): gop "phat bieu sai hay gap" (file rieng de duyet rieng) vao tung y chinh.
export const CURATED_QUESTIONS: CuratedQuestion[] = RAW_CURATED_QUESTIONS.map((q) => ({
  ...q,
  keyPoints: q.keyPoints.map((point, index) => ({ ...point, misconceptions: CURATED_MISCONCEPTIONS[q.code]?.[index] ?? [] })),
}));

// Cau mo dau (giai doan OPENING / DISCOVERY): dung cho moi vi tri va cap do.
// Y chinh chung cho cau mo dau (DISCOVERY). Alias trung chu trong cau hoi bi AnswerAssessor bo qua (H1),
// nen moi y co nhieu alias de cau nao cung con alias dung duoc (test question-bank-curated kiem).
export const DISCOVERY_KEY_POINTS: CuratedKeyPoint[] = [
  { en: 'Answers with a specific, concrete situation (not a generic statement)', vi: 'Trả lời bằng tình huống cụ thể, rõ ràng (không nói chung chung)', weight: 0.4,
    aliases: ['du an', 'project', 'cong ty', 'khach hang', 'nam ngoai', 'last year', 'san pham', 'cu the',
      // F-07 (03/12/2026): cach noi cua sinh vien / fresher.
      'do an', 'do an tot nghiep', 'bai tap lon', 'thuc tap', 'internship', 'graduation project'] },
  { en: 'States their own role and decisions separately from the team\'s', vi: 'Nói rõ vai trò và quyết định của bản thân, tách khỏi phần của cả team', weight: 0.3,
    aliases: ['toi da', 'toi chiu trach nhiem', 'phan cua toi', 'i was responsible', 'my role', 'i decided',
      // F-07: xung "em", "minh" thay vi "toi".
      'em phu trach', 'toi phu trach', 'minh phu trach', 'phan em lam', 'phan minh lam', 'em chiu trach nhiem', 'vai tro cua em', 'em da', 'minh da', 'i built', 'i implemented', 'i was in charge'] },
  { en: 'Reflects on the outcome or lesson learned', vi: 'Có nhìn lại kết quả hoặc bài học rút ra', weight: 0.3,
    aliases: ['bai hoc', 'lesson', 'ket qua', 'outcome', 'neu lam lai', 'rut kinh nghiem',
      // F-07: ket qua do duoc / dieu hoc duoc theo cach noi cua sinh vien.
      'giam tu', 'tang tu', 'em hoc duoc', 'minh hoc duoc', 'em rut ra', 'nho do', 'i learned', 'reduced from'] },
];

export const DISCOVERY_QUESTIONS: Array<{ en: string; vi: string }> = [
  { en: "Tell me about a recent project you're proud of and your specific role in it.", vi: 'Hãy kể về một dự án gần đây bạn tự hào và vai trò cụ thể của bạn trong đó.' },
  { en: 'Walk me through your resume — which experience is most relevant to this role?', vi: 'Hãy trình bày qua CV của bạn — kinh nghiệm nào liên quan nhất tới vị trí này?' },
  { en: "What's a technical decision you made recently that you'd make differently today?", vi: 'Một quyết định kỹ thuật gần đây mà hôm nay bạn sẽ làm khác đi là gì?' },
  { en: "What's the hardest bug you've debugged recently?", vi: 'Lỗi (bug) khó nhất bạn từng debug gần đây là gì?' },
  { en: "How do you usually approach estimating a task you've never done before?", vi: 'Bạn thường ước lượng thời gian cho một việc chưa từng làm trước đó như thế nào?' },
  { en: "What do you do when you're blocked waiting on another team?", vi: 'Bạn làm gì khi bị chặn tiến độ do phải chờ một team khác?' },
  { en: 'Where do you want your technical skills to be in two years?', vi: 'Bạn muốn kỹ năng kỹ thuật của mình đạt đến đâu trong hai năm tới?' },
];
