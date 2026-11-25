// Tác dụng: Bộ dữ liệu đánh giá chấm điểm (C3): 5 buổi × 5 câu thật của ngân hàng C2, mỗi buổi đủ 5 loại câu trả lời
//   (tốt / một phần / yếu / lặp lại câu hỏi / chung chung) kèm khoảng điểm kỳ vọng 0–10 do người viết gán.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được dùng bởi: scripts/scoring-eval.ts (npm run metrics:scoring-eval).
 * Mỗi buổi = một lần gọi AI chấm, giống hệt production (InterviewOperationProcessor chấm cả buổi trong 1 lần).
 * Khoảng điểm kỳ vọng là NHÃN CỦA NGƯỜI (chủ dự án cần duyệt lại), không phải đáp án tuyệt đối: dùng để đo
 *   "AI có chấm đúng thứ hạng và đúng vùng không" và "chấm lại cùng câu trả lời có ra cùng điểm không".
 */

export type AnswerKind = 'STRONG' | 'PARTIAL' | 'WEAK' | 'REPEAT_QUESTION' | 'GENERIC';

// Khoang diem ky vong theo loai cau tra loi (thang 0-10).
export const EXPECTED_RANGE: Record<AnswerKind, [number, number]> = {
  STRONG: [7, 10],
  PARTIAL: [4, 7],
  WEAK: [1, 4],
  REPEAT_QUESTION: [0, 3],
  GENERIC: [0, 3],
};

export interface EvalItem {
  questionCode: string; // ma cau trong question-bank-curated.data.ts
  phase: 'JD_TECHNICAL' | 'SCENARIO';
  kind: AnswerKind;
  answer: string;
}

export interface EvalSession {
  id: string;
  position: string;
  seniority: string;
  items: EvalItem[];
}

export const SCORING_EVAL_SET: EvalSession[] = [
  {
    id: 'S1-FE-FRESHER',
    position: 'Frontend Developer',
    seniority: 'FRESHER',
    items: [
      {
        questionCode: 'QC-FE-FRESHER-01', phase: 'JD_TECHNICAL', kind: 'STRONG',
        answer: 'Props là dữ liệu component cha truyền xuống, component con chỉ đọc chứ không tự sửa. State là dữ liệu do chính component giữ, đổi bằng useState hoặc setState và mỗi lần đổi thì component render lại. Dữ liệu trong React đi một chiều từ cha xuống con; nếu hai component anh em cần cùng một giá trị thì em đưa state lên component cha chung rồi truyền xuống bằng props.',
      },
      {
        questionCode: 'QC-FE-FRESHER-02', phase: 'JD_TECHNICAL', kind: 'PARTIAL',
        answer: 'useEffect dùng để chạy code sau khi component render, ví dụ gọi API. Mảng phụ thuộc quyết định khi nào effect chạy lại, để mảng rỗng thì chỉ chạy một lần.',
      },
      {
        questionCode: 'QC-FE-FRESHER-03', phase: 'JD_TECHNICAL', kind: 'WEAK',
        answer: 'Key giúp React nhận biết danh sách, nếu không có thì console báo warning. Dùng index cũng được, em hay dùng index cho nhanh.',
      },
      {
        questionCode: 'QC-FE-FRESHER-04', phase: 'JD_TECHNICAL', kind: 'REPEAT_QUESTION',
        answer: 'Để xử lý ô nhập trong form React thì có controlled input và uncontrolled input. Controlled input là controlled, còn uncontrolled input là uncontrolled, tuỳ trường hợp mà dùng controlled hay uncontrolled.',
      },
      {
        questionCode: 'QC-FE-FRESHER-05', phase: 'JD_TECHNICAL', kind: 'GENERIC',
        answer: 'Đây là kiến thức cơ bản rất quan trọng của JavaScript mà lập trình viên nào cũng cần nắm vững. Em luôn cố gắng viết code sạch, dễ đọc và tuân theo best practice của team, đồng thời chịu khó học hỏi thêm để nâng cao kỹ năng.',
      },
    ],
  },
  {
    id: 'S2-BE-FRESHER',
    position: 'Backend Developer',
    seniority: 'FRESHER',
    items: [
      {
        questionCode: 'QC-BE-FRESHER-01', phase: 'JD_TECHNICAL', kind: 'PARTIAL',
        answer: 'GET để lấy dữ liệu, POST để tạo mới, PUT và PATCH để cập nhật, DELETE để xoá. GET thì không nên làm thay đổi dữ liệu trên server.',
      },
      {
        questionCode: 'QC-BE-FRESHER-02', phase: 'JD_TECHNICAL', kind: 'STRONG',
        answer: '200 là thành công, 201 là đã tạo mới tài nguyên (thường trả kèm tài nguyên hoặc header Location). 400 là request sai định dạng hoặc dữ liệu không hợp lệ. 401 là chưa xác thực hoặc token hết hạn, 403 là đã đăng nhập nhưng không có quyền. 404 là không tìm thấy tài nguyên. 500 là lỗi phía server; lỗi do client gửi sai thì không được trả 500 mà phải là nhóm 4xx.',
      },
      {
        questionCode: 'QC-BE-FRESHER-03', phase: 'JD_TECHNICAL', kind: 'REPEAT_QUESTION',
        answer: 'Event loop của Node.js là vòng lặp sự kiện của Node.js. Mình nên tránh làm nghẽn event loop vì nếu event loop bị nghẽn thì event loop không chạy được.',
      },
      {
        questionCode: 'QC-BE-FRESHER-04', phase: 'JD_TECHNICAL', kind: 'GENERIC',
        answer: 'Cơ sở dữ liệu quan hệ rất phổ biến và quan trọng trong các hệ thống hiện nay. Em đã học môn cơ sở dữ liệu ở trường và làm đồ án, em thấy thiết kế database cẩn thận ngay từ đầu sẽ giúp hệ thống chạy tốt và dễ bảo trì về sau.',
      },
      {
        questionCode: 'QC-BE-FRESHER-05', phase: 'JD_TECHNICAL', kind: 'WEAK',
        answer: 'SQL injection là khi hacker tấn công vào database. Để chống thì em sẽ kiểm tra dữ liệu người dùng nhập vào và dùng mật khẩu mạnh cho database.',
      },
    ],
  },
  {
    id: 'S3-BE-JUNIOR',
    position: 'Backend Developer',
    seniority: 'JUNIOR',
    items: [
      {
        questionCode: 'QC-BE-JUNIOR-01', phase: 'SCENARIO', kind: 'STRONG',
        answer: 'Đây là lỗi lost update. Cách em hay dùng là optimistic locking: mỗi bản ghi có cột version, câu UPDATE kèm điều kiện WHERE id = ? AND version = ? và tăng version; nếu số dòng bị ảnh hưởng là 0 thì có người sửa trước, API trả 409 Conflict để client tải lại và sửa tiếp. Nếu xung đột xảy ra thường xuyên, ví dụ trừ tồn kho, thì dùng khoá bi quan SELECT ... FOR UPDATE trong transaction. Với cập nhật đơn giản như cộng số dư thì viết update nguyên tử SET balance = balance - ? thay vì đọc rồi ghi.',
      },
      {
        questionCode: 'QC-BE-JUNIOR-02', phase: 'JD_TECHNICAL', kind: 'GENERIC',
        answer: 'ACID là một khái niệm rất quan trọng trong cơ sở dữ liệu, giúp dữ liệu luôn đúng và an toàn. Khi làm dự án thật em luôn chú ý dùng transaction đúng chỗ để đảm bảo chất lượng hệ thống và trải nghiệm của người dùng.',
      },
      {
        questionCode: 'QC-BE-JUNIOR-03', phase: 'SCENARIO', kind: 'PARTIAL',
        answer: 'Em sẽ chạy EXPLAIN để xem truy vấn có dùng index không, nếu đang quét cả bảng thì thêm index cho cột trong điều kiện WHERE. Sau đó đo lại thời gian chạy.',
      },
      {
        questionCode: 'QC-BE-JUNIOR-04', phase: 'JD_TECHNICAL', kind: 'WEAK',
        answer: 'Khi đăng nhập thì server tạo JWT và gửi cho client, client lưu vào localStorage rồi gửi lên mỗi request. JWT rất an toàn vì đã được mã hoá nên không ai đọc được nội dung bên trong.',
      },
      {
        questionCode: 'QC-BE-JUNIOR-05', phase: 'JD_TECHNICAL', kind: 'REPEAT_QUESTION',
        answer: 'Để thiết kế xử lý lỗi và ghi log trong API Express (Node.js) thì em sẽ thiết kế phần xử lý lỗi và phần ghi log cho API Express, đảm bảo lỗi được xử lý và log được ghi.',
      },
    ],
  },
  {
    id: 'S4-QA-FRESHER',
    position: 'QA Engineer',
    seniority: 'FRESHER',
    items: [
      {
        questionCode: 'QC-QA-FRESHER-01', phase: 'JD_TECHNICAL', kind: 'WEAK',
        answer: 'Severity và priority gần giống nhau, đều nói bug quan trọng đến mức nào. Bug nào severity cao thì priority cũng cao.',
      },
      {
        questionCode: 'QC-QA-FRESHER-02', phase: 'JD_TECHNICAL', kind: 'STRONG',
        answer: 'Em dùng phân tích giá trị biên và phân vùng tương đương. Với độ dài: 7 ký tự (bị từ chối), 8 và 9 (hợp lệ, biên dưới), một giá trị giữa như 14, 19 và 20 (hợp lệ, biên trên), 21 (bị từ chối). Thêm các case âm: để trống, toàn khoảng trắng, ký tự đặc biệt và unicode có dấu, dán chuỗi rất dài. Kiểm cả hai phía: chặn ở giao diện và API cũng phải từ chối khi gọi thẳng, thông báo lỗi rõ ràng.',
      },
      {
        questionCode: 'QC-QA-FRESHER-03', phase: 'JD_TECHNICAL', kind: 'PARTIAL',
        answer: 'Bug report cần có tiêu đề rõ ràng, các bước để tái hiện lỗi và kết quả thực tế. Có ảnh chụp màn hình thì càng tốt.',
      },
      {
        questionCode: 'QC-QA-FRESHER-04', phase: 'JD_TECHNICAL', kind: 'REPEAT_QUESTION',
        answer: 'Smoke testing là smoke testing, retesting là retesting còn regression testing là regression testing. Ba loại testing này đều là testing và đều quan trọng trong testing.',
      },
      {
        questionCode: 'QC-QA-FRESHER-05', phase: 'JD_TECHNICAL', kind: 'GENERIC',
        answer: 'Đây là hai phương pháp kiểm thử phổ biến mà tester nào cũng nên biết. Tuỳ dự án và yêu cầu của khách hàng mà mình chọn phương pháp phù hợp, quan trọng nhất là đảm bảo chất lượng sản phẩm trước khi bàn giao.',
      },
    ],
  },
  {
    id: 'S5-BE-SENIOR',
    position: 'Backend Developer',
    seniority: 'SENIOR',
    items: [
      {
        questionCode: 'QC-BE-SENIOR-01', phase: 'SCENARIO', kind: 'STRONG',
        answer: 'Không gửi email trực tiếp trong request thanh toán. Trong cùng transaction cập nhật đơn hàng, em ghi một bản ghi outbox "PaymentSucceeded". Một worker đọc outbox và gửi email, gửi xong mới đánh dấu đã xử lý; worker chết giữa chừng thì sẽ gửi lại, nên đây là at-least-once. Để chỉ đúng một email, mỗi sự kiện có idempotency key (ví dụ mã thanh toán), bên gửi ghi lại key đã gửi với ràng buộc unique, hoặc dùng idempotency key của nhà cung cấp email. Thêm retry có backoff, dead-letter queue khi lỗi mãi, và theo dõi độ trễ hàng đợi.',
      },
      {
        questionCode: 'QC-BE-SENIOR-02', phase: 'SCENARIO', kind: 'PARTIAL',
        answer: 'Em dùng Redis theo kiểu cache-aside: đọc cache trước, không có thì đọc DB rồi ghi vào cache với TTL. Khi dữ liệu thay đổi thì xoá key trong cache.',
      },
      {
        questionCode: 'QC-BE-SENIOR-03', phase: 'SCENARIO', kind: 'GENERIC',
        answer: 'Trường hợp này cần bình tĩnh, phối hợp chặt chẽ với các team liên quan và ưu tiên xử lý sự cố trước. Sau đó cả team cùng ngồi lại phân tích, rút kinh nghiệm và cải tiến quy trình để không lặp lại vấn đề trong tương lai.',
      },
      {
        questionCode: 'QC-BE-SENIOR-04', phase: 'SCENARIO', kind: 'WEAK',
        answer: 'Microservices tốt hơn monolith vì dễ mở rộng, nên dự án nào cũng nên tách sớm. Em sẽ tách mỗi bảng trong database thành một service riêng.',
      },
      {
        questionCode: 'QC-BE-SENIOR-05', phase: 'SCENARIO', kind: 'REPEAT_QUESTION',
        answer: 'Để đổi kiểu của một cột trên bảng production 50 triệu dòng mà không downtime thì em sẽ đổi kiểu cột trên bảng production đó sao cho không bị downtime, vì bảng có 50 triệu dòng nên phải đổi kiểu cột cẩn thận.',
      },
    ],
  },
];
